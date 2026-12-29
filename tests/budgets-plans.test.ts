import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  calculateBudgetFinancials,
  createBudget,
  updateBudget,
  duplicateBudget,
} from '../server/services/budget.service';
import {
  createCatalogItem,
  updateCatalogItem,
  deleteCatalogItem,
} from '../server/services/catalog.service';
import * as authService from '../server/services/auth.service';

describe('2. Presupuestos y Límites de Planes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Cálculo exacto de subtotales, descuentos, IVA (21%) y saldo pendiente', () => {
    it('debe calcular subtotal y total simple sin descuento ni IVA ni anticipo', () => {
      const result = calculateBudgetFinancials({
        items: [
          { quantity: 2, unit_price: 5000 },
          { quantity: 3, unit_price: 2000 },
        ],
        discount_amount: 0,
        incluir_iva: false,
        anticipo_monto: 0,
        anticipo_cobrado: false,
      });

      expect(result.gross).toBe(16000);
      expect(result.discount).toBe(0);
      expect(result.subtotal).toBe(16000);
      expect(result.iva_amount).toBe(0);
      expect(result.total).toBe(16000);
      expect(result.anticipo_efectivo).toBe(0);
      expect(result.saldo_pendiente).toBe(16000);
    });

    it('debe calcular subtotal con descuento e IVA (21%) correctamente redondeado', () => {
      const result = calculateBudgetFinancials({
        items: [{ quantity: 1, unit_price: 10000 }],
        discount_amount: 1500,
        incluir_iva: true,
      });

      // Bruto = 10000, Descuento = 1500, Subtotal = 8500
      // IVA 21% de 8500 = 1785
      // Total = 8500 + 1785 = 10285
      expect(result.gross).toBe(10000);
      expect(result.discount).toBe(1500);
      expect(result.subtotal).toBe(8500);
      expect(result.iva_amount).toBe(1785);
      expect(result.total).toBe(10285);
      expect(result.saldo_pendiente).toBe(10285);
    });

    it('debe calcular el saldo pendiente considerando señas/anticipos cobrados vs pendientes', () => {
      // Caso 1: Anticipo pactado pero NO cobrado -> el saldo pendiente sigue siendo el total
      const pendingAnticipo = calculateBudgetFinancials({
        items: [{ quantity: 2, unit_price: 10000 }],
        discount_amount: 0,
        incluir_iva: false,
        anticipo_monto: 5000,
        anticipo_cobrado: false,
      });

      expect(pendingAnticipo.total).toBe(20000);
      expect(pendingAnticipo.anticipo_efectivo).toBe(0);
      expect(pendingAnticipo.saldo_pendiente).toBe(20000);

      // Caso 2: Anticipo pactado y COBRADO -> el saldo pendiente se reduce exactamente
      const paidAnticipo = calculateBudgetFinancials({
        items: [{ quantity: 2, unit_price: 10000 }],
        discount_amount: 0,
        incluir_iva: false,
        anticipo_monto: 5000,
        anticipo_cobrado: true,
      });

      expect(paidAnticipo.total).toBe(20000);
      expect(paidAnticipo.anticipo_efectivo).toBe(5000);
      expect(paidAnticipo.saldo_pendiente).toBe(15000);
    });

    it('no debe permitir que el descuento supere el monto bruto ni que el saldo sea negativo', () => {
      const result = calculateBudgetFinancials({
        items: [{ quantity: 1, unit_price: 1000 }],
        discount_amount: 5000, // Descuento mayor que el trabajo
        incluir_iva: true,
        anticipo_monto: 2000,
        anticipo_cobrado: true,
      });

      expect(result.gross).toBe(1000);
      expect(result.discount).toBe(1000); // Topeado al bruto
      expect(result.subtotal).toBe(0);
      expect(result.iva_amount).toBe(0);
      expect(result.total).toBe(0);
      expect(result.saldo_pendiente).toBe(0);
    });

    it('debe sumar (Subtotal Mano de Obra - Descuento) + Subtotal Materiales en modo with_prices', () => {
      const result = calculateBudgetFinancials({
        items: [{ quantity: 2, unit_price: 10000 }], // Mano de obra = 20000
        materials: [
          { cantidad: 2, unit_price: 2500, aporta_cliente: false }, // 5000
          { cantidad: 3, unit_price: 500, aporta_cliente: false }, // 1500
        ],
        materials_mode: 'with_prices',
        discount_amount: 3000, // Descuento solo sobre mano de obra -> 17000
        incluir_iva: true,
      });

      // Mano de obra neta = 20000 - 3000 = 17000
      // Subtotal materiales = 6500
      // Base imponible (subtotal) = 17000 + 6500 = 23500
      // IVA 21% de 23500 = 4935
      // Total = 28435
      expect(result.labor_subtotal).toBe(20000);
      expect(result.discount).toBe(3000);
      expect(result.labor_net).toBe(17000);
      expect(result.materials_subtotal).toBe(6500);
      expect(result.subtotal).toBe(23500);
      expect(result.iva_amount).toBe(4935);
      expect(result.total).toBe(28435);
    });

    it('debe aplicar el descuento exclusivamente sobre Mano de Obra sin afectar Subtotal Materiales', () => {
      const result = calculateBudgetFinancials({
        items: [{ quantity: 1, unit_price: 5000 }], // Mano de obra = 5000
        materials: [{ cantidad: 2, unit_price: 3000, aporta_cliente: false }], // Materiales = 6000
        materials_mode: 'with_prices',
        discount_amount: 8000, // Supera la mano de obra (5000), nunca descuenta de materiales
        incluir_iva: false,
      });

      expect(result.labor_subtotal).toBe(5000);
      expect(result.discount).toBe(5000); // Topeado en la mano de obra
      expect(result.labor_net).toBe(0); // Mano de obra neta queda en 0
      expect(result.materials_subtotal).toBe(6000); // Materiales intactos
      expect(result.subtotal).toBe(6000);
      expect(result.total).toBe(6000);
    });

    it('debe mantener Subtotal Materiales en 0 cuando la modalidad es list_only', () => {
      const result = calculateBudgetFinancials({
        items: [{ quantity: 1, unit_price: 10000 }],
        materials: [{ cantidad: 4, unit_price: 2000, aporta_cliente: false }],
        materials_mode: 'list_only',
        discount_amount: 1000,
        incluir_iva: false,
      });

      expect(result.labor_subtotal).toBe(10000);
      expect(result.discount).toBe(1000);
      expect(result.labor_net).toBe(9000);
      expect(result.materials_subtotal).toBe(0);
      expect(result.subtotal).toBe(9000);
      expect(result.total).toBe(9000);
    });

    it('debe excluir del Subtotal Materiales los ítems marcados como aporta_cliente', () => {
      const result = calculateBudgetFinancials({
        items: [{ quantity: 1, unit_price: 10000 }],
        materials: [
          { cantidad: 2, unit_price: 1000, aporta_cliente: false }, // 2000
          { cantidad: 5, unit_price: 5000, aporta_cliente: true }, // No suma
        ],
        materials_mode: 'with_prices',
        discount_amount: 0,
        incluir_iva: false,
      });

      expect(result.materials_subtotal).toBe(2000);
      expect(result.subtotal).toBe(12000);
      expect(result.total).toBe(12000);
    });

    it('debe calcular descuento porcentual (30% sobre $100.000 = $30.000 -> total $70.000)', () => {
      const result = calculateBudgetFinancials({
        items: [{ quantity: 1, unit_price: 100000 }],
        discount_amount: 0,
        discount_percent: 30,
        incluir_iva: false,
      });

      expect(result.labor_subtotal).toBe(100000);
      expect(result.discount).toBe(30000);
      expect(result.labor_net).toBe(70000);
      expect(result.subtotal).toBe(70000);
      expect(result.total).toBe(70000);
    });

    it('debe restar descuento porcentual antes de IVA (30% sobre $100.000 + 21% IVA = $84.700)', () => {
      const result = calculateBudgetFinancials({
        items: [{ quantity: 1, unit_price: 100000 }],
        discount_percent: 30,
        incluir_iva: true,
      });

      expect(result.discount).toBe(30000);
      expect(result.subtotal).toBe(70000);
      expect(result.iva_amount).toBe(14700);
      expect(result.total).toBe(84700);
    });

    it('debe priorizar discount_amount fijo ($30.000 sobre $100.000 -> total $70.000)', () => {
      const result = calculateBudgetFinancials({
        items: [{ quantity: 1, unit_price: 100000 }],
        discount_amount: 30000,
        discount_percent: 0,
        incluir_iva: false,
      });

      expect(result.discount).toBe(30000);
      expect(result.subtotal).toBe(70000);
      expect(result.total).toBe(70000);
    });
  });

  describe('Límites del Plan Gratis en Presupuestos', () => {
    const mockUser = { id: 'usr-free-1', email: 'free@user.com' } as any;

    it('debe bloquear (403 PLAN_LIMIT_REACHED) al intentar crear más de 5 presupuestos en el mes', async () => {
      vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue({
        plan_tier: 'free',
      } as any);

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              gte: vi.fn().mockResolvedValue({ count: 5, error: null }),
            }),
          }),
        }),
      } as any;

      await expect(
        createBudget(mockSupabase, mockUser, {
          title: 'Presupuesto #6',
          client_name: 'Cliente Prueba',
          status: 'borrador',
          items: [{ id: '1', title: 'Trabajo', quantity: 1, unit: 'u', unit_price: 1000 }],
          materials: [],
          discount_amount: 0,
          incluir_iva: false,
          validity_days: 15,
          fecha_vencimiento: '',
          show_validity: true,
          exclude_materials_note: false,
          show_payment_terms: true,
          anticipo_monto: 0,
          anticipo_cobrado: false,
        } as any)
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'PLAN_LIMIT_REACHED',
        message: expect.stringContaining('límite de 5 presupuestos mensuales'),
      });
    });

    it('debe bloquear (403 PLAN_LIMIT_REACHED) si el presupuesto tiene más de 5 materiales en Plan Gratis', async () => {
      vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue({
        plan_tier: 'free',
      } as any);

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              gte: vi.fn().mockResolvedValue({ count: 2, error: null }),
            }),
          }),
        }),
      } as any;

      const materialsConExceso = Array.from({ length: 6 }, (_, i) => ({
        id: `mat-${i}`,
        descripcion: `Material ${i}`,
        cantidad: 1,
        unidad: 'unidad' as const,
        costo_estimado: 100,
        aporta_cliente: false,
      }));

      await expect(
        createBudget(mockSupabase, mockUser, {
          title: 'Presupuesto con 6 materiales',
          client_name: 'Cliente Prueba',
          status: 'borrador',
          items: [{ id: '1', title: 'Trabajo', quantity: 1, unit: 'u', unit_price: 1000 }],
          materials: materialsConExceso,
          discount_amount: 0,
          incluir_iva: false,
          validity_days: 15,
          fecha_vencimiento: '',
          show_validity: true,
          exclude_materials_note: false,
          show_payment_terms: true,
          anticipo_monto: 0,
          anticipo_cobrado: false,
        } as any)
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'PLAN_LIMIT_REACHED',
        message: expect.stringContaining('permite hasta 5 materiales'),
      });
    });

    it('debe bloquear (403 PLAN_LIMIT_REACHED) al intentar cambiar de estado (no borrador) en Plan Gratis', async () => {
      vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue({
        plan_tier: 'free',
      } as any);

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              gte: vi.fn().mockResolvedValue({ count: 1, error: null }),
            }),
          }),
        }),
      } as any;

      await expect(
        createBudget(mockSupabase, mockUser, {
          title: 'Presupuesto Enviado',
          client_name: 'Cliente Prueba',
          status: 'enviado',
          items: [{ id: '1', title: 'Trabajo', quantity: 1, unit: 'u', unit_price: 1000 }],
          materials: [],
          discount_amount: 0,
          incluir_iva: false,
          validity_days: 15,
          fecha_vencimiento: '',
          show_validity: true,
          exclude_materials_note: false,
          show_payment_terms: true,
          anticipo_monto: 0,
          anticipo_cobrado: false,
        } as any)
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'PLAN_LIMIT_REACHED',
        message: expect.stringContaining('seguimiento de estados'),
      });
    });

    it('debe bloquear (403 PLAN_LIMIT_REACHED) la duplicación de presupuestos en Plan Gratis', async () => {
      vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue({
        plan_tier: 'free',
      } as any);

      const mockSupabase = {} as any;

      await expect(
        duplicateBudget(mockSupabase, mockUser, 'budget-uuid-1')
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'PLAN_LIMIT_REACHED',
        message: expect.stringContaining('Duplicar presupuestos está habilitado desde el Plan Pro'),
      });
    });
  });

  describe('Bloqueo del Catálogo Recurrente para Plan Gratis', () => {
    const mockUser = { id: 'usr-free-1' } as any;

    it('debe rechazar (403 PLAN_LIMIT_REACHED) la creación de ítems de catálogo si no es Pro o Negocio', async () => {
      vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue({
        plan_tier: 'free',
      } as any);

      const mockSupabase = {} as any;

      await expect(
        createCatalogItem(mockSupabase, mockUser, {
          title: 'Punto de luz extra',
          description: '',
          unit: 'boca',
          suggested_price: 15000,
          category: 'Electricidad',
        })
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'PLAN_LIMIT_REACHED',
        message: expect.stringContaining('catálogo de trabajos recurrentes está habilitado desde el Plan Pro'),
      });
    });

    it('debe rechazar (403 PLAN_LIMIT_REACHED) la edición de ítems de catálogo si no es Pro o Negocio', async () => {
      vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue({
        plan_tier: 'free',
      } as any);

      const mockSupabase = {} as any;

      await expect(
        updateCatalogItem(mockSupabase, mockUser, 'item-1', {
          title: 'Punto de luz extra editado',
          description: '',
          unit: 'boca',
          suggested_price: 18000,
          category: 'Electricidad',
        })
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'PLAN_LIMIT_REACHED',
      });
    });

    it('debe rechazar (403 PLAN_LIMIT_REACHED) la eliminación de ítems de catálogo si no es Pro o Negocio', async () => {
      vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue({
        plan_tier: 'free',
      } as any);

      const mockSupabase = {} as any;

      await expect(
        deleteCatalogItem(mockSupabase, mockUser, 'item-1')
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'PLAN_LIMIT_REACHED',
      });
    });

    it('debe permitir crear ítems de catálogo cuando el usuario tiene Plan Pro o Negocio', async () => {
      vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue({
        plan_tier: 'pro',
      } as any);

      const createdItem = {
        id: 'cat-item-pro-1',
        user_id: mockUser.id,
        title: 'Instalación de tomacorriente',
        unit: 'unidad',
        suggested_price: 12000,
        category: 'Electricidad',
      };

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: createdItem, error: null }),
            }),
          }),
        }),
      } as any;

      const result = await createCatalogItem(mockSupabase, mockUser, {
        title: 'Instalación de tomacorriente',
        description: '',
        unit: 'unidad',
        suggested_price: 12000,
        category: 'Electricidad',
      });

      expect(result).toEqual(createdItem);
    });
  });
});
