import { Router, type Request, type Response } from 'express';
import { createSupabaseAdminClient, createSupabaseAnonClient } from '../db/supabase';
import {
  authenticateRequest,
  clearAuthCookies,
  parseCookies,
  setAuthCookies,
  type AuthedRequest,
} from '../middleware/auth';
import { loginSchema, registerSchema } from '../schemas/auth.schema';
import {
  ensureProfileForUser,
  mapUserSummary,
} from '../services/auth.service';
import { mapProfileRow } from '../services/profile.service';
import { ENV } from '../config/env';

export const authRouter = Router();

authRouter.post('/auth/register', async (req: Request, res: Response): Promise<void> => {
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
      res.status(400).json({ error: error.message || 'No se pudo completar el registro.' });
      return;
    }

    const registeredUser = data.user;
    if (!registeredUser) {
      res.status(500).json({ error: 'No recibimos el usuario desde Supabase Auth.' });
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
    res.status(500).json({
      error: err instanceof Error ? err.message : 'No pudimos registrar la cuenta.',
    });
  }
});

authRouter.post('/auth/login', async (req: Request, res: Response): Promise<void> => {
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
    res.status(500).json({
      error: err instanceof Error ? err.message : 'No pudimos iniciar sesión.',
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
    res.status(500).json({
      error: err instanceof Error ? err.message : 'No pudimos obtener los datos de la cuenta.',
    });
  }
}

authRouter.get('/me', authenticateRequest, handleGetMe);
authRouter.get('/auth/me', authenticateRequest, handleGetMe);
