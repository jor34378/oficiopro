import type { Request, Response, NextFunction } from 'express';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  message?: string;
  statusCode?: number;
}) {
  const {
    windowMs,
    max,
    message = 'Demasiadas solicitudes desde esta dirección IP. Por favor intentá nuevamente más tarde.',
    statusCode = 429,
  } = options;

  const hits = new Map<string, RateLimitRecord>();

  // Limpieza periódica para evitar fugas de memoria
  const cleanupInterval = Math.max(windowMs, 60000);
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [ip, record] of hits.entries()) {
      if (now >= record.resetTime) {
        hits.delete(ip);
      }
    }
  }, cleanupInterval);

  if (timer.unref) {
    timer.unref();
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    // En entorno test solo aplica si el test lo solicita explícitamente vía header
    if (process.env.NODE_ENV === 'test' && req.headers['x-test-rate-limit'] !== 'true') {
      return next();
    }

    const clientIp =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      'unknown-ip';

    const now = Date.now();
    let record = hits.get(clientIp);

    if (!record || now >= record.resetTime) {
      record = {
        count: 1,
        resetTime: now + windowMs,
      };
      hits.set(clientIp, record);
    } else {
      record.count += 1;
    }

    const remaining = Math.max(0, max - record.count);
    const resetSeconds = Math.ceil((record.resetTime - now) / 1000);

    res.setHeader('RateLimit-Limit', max);
    res.setHeader('RateLimit-Remaining', remaining);
    res.setHeader('RateLimit-Reset', resetSeconds);

    if (record.count > max) {
      res.setHeader('Retry-After', resetSeconds);
      res.status(statusCode).json({
        error: message,
        retry_after: resetSeconds,
      });
      return;
    }

    next();
  };
}

// 1. Limitador para endpoints de autenticación (Login / Register): 10 intentos por 15 min
export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Demasiados intentos de acceso o registro. Por seguridad, esperá 15 minutos.',
});

// 2. Limitador para endpoints financieros (Mercado Pago checkout): 15 creaciones por hora
export const billingRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 15,
  message: 'Límite de solicitudes de suscripción alcanzado. Intentá nuevamente más tarde.',
});

// 3. Limitador para webhooks de pasarela de pago: 120 peticiones por minuto
export const webhookRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: 'Demasiadas notificaciones de webhook. Tráfico retenido.',
});

// 4. Limitador general para el resto de la API: 150 peticiones por minuto
export const generalApiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 150,
  message: 'Límite de peticiones de API superado. Reducí la frecuencia de consultas.',
});
