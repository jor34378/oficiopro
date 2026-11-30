import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { createTestApp, generateMercadoPagoSignature } from './helpers/testApp';
import { ENV } from '../server/config/env';
import {
  verifyMercadoPagoSignature,
  isApprovedEventProcessed,
  markApprovedEventProcessed,
  applySubscriptionStatusToProfile,
} from '../server/services/billing.service';
import * as supabaseDb from '../server/db/supabase';

describe('1. Módulo de Pagos y Webhooks (Mercado Pago)', () => {
  const app = createTestApp();
  const testSecret = 'mp_webhook_secret_test_12345';
  const resourceId = 'preapproval_test_99999';
  const requestId = 'req-test-uuid-001';
  const timestamp = Math.floor(Date.now() / 1000).toString();

  beforeEach(() => {
    vi.restoreAllMocks();
    ENV.MERCADOPAGO_WEBHOOK_SECRET = testSecret;
  });

  describe('Validación estricta de firma HMAC SHA-256 y cabeceras', () => {
    it('debe rechazar (401) si falta MERCADOPAGO_WEBHOOK_SECRET en las variables de entorno', async () => {
      ENV.MERCADOPAGO_WEBHOOK_SECRET = '';

      const validSig = generateMercadoPagoSignature(testSecret, resourceId, requestId, timestamp);
      const res = await request(app)
        .post('/api/webhooks/mercadopago')
        .set('x-signature', validSig)
        .set('x-request-id', requestId)
        .send({
          type: 'subscription_preapproval',
          data: { id: resourceId },
        });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Unauthorized' });
    });

    it('debe rechazar (401) si la cabecera x-signature está ausente', async () => {
      const res = await request(app)
        .post('/api/webhooks/mercadopago')
        .set('x-request-id', requestId)
        .send({
          type: 'subscription_preapproval',
          data: { id: resourceId },
        });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Unauthorized' });
    });

    it('debe rechazar (401) si falta la cabecera x-request-id necesaria para la verificación de firma', async () => {
      const validSig = generateMercadoPagoSignature(testSecret, resourceId, requestId, timestamp);
      const res = await request(app)
        .post('/api/webhooks/mercadopago')
        .set('x-signature', validSig)
        .send({
          type: 'subscription_preapproval',
          data: { id: resourceId },
        });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Unauthorized' });
    });

    it('debe rechazar (401) si la firma HMAC SHA-256 es inválida (v1 adulterado)', async () => {
      const invalidSig = `ts=${timestamp},v1=baaaaaad0000000000000000000000000000000000000000000000000000dead`;
      const res = await request(app)
        .post('/api/webhooks/mercadopago')
        .set('x-signature', invalidSig)
        .set('x-request-id', requestId)
        .send({
          type: 'subscription_preapproval',
          data: { id: resourceId },
        });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Unauthorized' });
    });

    it('debe verificar la firma HMAC SHA-256 usando verifyMercadoPagoSignature directamente', () => {
      const validSig = generateMercadoPagoSignature(testSecret, resourceId, requestId, timestamp);

      const fakeReq = {
        headers: {
          'x-signature': validSig,
          'x-request-id': requestId,
        },
        query: {},
      } as any;

      expect(verifyMercadoPagoSignature(fakeReq, resourceId)).toBe(true);

      const tamperedReq = {
        headers: {
          'x-signature': validSig.slice(0, -3) + 'abc',
          'x-request-id': requestId,
        },
        query: {},
      } as any;

      expect(verifyMercadoPagoSignature(tamperedReq, resourceId)).toBe(false);
    });

    it('debe aceptar (200) cuando la firma HMAC SHA-256 y las cabeceras son totalmente válidas', async () => {
      const validSig = generateMercadoPagoSignature(testSecret, resourceId, requestId, timestamp);

      const res = await request(app)
        .post('/api/webhooks/mercadopago')
        .set('x-signature', validSig)
        .set('x-request-id', requestId)
        .send({
          type: 'subscription_preapproval',
          data: { id: resourceId },
        });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true });
    });
  });

  describe('Idempotencia de pagos y eventos aprobados', () => {
    it('debe registrar y recordar eventos aprobados procesados para evitar duplicación', () => {
      const eventKey = 'payment:test_pay_id_999';
      expect(isApprovedEventProcessed(eventKey)).toBe(false);

      markApprovedEventProcessed(eventKey);
      expect(isApprovedEventProcessed(eventKey)).toBe(true);
    });

    it('debe evitar actualizar la base de datos si el usuario ya posee el plan activo (idempotencia en BD)', async () => {
      const updateMock = vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      });

      const maybeSingleMock = vi.fn().mockResolvedValue({
        data: {
          plan_tier: 'pro',
          plan_status: 'active',
          mp_preapproval_id: 'preapproval_existing_123',
        },
      });

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: maybeSingleMock,
            }),
          }),
          update: updateMock,
        }),
      } as any;

      vi.spyOn(supabaseDb, 'createSupabaseAdminClient').mockReturnValue(mockSupabase);

      // Primer llamado: el perfil ya tiene el plan activo y el mismo preapprovalId
      await applySubscriptionStatusToProfile({
        userId: 'user-uuid-1',
        planTier: 'pro',
        approved: true,
        mpStatus: 'authorized',
        preapprovalId: 'preapproval_existing_123',
      });

      // Se verifica que la base de datos fue consultada pero NO actualizada redundante
      expect(maybeSingleMock).toHaveBeenCalled();
      expect(updateMock).not.toHaveBeenCalled();
    });

    it('debe actualizar la base de datos si el plan cambia o se aprueba por primera vez', async () => {
      const eqUpdateMock = vi.fn().mockResolvedValue({ error: null });
      const updateMock = vi.fn().mockReturnValue({
        eq: eqUpdateMock,
      });

      const maybeSingleMock = vi.fn().mockResolvedValue({
        data: {
          plan_tier: 'free',
          plan_status: 'active',
          mp_preapproval_id: null,
        },
      });

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: maybeSingleMock,
            }),
          }),
          update: updateMock,
        }),
      } as any;

      vi.spyOn(supabaseDb, 'createSupabaseAdminClient').mockReturnValue(mockSupabase);

      await applySubscriptionStatusToProfile({
        userId: 'user-uuid-1',
        planTier: 'business',
        approved: true,
        mpStatus: 'authorized',
        preapprovalId: 'preapproval_new_456',
      });

      expect(updateMock).toHaveBeenCalledWith({
        plan_tier: 'business',
        plan_status: 'active',
        mp_preapproval_id: 'preapproval_new_456',
      });
      expect(eqUpdateMock).toHaveBeenCalledWith('user_id', 'user-uuid-1');
    });
  });
});
