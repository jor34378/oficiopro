import { Router, type Response } from 'express';
import { authenticateRequest, type AuthedRequest } from '../middleware/auth';
import { budgetPayloadSchema, budgetQuickPatchSchema } from '../schemas/budget.schema';
import {
  createBudget,
  deleteBudget,
  duplicateBudget,
  listBudgets,
  quickPatchBudget,
  updateBudget,
} from '../services/budget.service';

export const budgetRouter = Router();

budgetRouter.get('/budgets', authenticateRequest, async (req: AuthedRequest, res: Response): Promise<void> => {
  try {
    const budgets = await listBudgets(req.supabase!, req.userId!);
    res.json({ budgets });
  } catch (err) {
    const error = err as Error;
    res.status(500).json({ error: error.message || 'No se pudieron cargar los presupuestos.' });
  }
});

budgetRouter.post('/budgets', authenticateRequest, async (req: AuthedRequest, res: Response): Promise<void> => {
  const parsed = budgetPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
    return;
  }

  try {
    const budget = await createBudget(req.supabase!, req.user!, parsed.data);
    res.status(201).json({ budget });
  } catch (err) {
    const error = err as Error & { statusCode?: number; code?: string };
    res.status(error.statusCode || 500).json({
      error: error.message || 'No se pudo guardar el presupuesto.',
      ...(error.code ? { code: error.code } : {}),
    });
  }
});

budgetRouter.put('/budgets/:id', authenticateRequest, async (req: AuthedRequest, res: Response): Promise<void> => {
  const parsed = budgetPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
    return;
  }

  try {
    const budget = await updateBudget(
      req.supabase!,
      req.user!,
      String(req.params.id),
      parsed.data
    );
    res.json({ budget });
  } catch (err) {
    const error = err as Error & { statusCode?: number; code?: string };
    res.status(error.statusCode || 500).json({
      error: error.message || 'No se pudo actualizar el presupuesto.',
      ...(error.code ? { code: error.code } : {}),
    });
  }
});

budgetRouter.patch(
  '/budgets/:id/quick',
  authenticateRequest,
  async (req: AuthedRequest, res: Response): Promise<void> => {
    const parsed = budgetQuickPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Datos inválidos' });
      return;
    }

    try {
      const budget = await quickPatchBudget(
        req.supabase!,
        req.user!,
        String(req.params.id),
        parsed.data
      );
      res.json({ budget });
    } catch (err) {
      const error = err as Error & { statusCode?: number; code?: string };
      res.status(error.statusCode || 500).json({
        error: error.message || 'No se pudo actualizar el presupuesto.',
        ...(error.code ? { code: error.code } : {}),
      });
    }
  }
);

budgetRouter.post(
  '/budgets/:id/duplicate',
  authenticateRequest,
  async (req: AuthedRequest, res: Response): Promise<void> => {
    try {
      const budget = await duplicateBudget(req.supabase!, req.user!, String(req.params.id));
      res.status(201).json({ budget });
    } catch (err) {
      const error = err as Error & { statusCode?: number; code?: string };
      res.status(error.statusCode || 500).json({
        error: error.message || 'No se pudo duplicar el presupuesto.',
        ...(error.code ? { code: error.code } : {}),
      });
    }
  }
);

budgetRouter.delete(
  '/budgets/:id',
  authenticateRequest,
  async (req: AuthedRequest, res: Response): Promise<void> => {
    try {
      await deleteBudget(req.supabase!, req.userId!, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      const error = err as Error & { statusCode?: number };
      res.status(error.statusCode || 500).json({
        error: error.message || 'No se pudo eliminar el presupuesto.',
      });
    }
  }
);
