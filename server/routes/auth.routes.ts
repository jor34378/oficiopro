import { timingSafeEqual } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { createSupabaseAdminClient, createSupabaseAnonClient } from '../db/supabase';
import {
  authenticateRequest,
  clearAuthCookies,
  parseCookies,
  setAuthCookies,
  type AuthedRequest,
} from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimit';
import { loginSchema, registerSchema } from '../schemas/auth.schema';
import {
  ensureProfileForUser,
  mapUserSummary,
} from '../services/auth.service';
import { mapProfileRow } from '../services/profile.service';
import { ENV } from '../config/env';

export const authRouter = Router();

authRouter.post('/auth/register', authRateLimiter, async (req: Request, res: Response): Promise<void> => {
  const supabase = createSupabaseAnonClient();
  if (!supabase) {
    res.status(500).json({
      error:
        'Falta configurar SUPABASE_URL y SUPABASE_ANON_KEY en las variables de entorno del servidor.',
    });
    return;
  }

  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
    return;
  }

  const { email, password, full_name, trade_specialty } = parsed.data;

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name,
          trade_specialty,
        },
      },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('already registered') || msg.includes('already exists')) {
        res.status(409).json({ error: 'Ya existe una cuenta registrada con ese correo.' });
        return;
      }
      res.status(400).json({ error: 'No se pudo completar el registro. Verificá los datos ingresados.' });
      return;
    }

    const registeredUser = data.user;
    if (!registeredUser) {
      res.status(500).json({ error: 'No pudimos completar el registro. Intentá nuevamente.' });
      return;
    }

    if (Array.isArray(registeredUser.identities) && registeredUser.identities.length === 0) {
      res.status(409).json({ error: 'Ya existe una cuenta registrada con ese correo.' });
      return;
    }

    if (data.session) {
      const scopedClient = createSupabaseAnonClient(data.session.access_token)!;
      const profileRow = await ensureProfileForUser(scopedClient, registeredUser, {
        fullName: full_name,
        tradeSpecialty: trade_specialty,
      });

      setAuthCookies(req, res, data.session.access_token, data.session.refresh_token);

      res.status(201).json({
        token: data.session.access_token,
        user: mapUserSummary(registeredUser, profileRow),
        profile: mapProfileRow(profileRow),
      });
      return;
    }

    const adminClient = createSupabaseAdminClient();
    if (adminClient) {
      try {
        await ensureProfileForUser(adminClient, registeredUser, {
          fullName: full_name,
          tradeSpecialty: trade_specialty,
        });
      } catch (profileErr) {
        console.error('Pre-create profile warning:', profileErr);
      }
    }

    res.status(201).json({
      requires_email_confirmation: true,
      message:
        'Cuenta creada. Revisá tu correo electrónico para confirmar tu email y luego iniciá sesión.',
    });
  } catch (err) {
    console.error('[Auth Register Error]:', err);
    res.status(500).json({
      error: 'No pudimos registrar la cuenta. Intentá nuevamente.',
    });
  }
});

authRouter.post('/auth/login', authRateLimiter, async (req: Request, res: Response): Promise<void> => {
  const supabase = createSupabaseAnonClient();
  if (!supabase) {
    res.status(500).json({
      error:
        'Falta configurar SUPABASE_URL y SUPABASE_ANON_KEY en las variables de entorno del servidor.',
    });
    return;
  }

  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Credenciales inválidas' });
    return;
  }

  const { email, password } = parsed.data;

  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.session || !data.user) {
      const raw = error?.message?.toLowerCase() || '';
      if (raw.includes('email not confirmed')) {
        res.status(401).json({
          error: 'Tu correo todavía no fue confirmado. Revisá tu bandeja de entrada.',
        });
        return;
      }
      res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
      return;
    }

    const scopedClient = createSupabaseAnonClient(data.session.access_token)!;
    const profileRow = await ensureProfileForUser(scopedClient, data.user);

    setAuthCookies(req, res, data.session.access_token, data.session.refresh_token);

    res.json({
      token: data.session.access_token,
      user: mapUserSummary(data.user, profileRow),
      profile: mapProfileRow(profileRow),
    });
  } catch (err) {
    console.error('[Auth Login Error]:', err);
    res.status(500).json({
      error: 'No pudimos iniciar sesión. Intentá nuevamente.',
    });
  }
});

authRouter.post('/auth/logout', async (req: Request, res: Response): Promise<void> => {
  const authHeader = req.headers.authorization;
  const cookies = parseCookies(req.headers.cookie);
  const token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : cookies[ENV.ACCESS_COOKIE_NAME] || null;

  if (token) {
    const scoped = createSupabaseAnonClient(token);
    if (scoped) {
      await scoped.auth.signOut().catch(() => undefined);
    }
  }

  clearAuthCookies(req, res);
  res.json({ ok: true });
});

async function handleGetMe(req: AuthedRequest, res: Response): Promise<void> {
  try {
    const profileRow = await ensureProfileForUser(req.supabase!, req.user!);
    res.json({
      user: mapUserSummary(req.user!, profileRow),
      profile: mapProfileRow(profileRow),
    });
  } catch (err) {
    console.error('[Auth Me Error]:', err);
    res.status(500).json({
      error: 'No pudimos obtener los datos de la cuenta.',
    });
  }
}

authRouter.get('/me', authenticateRequest, handleGetMe);
authRouter.get('/auth/me', authenticateRequest, handleGetMe);

function isValidBotSecret(provided: string, expected: string): boolean {
  if (!expected || !provided) return false;
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(providedBuf, expectedBuf);
}

authRouter.post('/internal/bot/session', async (req: Request, res: Response): Promise<void> => {
  const expectedSecret = ENV.BOT_INTERNAL_SECRET;
  const providedSecret = String(req.headers['x-bot-secret'] || '').trim();

  if (!isValidBotSecret(providedSecret, expectedSecret)) {
    res.status(401).json({ error: 'Unauthorized bot request' });
    return;
  }

  const email =
    typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) {
    res.status(400).json({ error: 'Falta email' });
    return;
  }

  const admin = createSupabaseAdminClient();
  const anon = createSupabaseAnonClient();
  if (!admin || !anon) {
    res.status(500).json({ error: 'Supabase no configurado' });
    return;
  }

  try {
    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    });

    const hashedToken = linkData?.properties?.hashed_token;
    if (linkError || !hashedToken) {
      res.status(404).json({ error: 'No se pudo generar sesión para ese usuario.' });
      return;
    }

    const { data: otpData, error: otpError } = await anon.auth.verifyOtp({
      type: 'magiclink',
      token_hash: hashedToken,
    });

    if (otpError || !otpData?.session?.access_token) {
      res.status(500).json({ error: 'No se pudo emitir access_token.' });
      return;
    }

    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json({
      token: otpData.session.access_token,
      expires_in: otpData.session.expires_in,
    });
  } catch (err) {
    console.error('[Bot Session Error]:', err);
    res.status(500).json({ error: 'Error interno emitiendo sesión.' });
  }
});