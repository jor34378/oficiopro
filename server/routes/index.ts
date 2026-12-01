import { Router, type Request, type Response } from 'express';
import { generalApiRateLimiter } from '../middleware/rateLimit';
import { authRouter } from './auth.routes';
import { profileRouter } from './profile.routes';
import { catalogRouter } from './catalog.routes';
import { budgetRouter } from './budget.routes';
import { billingRouter } from './billing.routes';
import { webhookRouter } from './webhook.routes';

export const apiRouter = Router();

apiRouter.use(generalApiRateLimiter);

apiRouter.use(authRouter);
apiRouter.use(profileRouter);
apiRouter.use(catalogRouter);
apiRouter.use(budgetRouter);
apiRouter.use(billingRouter);
apiRouter.use(webhookRouter);

apiRouter.all('/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Ruta de API no encontrada.' });
});