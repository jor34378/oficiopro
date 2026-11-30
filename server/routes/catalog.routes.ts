import { Router, type Response } from 'express';
import { authenticateRequest, type AuthedRequest } from '../middleware/auth';
import { catalogItemSchema } from '../schemas/catalog.schema';
import {
  createCatalogItem,
  deleteCatalogItem,
  listCatalogItems,
  updateCatalogItem,
} from '../services/catalog.service';

export const catalogRouter = Router();

catalogRouter.get('/catalog', authenticateRequest, async (req: AuthedRequest, res: Response): Promise<void> => {
  try {
    const items = await listCatalogItems(req.supabase!, req.userId!);
    res.json({ items });
  } catch (err) {
    const error = err as Error;
    res.status(500).json({ error: error.message || 'No se pudo cargar el catálogo.' });
  }
});

catalogRouter.post('/catalog', authenticateRequest, async (req: AuthedRequest, res: Response): Promise<void> => {
  const parsed = catalogItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
    return;
  }

  try {
    const item = await createCatalogItem(req.supabase!, req.user!, parsed.data);
    res.status(201).json({ item });
  } catch (err) {
    const error = err as Error & { statusCode?: number; code?: string };
    res.status(error.statusCode || 500).json({
      error: error.message || 'No se pudo guardar en el catálogo.',
      ...(error.code ? { code: error.code } : {}),
    });
  }
});

catalogRouter.patch('/catalog/:id', authenticateRequest, async (req: AuthedRequest, res: Response): Promise<void> => {
  const parsed = catalogItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
    return;
  }

  try {
    const item = await updateCatalogItem(
      req.supabase!,
      req.user!,
      String(req.params.id),
      parsed.data
    );
    res.json({ item });
  } catch (err) {
    const error = err as Error & { statusCode?: number; code?: string };
    res.status(error.statusCode || 500).json({
      error: error.message || 'No se pudo actualizar el trabajo.',
      ...(error.code ? { code: error.code } : {}),
    });
  }
});

catalogRouter.delete('/catalog/:id', authenticateRequest, async (req: AuthedRequest, res: Response): Promise<void> => {
  try {
    await deleteCatalogItem(req.supabase!, req.user!, String(req.params.id));
    res.json({ ok: true });
  } catch (err) {
    const error = err as Error & { statusCode?: number; code?: string };
    res.status(error.statusCode || 500).json({
      error: error.message || 'No se pudo eliminar el trabajo.',
      ...(error.code ? { code: error.code } : {}),
    });
  }
});
