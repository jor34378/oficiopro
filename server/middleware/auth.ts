import type { NextFunction, Request, Response } from 'express';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { ENV } from '../config/env';
import { createSupabaseAnonClient } from '../db/supabase';

export interface AuthedRequest extends Request {
  userId?: string;
  user?: User;
  accessToken?: string;
  supabase?: SupabaseClient;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function buildCookieString(
  req: Request,
  name: string,
  value: string,
  maxAgeSeconds: number
): string {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
    'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function setAuthCookies(
  req: Request,
  res: Response,
  accessToken: string,
  refreshToken?: string | null
) {
  const maxAge = 60 * 60 * 24 * 30;
  const cookies = [buildCookieString(req, ENV.ACCESS_COOKIE_NAME, accessToken, maxAge)];
  if (refreshToken) {
    cookies.push(buildCookieString(req, ENV.REFRESH_COOKIE_NAME, refreshToken, maxAge));
  }
  res.setHeader('Set-Cookie', cookies);
}

export function clearAuthCookies(req: Request, res: Response) {
  res.setHeader('Set-Cookie', [
    buildCookieString(req, ENV.ACCESS_COOKIE_NAME, '', 0),
    buildCookieString(req, ENV.REFRESH_COOKIE_NAME, '', 0),
  ]);
}

export async function authenticateRequest(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const cookies = parseCookies(req.headers.cookie);
  let accessToken: string | null = null;
  let usedCookieAuth = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    accessToken = authHeader.slice(7).trim();
  } else if (cookies[ENV.ACCESS_COOKIE_NAME]) {
    accessToken = cookies[ENV.ACCESS_COOKIE_NAME];
    usedCookieAuth = true;
  }

  const refreshToken = cookies[ENV.REFRESH_COOKIE_NAME] || null;

  if (!accessToken && !refreshToken) {
    res.status(401).json({ error: 'Sesión requerida. Iniciá sesión para continuar.' });
    return;
  }

  const anonBase = createSupabaseAnonClient();
  if (!anonBase) {
    res.status(500).json({
      error:
        'Falta configurar SUPABASE_URL y SUPABASE_ANON_KEY en las variables de entorno del servidor.',
    });
    return;
  }

  if (usedCookieAuth && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] || req.headers.host) as string | undefined;
    const originMatchesHost =
      origin && host ? origin.endsWith(`://${host}`) || origin === `http://${host}` : false;
    if (!hasCustomHeader && !originMatchesHost) {
      res.status(403).json({ error: 'Solicitud bloqueada por verificación de origen.' });
      return;
    }
  }

  let user: User | null = null;

  if (accessToken) {
    const { data, error } = await anonBase.auth.getUser(accessToken);
    if (!error && data.user) {
      user = data.user;
    }
  }

  if (!user && refreshToken) {
    const { data, error } = await anonBase.auth.refreshSession({ refresh_token: refreshToken });
    if (!error && data.session && data.user) {
      accessToken = data.session.access_token;
      user = data.user;
      setAuthCookies(req, res, data.session.access_token, data.session.refresh_token);
    }
  }

  if (!user || !accessToken) {
    res.status(401).json({ error: 'Tu sesión expiró. Volvé a iniciar sesión.' });
    return;
  }

  const scopedClient = createSupabaseAnonClient(accessToken);
  if (!scopedClient) {
    res.status(500).json({ error: 'Error inicializando cliente de Supabase.' });
    return;
  }

  req.user = user;
  req.userId = user.id;
  req.accessToken = accessToken;
  req.supabase = scopedClient;
  next();
}
