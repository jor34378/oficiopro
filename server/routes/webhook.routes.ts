import { Router, type Request, type Response } from 'express';
import {
  processWebhookNotification,
  verifyMercadoPagoSignature,
} from '../services/billing.service';
import { ENV } from '../config/env';

export const webhookRouter = Router();

function handleMercadoPagoWebhookGet(_req: Request, res: Response) {
  res.status(200).json({
    ok: true,
    endpoint: '/api/webhooks/mercadopago',
    message: 'Webhook de Mercado Pago activo. Enviá notificaciones vía POST.',
  });
}

async function handleMercadoPagoWebhookPost(req: Request, res: Response) {
  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const dataObj = (body.data && typeof body.data === 'object' ? body.data : {}) as Record<
      string,
      unknown
    >;

    const topicOrType = String(
      body.type || body.topic || req.query.type || req.query.topic || ''
    )
      .trim()
      .toLowerCase();
    const resourceId = String(
      dataObj.id || body.id || req.query['data.id'] || req.query.id || ''
    ).trim();

    // Validación estricta sin bypass: se requiere secreto configurado, header x-signature y HMAC válido
    const secret = ENV.MERCADOPAGO_WEBHOOK_SECRET;
    if (!secret) {
      console.warn('[Webhook MP] Rechazado: MERCADOPAGO_WEBHOOK_SECRET no está configurado.');
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const signatureHeader = req.headers['x-signature'];
    if (!signatureHeader) {
      console.warn('[Webhook MP] Rechazado: Header x-signature ausente.');
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    if (!resourceId || !verifyMercadoPagoSignature(req, resourceId)) {
      console.warn('[Webhook MP] Rechazado: Firma HMAC SHA-256 inválida o resourceId no válido.');
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    await processWebhookNotification(topicOrType, resourceId);
  } catch (err) {
    console.error('Mercado Pago webhook processing error:', err);
  }

  res.status(200).json({ received: true });
}

webhookRouter.get('/webhooks/mercadopago', handleMercadoPagoWebhookGet);
webhookRouter.post('/webhooks/mercadopago', handleMercadoPagoWebhookPost);
webhookRouter.get('/webhooks/mercado-pago', handleMercadoPagoWebhookGet);
webhookRouter.post('/webhooks/mercado-pago', handleMercadoPagoWebhookPost);
webhookRouter.get('/billing/webhook', handleMercadoPagoWebhookGet);
webhookRouter.post('/billing/webhook', handleMercadoPagoWebhookPost);
