import express from 'express';
import crypto from 'node:crypto';
import { apiRouter } from '../../server/routes/index';

export function createTestApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', apiRouter);
  return app;
}

export function generateMercadoPagoSignature(
  secret: string,
  resourceId: string,
  requestId: string,
  timestamp: string | number
): string {
  const manifest = `id:${resourceId};request-id:${requestId};ts:${timestamp};`;
  const v1 = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  return `ts=${timestamp},v1=${v1}`;
}
