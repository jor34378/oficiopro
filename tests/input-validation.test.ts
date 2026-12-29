import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createTestApp } from './helpers/testApp';
import { budgetPayloadSchema, budgetQuickPatchSchema } from '../server/schemas/budget.schema';
import { catalogItemSchema } from '../server/schemas/catalog.schema';
import { profileUpdateSchema, subscriptionUpdateSchema } from '../server/schemas/profile.schema';
import { createBillingSchema } from '../server/schemas/billing.schema';

describe('4. Validación de Entradas (Schemas Zod y Endpoints HTTP)', () => {
  const app = createTestApp();

  describe('Presupuestos (budgetPayloadSchema y budgetQuickPatchSchema)', () => {
    const validBaseBudget = {
      title: 'Instalación aire acondicionado',
      client_name: 'Juan Pérez',
      client_phone: '1122334455',
      items: [
        {
          id: 'it-1',
          title: 'Mano de obra split 3000 frigorías',
          quantity: 1,
          unit: 'unidad',
          unit_price: 45000,
        },
      ],
      materials: [
        {
          id: 'mat-1',
          descripcion: 'Caño de cobre 1/4',
          cantidad: 3,
          unidad: 'metros',
          costo_estimado: 6000,
          aporta_cliente: false,
        },
      ],
      discount_amount: 0,
      incluir_iva: false,
      validity_days: 15,
      anticipo_monto: 0,
      anticipo_cobrado: false,
    };

    it('debe aceptar un presupuesto con datos válidos', () => {
      const parsed = budgetPayloadSchema.safeParse(validBaseBudget);
      expect(parsed.success).toBe(true);
    });

    it('debe rechazar precio unitario negativo en ítems de mano de obra', () => {
      const invalid = {
        ...validBaseBudget,
        items: [{ ...validBaseBudget.items[0], unit_price: -500 }],
      };
      const parsed = budgetPayloadSchema.safeParse(invalid);
      expect(parsed.success).toBe(false);
    });

    it('debe rechazar cantidad negativa o cero en ítems de mano de obra', () => {
      const zeroQty = {
        ...validBaseBudget,
        items: [{ ...validBaseBudget.items[0], quantity: 0 }],
      };
      expect(budgetPayloadSchema.safeParse(zeroQty).success).toBe(false);

      const negativeQty = {
        ...validBaseBudget,
        items: [{ ...validBaseBudget.items[0], quantity: -2 }],
      };
      expect(budgetPayloadSchema.safeParse(negativeQty).success).toBe(false);
    });

    it('debe rechazar si la lista de ítems está vacía', () => {
      const invalid = {
        ...validBaseBudget,
        items: [],
      };
      const parsed = budgetPayloadSchema.safeParse(invalid);
      expect(parsed.success).toBe(false);
    });

    it('debe rechazar descuentos negativos', () => {
      const invalid = {
        ...validBaseBudget,
        discount_amount: -1000,
      };
      const parsed = budgetPayloadSchema.safeParse(invalid);
      expect(parsed.success).toBe(false);
    });

    it('debe aceptar client_cuit_dni y discount_percent (0-100) y rechazar porcentajes fuera de rango', () => {
      const valid = budgetPayloadSchema.safeParse({
        ...validBaseBudget,
        client_cuit_dni: '20-30123456-7',
        discount_percent: 30,
      });
      expect(valid.success).toBe(true);
      if (valid.success) {
        expect(valid.data.client_cuit_dni).toBe('20-30123456-7');
        expect(valid.data.discount_percent).toBe(30);
      }

      expect(
        budgetPayloadSchema.safeParse({ ...validBaseBudget, discount_percent: -5 }).success
      ).toBe(false);
      expect(
        budgetPayloadSchema.safeParse({ ...validBaseBudget, discount_percent: 120 }).success
      ).toBe(false);
    });

    it('debe rechazar montos de anticipo negativos', () => {
      const invalid = {
        ...validBaseBudget,
        anticipo_monto: -5000,
      };
      const parsed = budgetPayloadSchema.safeParse(invalid);
      expect(parsed.success).toBe(false);
    });

    it('debe rechazar cantidad de materiales negativa o unidad no permitida', () => {
      const invalidQuantity = {
        ...validBaseBudget,
        materials: [{ ...validBaseBudget.materials[0], cantidad: -3 }],
      };
      expect(budgetPayloadSchema.safeParse(invalidQuantity).success).toBe(false);

      const invalidUnit = {
        ...validBaseBudget,
        materials: [{ ...validBaseBudget.materials[0], unidad: 'toneladas_inventadas' }],
      };
      expect(budgetPayloadSchema.safeParse(invalidUnit).success).toBe(false);
    });

    it('debe rechazar días de validez menores a 1 o mayores a 365', () => {
      expect(budgetPayloadSchema.safeParse({ ...validBaseBudget, validity_days: 0 }).success).toBe(false);
      expect(budgetPayloadSchema.safeParse({ ...validBaseBudget, validity_days: 500 }).success).toBe(false);
    });

    it('debe rechazar títulos o nombres de clientes vacíos o formados solo por espacios', () => {
      expect(budgetPayloadSchema.safeParse({ ...validBaseBudget, title: '   ' }).success).toBe(false);
      expect(budgetPayloadSchema.safeParse({ ...validBaseBudget, client_name: '' }).success).toBe(false);
    });

    it('budgetQuickPatchSchema: debe rechazar anticipos negativos o estados inválidos', () => {
      expect(budgetQuickPatchSchema.safeParse({ anticipo_monto: -100 }).success).toBe(false);
      expect(budgetQuickPatchSchema.safeParse({ status: 'estado_inexistente' }).success).toBe(false);
      expect(budgetQuickPatchSchema.safeParse({ status: 'aprobado', anticipo_monto: 5000 }).success).toBe(true);
    });
  });

  describe('Catálogo Recurrente (catalogItemSchema)', () => {
    it('debe aceptar un ítem de catálogo con datos válidos', () => {
      const parsed = catalogItemSchema.safeParse({
        title: 'Boca de iluminación',
        unit: 'boca',
        suggested_price: 15000,
        category: 'Electricidad',
      });
      expect(parsed.success).toBe(true);
    });

    it('debe rechazar precios sugeridos negativos', () => {
      const parsed = catalogItemSchema.safeParse({
        title: 'Boca de iluminación',
        suggested_price: -200,
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.issues[0]?.message).toContain('El precio no puede ser negativo');
      }
    });

    it('debe rechazar títulos vacíos', () => {
      const parsed = catalogItemSchema.safeParse({
        title: '   ',
        suggested_price: 1000,
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe('Perfil y Suscripciones (profileUpdateSchema y subscriptionUpdateSchema)', () => {
    it('debe rechazar monedas no permitidas en profileUpdateSchema', () => {
      const parsed = profileUpdateSchema.safeParse({
        currency: 'EUR', // No está en la lista ['ARS', 'USD', 'UYU', 'CLP', 'MXN']
      });
      expect(parsed.success).toBe(false);
    });

    it('debe rechazar cotización USD/ARS negativa o cero', () => {
      expect(profileUpdateSchema.safeParse({ usd_to_ars_rate: 0 }).success).toBe(false);
      expect(profileUpdateSchema.safeParse({ usd_to_ars_rate: -100 }).success).toBe(false);
      expect(profileUpdateSchema.safeParse({ usd_to_ars_rate: 1250 }).success).toBe(true);
    });

    it('debe rechazar planes no soportados en subscriptionUpdateSchema', () => {
      expect(subscriptionUpdateSchema.safeParse({ plan_tier: 'enterprise_vip' }).success).toBe(false);
      expect(subscriptionUpdateSchema.safeParse({ plan_tier: 'pro' }).success).toBe(true);
    });
  });

  describe('Cobros y Mercado Pago (createBillingSchema)', () => {
    it('debe aceptar suscripciones pro y business con emails válidos', () => {
      const parsed = createBillingSchema.safeParse({
        plan_tier: 'pro',
        payer_email: 'cliente@mercadopago.com',
        usd_to_ars_rate: 1250,
      });
      expect(parsed.success).toBe(true);
    });

    it('debe rechazar si se intenta pagar un plan gratis o inválido', () => {
      expect(createBillingSchema.safeParse({ plan_tier: 'free' }).success).toBe(false);
      expect(createBillingSchema.safeParse({ plan_tier: 'diamond' }).success).toBe(false);
    });

    it('debe rechazar emails malformados', () => {
      const parsed = createBillingSchema.safeParse({
        plan_tier: 'business',
        payer_email: 'email_invalido_sin_arroba',
      });
      expect(parsed.success).toBe(false);
    });
  });
});
