import { Router, type Response } from 'express';
import { authenticateRequest, type AuthedRequest } from '../middleware/auth';
import { profileUpdateSchema, subscriptionUpdateSchema } from '../schemas/profile.schema';
import { updateProfile, updateSubscription } from '../services/profile.service';

export const profileRouter = Router();

profileRouter.patch('/profile', authenticateRequest, async (req: AuthedRequest, res: Response): Promise<void> => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
    return;
  }

  try {
    const profile = await updateProfile(req.supabase!, req.user!, parsed.data);
    res.json({ profile });
  } catch (err) {
    const error = err as Error & { statusCode?: number; code?: string };
    res.status(error.statusCode || 500).json({
      error: error.message || 'No se pudo actualizar el perfil.',
      ...(error.code ? { code: error.code } : {}),
    });
  }
});

profileRouter.patch('/subscription', authenticateRequest, async (req: AuthedRequest, res: Response): Promise<void> => {
  const parsed = subscriptionUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Plan inválido.' });
    return;
  }

  try {
    const profile = await updateSubscription(req.supabase!, req.user!, parsed.data);
    res.json({ profile });
  } catch (err) {
    const error = err as Error & { statusCode?: number };
    res.status(error.statusCode || 500).json({
      error: error.message || 'No se pudo actualizar el plan.',
    });
  }
});
