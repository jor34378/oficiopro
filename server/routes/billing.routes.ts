import { Router, type Response } from 'express';
import { authenticateRequest, type AuthedRequest } from '../middleware/auth';
import { createBillingSchema } from '../schemas/billing.schema';
import { createSubscriptionCheckout, verifySubscription } from '../services/billing.service';

export const billingRouter = Router();

billingRouter.post(
  '/billing/create-subscription',
  authenticateRequest,
  async (req: AuthedRequest, res: Response): Promise<void> => {
    const parsed = createBillingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
      return;
    }

    try {
      const result = await createSubscriptionCheckout(req, req.user!, req.supabase!, parsed.data);
      res.status(201).json(result);
    } catch (err) {
      const error = err as Error & { statusCode?: number; mpDetails?: unknown };
      res.status(error.statusCode || 502).json({
        error: error.message || 'No pudimos conectarnos con Mercado Pago.',
        ...(error.mpDetails ? { mp_details: error.mpDetails } : {}),
      });
    }
  }
);

billingRouter.get(
  '/billing/verify-subscription',
  authenticateRequest,
  async (req: AuthedRequest, res: Response): Promise<void> => {
    const preapprovalId = String(req.query.preapproval_id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,100}$/.test(preapprovalId)) {
      res.status(400).json({ error: 'Identificador preapproval_id inválido.' });
      return;
    }

    try {
      const result = await verifySubscription(req.user!, req.supabase!, preapprovalId);
      res.json(result);
    } catch (err) {
      const error = err as Error & { statusCode?: number };
      res.status(error.statusCode || 502).json({
        error: error.message || 'Error consultando Mercado Pago.',
      });
    }
  }
);
