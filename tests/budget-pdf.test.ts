import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { createTestApp } from './helpers/testApp';
import * as supabaseDb from '../server/db/supabase';
import * as authService from '../server/services/auth.service';
import * as budgetPdfService from '../server/services/budgetPdf.service';

const VALID_BUDGET_ID = '11111111-2222-3333-4444-555555555555';
const USER_A = { id: 'usr-owner-a', email: 'owner@oficiopro.test' } as any;

function buildSampleBudgetRow(overrides: Record<string, unknown> = {}) {
  return {
    id: VALID_BUDGET_ID,
    user_id: USER_A.id,
    budget_number: 'P-2026-001',
    status: 'borrador',
    client_name: 'Juan Pérez',
    client_cuit_dni: '20-30123456-7',
    client_phone: '+54 9 11 5555-1234',
    client_zone: 'Caballito',
    client_address: 'Av. Rivadavia 5200',
    title: 'Instalación de tablero eléctrico',
    items: [
      {
        id: 'it-1',
        title: 'Armado de tablero seccional',
        description: 'Incluye disyuntor y 4 térmicas',
        quantity: 1,
        unit: 'unidad',
        unit_price: 180000,
      },
    ],
    materials: [
      {
        id: 'mat-1',
        descripcion: 'Térmica bipolar 20A',
        cantidad: 4,
        unidad: 'unidad',
        unit_price: 12000,
        aporta_cliente: false,
      },
    ],
    materials_mode: 'with_prices',
    discount_amount: 10000,
    discount_reason: 'Cliente habitual',
    incluir_iva: true,
    validity_days: 15,
    fecha_vencimiento: '2026-12-31',
    show_validity: true,
    exclude_materials_note: false,
    show_payment_terms: true,
    payment_terms: '50% seña y 50% al finalizar.',
    notes: 'Garantía de 6 meses sobre mano de obra.',
    anticipo_monto: 50000,
    anticipo_cobrado: false,
    subtotal: 218000,
    iva_amount: 45780,
    total: 263780,
    created_at: '2026-12-01T12:00:00.000Z',
    updated_at: '2026-12-01T12:00:00.000Z',
    ...overrides,
  };
}

function buildSampleProfileRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'prof-1',
    user_id: USER_A.id,
    business_name: 'Electricidad Caballito',
    full_name: 'Carlos Gómez',
    trade_specialty: 'Electricista Matriculado',
    cuit_dni: '20-30123456-7',
    phone: '11 4444-5555',
    email: 'owner@oficiopro.test',
    address: 'Caballito, CABA',
    zone: 'CABA',
    logo_data_url: '',
    alias_cbu: 'ELECTRICIDAD.CABALLITO',
    currency: 'ARS',
    usd_to_ars_rate: 1200,
    default_validity_days: 15,
    show_validity_default: true,
    exclude_materials_default: false,
    show_payment_terms_default: true,
    default_payment_terms: '50% seña y 50% al finalizar.',
    plan_tier: 'free',
    plan_status: 'active',
    mp_preapproval_id: '',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function mockAuthenticatedClients(scopedBudgetResult: { data: unknown; error: unknown }) {
  const anonBase = {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: USER_A }, error: null }),
    },
  } as any;

  const scopedClient = {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue(scopedBudgetResult),
          }),
        }),
      }),
    }),
  } as any;

  vi.spyOn(supabaseDb, 'createSupabaseAnonClient').mockImplementation((token?: string) =>
    token ? scopedClient : anonBase
  );
}

describe('GET /api/budgets/:id/pdf', () => {
  const app = createTestApp();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('debe rechazar (401 JSON) si no se envía Authorization Bearer ni cookie', async () => {
    const res = await request(app).get(`/api/budgets/${VALID_BUDGET_ID}/pdf`);

    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body.error).toContain('Sesión requerida');
  });

  it('debe devolver 404 en JSON si el :id no tiene formato UUID válido', async () => {
    mockAuthenticatedClients({ data: null, error: null });

    const res = await request(app)
      .get('/api/budgets/id-invalido-123/pdf')
      .set('Authorization', 'Bearer valid-jwt');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body).toEqual({ error: 'Presupuesto no encontrado.' });
  });

  it('debe devolver 404 en JSON si el presupuesto no existe', async () => {
    mockAuthenticatedClients({ data: null, error: null });
    vi.spyOn(supabaseDb, 'createSupabaseAdminClient').mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
      }),
    } as any);

    const res = await request(app)
      .get(`/api/budgets/${VALID_BUDGET_ID}/pdf`)
      .set('Authorization', 'Bearer valid-jwt');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body).toEqual({ error: 'Presupuesto no encontrado.' });
  });

  it('debe devolver 403 en JSON si el presupuesto existe pero pertenece a otro usuario', async () => {
    mockAuthenticatedClients({ data: null, error: null });
    vi.spyOn(supabaseDb, 'createSupabaseAdminClient').mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: VALID_BUDGET_ID, user_id: 'usr-otro-propietario' },
              error: null,
            }),
          }),
        }),
      }),
    } as any);

    const res = await request(app)
      .get(`/api/budgets/${VALID_BUDGET_ID}/pdf`)
      .set('Authorization', 'Bearer valid-jwt');

    expect(res.status).toBe(403);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body.error).toContain('permiso');
  });

  it('debe devolver 200 con PDF A4 válido en memoria y cabeceras requeridas', async () => {
    mockAuthenticatedClients({
      data: buildSampleBudgetRow({ budget_number: 'P-2026/001 "\r\n' }),
      error: null,
    });
    vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue(buildSampleProfileRow());

    const res = await request(app)
      .get(`/api/budgets/${VALID_BUDGET_ID}/pdf`)
      .set('Authorization', 'Bearer valid-jwt')
      .buffer(true)
      .parse((resStream, cb) => {
        const chunks: Buffer[] = [];
        resStream.on('data', (c: Buffer) => chunks.push(c));
        resStream.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="Presupuesto-P-2026_001.pdf"'
    );
    expect(res.headers['cache-control']).toBe('private, no-store');

    const pdfBuf = res.body as Buffer;
    expect(Buffer.isBuffer(pdfBuf)).toBe(true);
    expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    const pageCount = (pdfBuf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
    expect(pageCount).toBe(1);
  });

  it('debe responder estrictamente en JSON (500, nunca HTML) si falla la generación del PDF', async () => {
    mockAuthenticatedClients({ data: buildSampleBudgetRow(), error: null });
    vi.spyOn(authService, 'ensureProfileForUser').mockResolvedValue(buildSampleProfileRow());
    vi.spyOn(budgetPdfService, 'getBudgetPdfForUser').mockRejectedValue(
      new Error('Fallo interno de render')
    );

    const res = await request(app)
      .get(`/api/budgets/${VALID_BUDGET_ID}/pdf`)
      .set('Authorization', 'Bearer valid-jwt');

    expect(res.status).toBe(500);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body).toEqual({ error: 'No se pudo generar el PDF del presupuesto.' });
  });

  it('debe renderizar correctamente sin bloques vacíos cuando faltan condiciones de pago o alias y paginar limpio con muchos ítems', async () => {
    const emptyPaymentBudget = buildSampleBudgetRow({
      payment_terms: '',
      notes: '',
      exclude_materials_note: false,
    }) as any;
    const emptyAliasProfile = buildSampleProfileRow({ alias_cbu: '' }) as any;

    const bufNoPayment = await budgetPdfService.generateBudgetPdfBuffer(
      emptyPaymentBudget,
      emptyAliasProfile
    );
    expect(bufNoPayment.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect((bufNoPayment.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length).toBe(1);

    const aliasOnlyProfile = buildSampleProfileRow({ alias_cbu: 'MI.ALIAS.MP' }) as any;
    const bufAliasOnly = await budgetPdfService.generateBudgetPdfBuffer(
      emptyPaymentBudget,
      aliasOnlyProfile
    );
    expect(bufAliasOnly.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect((bufAliasOnly.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length).toBe(1);

    const manyItemsBudget = buildSampleBudgetRow({
      items: Array.from({ length: 18 }, (_, i) => ({
        id: `it-${i}`,
        title: `Trabajo eléctrico detallado #${i + 1}`,
        description: 'Incluye materiales menores, canalización y prueba final.',
        quantity: 1,
        unit: 'unidad',
        unit_price: 25000,
      })),
    }) as any;
    const bufMultiPage = await budgetPdfService.generateBudgetPdfBuffer(
      manyItemsBudget,
      aliasOnlyProfile
    );
    expect(bufMultiPage.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    const multiPages = (bufMultiPage.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
    expect(multiPages).toBeGreaterThanOrEqual(2);
  });
});

