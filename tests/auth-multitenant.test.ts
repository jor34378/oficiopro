import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { createTestApp } from './helpers/testApp';
import * as supabaseDb from '../server/db/supabase';
import {
  listBudgets,
  updateBudget,
  quickPatchBudget,
  duplicateBudget,
  deleteBudget,
} from '../server/services/budget.service';
import { updateProfile } from '../server/services/profile.service';
import * as authService from '../server/services/auth.service';

describe('3. Autenticación y Aislamiento Multi-tenant (Anti-IDOR)', () => {
  const app = createTestApp();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Control de Acceso y Rechazo No Autenticado (401)', () => {
    it('debe rechazar (401) GET /api/budgets sin cookie ni token Bearer', async () => {
      const res = await request(app).get('/api/budgets');
      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Sesión requerida');
    });

    it('debe rechazar (401) POST /api/budgets sin autenticación', async () => {
      const res = await request(app).post('/api/budgets').send({ title: 'Hack' });
      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Sesión requerida');
    });

    it('debe rechazar (401) PATCH /api/profile sin autenticación', async () => {
      const res = await request(app).patch('/api/profile').send({ full_name: 'Atacante' });
      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Sesión requerida');
    });

    it('debe rechazar (401) GET /api/catalog sin autenticación', async () => {
      const res = await request(app).get('/api/catalog');
      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Sesión requerida');
    });

    it('debe rechazar (401) cuando el Bearer token es inválido o expiró', async () => {
      // Mock anon client que rechaza el token en getUser
      const mockSupabase = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: { message: 'Invalid token' },
          }),
        },
      } as any;

      vi.spyOn(supabaseDb, 'createSupabaseAnonClient').mockReturnValue(mockSupabase);

      const res = await request(app)
        .get('/api/budgets')
        .set('Authorization', 'Bearer token_falso_o_expirado');

      expect(res.status).toBe(401);
      expect(res.body.error).toContain('expiró');
    });
  });

  describe('Aislamiento Multi-tenant y Bloqueo de Acceso Cruzado (Anti-IDOR)', () => {
    const userA = { id: 'usr-tenant-a', email: 'tenant-a@test.com' } as any;
    const userB = { id: 'usr-tenant-b', email: 'tenant-b@test.com' } as any;
    const budgetBId = 'budget-uuid-belonging-to-b';

    it('listBudgets: un usuario autenticado solo debe consultar presupuestos con su propio user_id', async () => {
      const eqMock = vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({
          data: [
            {
              id: 'b-1',
              user_id: userA.id,
              budget_number: 'P-2026-001',
              status: 'borrador',
              client_name: 'Cliente A',
              items: [],
              materials: [],
              subtotal: 1000,
              total: 1000,
              created_at: '2026-01-01',
              updated_at: '2026-01-01',
            },
          ],
          error: null,
        }),
      });

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: eqMock,
          }),
        }),
      } as any;

      const budgets = await listBudgets(mockSupabase, userA.id);

      expect(eqMock).toHaveBeenCalledWith('user_id', userA.id);
      expect(budgets).toHaveLength(1);
      expect(budgets[0].user_id).toBe(userA.id);
    });

    it('updateBudget (IDOR): debe arrojar 404 si el usuario A intenta editar un presupuesto del usuario B', async () => {
      // Supabase filtra por id Y user_id; si el id pertenece a otro usuario, no devuelve filas
      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
      } as any;

      await expect(
        updateBudget(mockSupabase, userA, budgetBId, {
          title: 'Intento de modificar presupuesto ajeno',
          client_name: 'Cliente Hack',
          status: 'borrador',
          items: [{ id: '1', title: 'Trabajo', quantity: 1, unit: 'u', unit_price: 500 }],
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
        statusCode: 404,
        message: 'Presupuesto no encontrado.',
      });
    });

    it('quickPatchBudget (IDOR): debe arrojar 404 si el usuario A intenta parchar un presupuesto ajeno', async () => {
      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
      } as any;

      await expect(
        quickPatchBudget(mockSupabase, userA, budgetBId, {
          status: 'aprobado',
          anticipo_monto: 10000,
          anticipo_cobrado: true,
        })
      ).rejects.toMatchObject({
        statusCode: 404,
        message: 'Presupuesto no encontrado.',
      });
    });

    it('duplicateBudget (IDOR): debe arrojar 404 si el usuario A intenta duplicar un presupuesto ajeno', async () => {
      vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue({
        plan_tier: 'pro',
      } as any);

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
      } as any;

      await expect(
        duplicateBudget(mockSupabase, userA, budgetBId)
      ).rejects.toMatchObject({
        statusCode: 404,
        message: 'Presupuesto no encontrado.',
      });
    });

    it('deleteBudget (IDOR): debe arrojar 404 si el usuario A intenta borrar un presupuesto ajeno', async () => {
      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          delete: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
          }),
        }),
      } as any;

      await expect(
        deleteBudget(mockSupabase, userA.id, budgetBId)
      ).rejects.toMatchObject({
        statusCode: 404,
        message: 'Presupuesto no encontrado.',
      });
    });

    it('updateProfile: la actualización siempre queda confinada a req.user.id del usuario autenticado', async () => {
      const userAProfile = {
        id: 'prof-a',
        user_id: userA.id,
        business_name: 'Instalaciones A',
        plan_tier: 'pro',
      };

      vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue(userAProfile as any);

      const eqProfileMock = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { ...userAProfile, full_name: 'Carlos Electricista' },
            error: null,
          }),
        }),
      });

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          update: vi.fn().mockReturnValue({
            eq: eqProfileMock,
          }),
        }),
      } as any;

      await updateProfile(mockSupabase, userA, {
        full_name: 'Carlos Electricista',
      });

      expect(eqProfileMock).toHaveBeenCalledWith('user_id', userA.id);
    });
  });
});
