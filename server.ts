import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ACCESS_COOKIE_NAME = 'oficiopro_sb_access';
const REFRESH_COOKIE_NAME = 'oficiopro_sb_refresh';

function getSupabaseConfig(): { url: string; anonKey: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

function createSupabaseAnonClient(accessToken?: string): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  return createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    ...(accessToken
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        }
      : {}),
  });
}

function createSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!cfg || !serviceRoleKey) return null;
  return createClient(cfg.url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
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

function buildCookieString(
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
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function setAuthCookies(
  req: Request,
  res: Response,
  accessToken: string,
  refreshToken?: string | null
) {
  const maxAge = 60 * 60 * 24 * 30;
  const cookies = [buildCookieString(req, ACCESS_COOKIE_NAME, accessToken, maxAge)];
  if (refreshToken) {
    cookies.push(buildCookieString(req, REFRESH_COOKIE_NAME, refreshToken, maxAge));
  }
  res.setHeader('Set-Cookie', cookies);
}

function clearAuthCookies(req: Request, res: Response) {
  res.setHeader('Set-Cookie', [
    buildCookieString(req, ACCESS_COOKIE_NAME, '', 0),
    buildCookieString(req, REFRESH_COOKIE_NAME, '', 0),
  ]);
}

interface AuthedRequest extends Request {
  userId?: string;
  user?: User;
  accessToken?: string;
  supabase?: SupabaseClient;
}

async function authenticateRequest(req: AuthedRequest, res: Response, next: NextFunction) {
  const anonBase = createSupabaseAnonClient();
  if (!anonBase) {
    res.status(500).json({
      error:
        'Falta configurar SUPABASE_URL y SUPABASE_ANON_KEY en las variables de entorno del servidor.',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  const cookies = parseCookies(req.headers.cookie);
  let accessToken: string | null = null;
  let usedCookieAuth = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    accessToken = authHeader.slice(7).trim();
  } else if (cookies[ACCESS_COOKIE_NAME]) {
    accessToken = cookies[ACCESS_COOKIE_NAME];
    usedCookieAuth = true;
  }

  const refreshToken = cookies[REFRESH_COOKIE_NAME] || null;

  if (!accessToken && !refreshToken) {
    res.status(401).json({ error: 'Sesión requerida. Iniciá sesión para continuar.' });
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

function mapUserSummary(user: User, profile?: Record<string, unknown> | null) {
  const metaName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';
  return {
    id: user.id,
    email: user.email || String(profile?.email ?? ''),
    full_name: String(profile?.full_name ?? metaName),
  };
}

function mapProfileRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    business_name: String(row.business_name ?? ''),
    full_name: String(row.full_name ?? ''),
    trade_specialty: String(row.trade_specialty ?? ''),
    cuit_dni: String(row.cuit_dni ?? ''),
    phone: String(row.phone ?? ''),
    email: String(row.email ?? ''),
    address: String(row.address ?? ''),
    zone: String(row.zone ?? ''),
    logo_data_url: String(row.logo_data_url ?? ''),
    alias_cbu: String(row.alias_cbu ?? ''),
    currency: String(row.currency ?? 'ARS'),
    usd_to_ars_rate: Number(row.usd_to_ars_rate ?? 1200),
    default_validity_days: Number(row.default_validity_days ?? 15),
    show_validity_default: Boolean(row.show_validity_default ?? true),
    exclude_materials_default: Boolean(row.exclude_materials_default ?? false),
    show_payment_terms_default: Boolean(row.show_payment_terms_default ?? true),
    default_payment_terms: String(
      row.default_payment_terms ??
        '50% de seña al aprobar el presupuesto y 50% al finalizar el trabajo.'
    ),
    plan_tier: String(row.plan_tier ?? 'free'),
    plan_status: String(row.plan_status ?? 'active'),
    mp_preapproval_id: String(row.mp_preapproval_id ?? ''),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function parseJsonArray(val: unknown): unknown[] {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapBudgetRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    budget_number: String(row.budget_number),
    status: String(row.status),
    client_name: String(row.client_name),
    client_phone: String(row.client_phone ?? ''),
    client_zone: String(row.client_zone ?? ''),
    client_address: String(row.client_address ?? ''),
    title: String(row.title ?? ''),
    items: parseJsonArray(row.items),
    materials: parseJsonArray(row.materials),
    discount_amount: Number(row.discount_amount ?? 0),
    discount_reason: String(row.discount_reason ?? ''),
    incluir_iva: Boolean(row.incluir_iva),
    validity_days: Number(row.validity_days ?? 15),
    fecha_vencimiento: row.fecha_vencimiento ? String(row.fecha_vencimiento) : '',
    show_validity: Boolean(row.show_validity),
    exclude_materials_note: Boolean(row.exclude_materials_note),
    show_payment_terms: Boolean(row.show_payment_terms),
    payment_terms: String(row.payment_terms ?? ''),
    notes: String(row.notes ?? ''),
    anticipo_monto: Number(row.anticipo_monto ?? 0),
    anticipo_cobrado: Boolean(row.anticipo_cobrado),
    subtotal: Number(row.subtotal ?? 0),
    iva_amount: Number(row.iva_amount ?? 0),
    total: Number(row.total ?? 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

async function seedStarterCatalogIfEmpty(supabase: SupabaseClient, userId: string) {
  const { count, error } = await supabase
    .from('item_catalog')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (error || (count ?? 0) > 0) return;

  const starters = [
    {
      user_id: userId,
      title: 'Boca eléctrica completa (toma o punto)',
      description: 'Cableado normalizado, bastidor, módulo y verificación de puesta a tierra.',
      unit: 'boca',
      suggested_price: 28000,
      category: 'Electricidad',
    },
    {
      user_id: userId,
      title: 'Armado de tablero seccional hasta 8 módulos',
      description: 'Instalación de disyuntor diferencial, térmicas bipolares y peines de conexión.',
      unit: 'unidad',
      suggested_price: 95000,
      category: 'Electricidad',
    },
    {
      user_id: userId,
      title: 'Cañería termofusión agua fría/caliente',
      description: 'Tendido, fijación y prueba hidráulica de hermeticidad por metro lineal.',
      unit: 'metros',
      suggested_price: 18500,
      category: 'Plomería',
    },
    {
      user_id: userId,
      title: 'Instalación aire acondicionado split hasta 3500F',
      description: 'Montaje unidad interior/exterior, vacío con bomba y prueba de rendimiento.',
      unit: 'unidad',
      suggested_price: 145000,
      category: 'Climatización',
    },
    {
      user_id: userId,
      title: 'Visita técnica y diagnóstico de falla',
      description: 'Relevamiento en domicilio, detección de falla y presupuesto detallado.',
      unit: 'visita',
      suggested_price: 22000,
      category: 'General',
    },
  ];

  await supabase.from('item_catalog').insert(starters);
}

async function ensureProfileForUser(
  supabase: SupabaseClient,
  user: User,
  extras?: { fullName?: string; tradeSpecialty?: string }
): Promise<Record<string, unknown>> {
  const { data: existing, error: fetchError } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`No se pudo consultar el perfil: ${fetchError.message}`);
  }

  if (existing) {
    return existing as Record<string, unknown>;
  }

  const metaName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';
  const metaTrade =
    typeof user.user_metadata?.trade_specialty === 'string'
      ? user.user_metadata.trade_specialty
      : '';

  const fullName = (extras?.fullName || metaName || '').trim();
  const tradeSpecialty =
    (extras?.tradeSpecialty || metaTrade || '').trim() || 'Instalaciones y Servicios Generales';

  const insertPayload = {
    user_id: user.id,
    business_name: fullName,
    full_name: fullName,
    trade_specialty: tradeSpecialty,
    email: user.email || '',
    plan_tier: 'free',
    plan_status: 'active',
    usd_to_ars_rate: 1200,
    mp_preapproval_id: '',
  };

  const { data: inserted, error: insertError } = await supabase
    .from('profiles')
    .insert(insertPayload)
    .select('*')
    .single();

  if (insertError) {
    // Handle possible race condition if another request inserted concurrently
    const { data: retry } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    if (retry) return retry as Record<string, unknown>;
    throw new Error(`No se pudo crear el perfil: ${insertError.message}`);
  }

  await seedStarterCatalogIfEmpty(supabase, user.id);

  return inserted as Record<string, unknown>;
}

const registerSchema = z.object({
  email: z.string().trim().email('Ingresá un correo válido').toLowerCase(),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
  full_name: z.string().trim().min(2, 'Ingresá tu nombre o razón social'),
  trade_specialty: z.string().trim().optional().default(''),
});

const loginSchema = z.object({
  email: z.string().trim().email('Ingresá un correo válido').toLowerCase(),
  password: z.string().min(1, 'Ingresá tu contraseña'),
});

const catalogItemSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio'),
  description: z.string().trim().optional().default(''),
  unit: z.string().trim().min(1).default('unidad'),
  suggested_price: z.coerce.number().min(0, 'El precio no puede ser negativo'),
  category: z.string().trim().optional().default('General'),
});

const budgetPayloadSchema = z.object({
  title: z.string().trim().min(1, 'Ingresá un título para el presupuesto'),
  status: z.enum(['borrador', 'enviado', 'aprobado', 'rechazado']).default('borrador'),
  client_name: z.string().trim().min(1, 'El nombre del cliente es obligatorio'),
  client_phone: z.string().trim().optional().default(''),
  client_zone: z.string().trim().optional().default(''),
  client_address: z.string().trim().optional().default(''),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        catalog_item_id: z.string().optional(),
        title: z.string().trim().min(1),
        description: z.string().optional().default(''),
        quantity: z.coerce.number().positive(),
        unit: z.string().trim().min(1),
        unit_price: z.coerce.number().min(0),
      })
    )
    .min(1, 'Agregá al menos un ítem de trabajo'),
  materials: z
    .array(
      z.object({
        id: z.string().min(1),
        descripcion: z.string().trim().min(1),
        cantidad: z.coerce.number().positive(),
        unidad: z.enum([
          'unidad',
          'm²',
          'm³',
          'metros',
          'kg',
          'litros',
          'rollo',
          'caja',
          'bolsa',
          'global',
        ]),
        costo_estimado: z.coerce.number().min(0).optional(),
        aporta_cliente: z.boolean().optional().default(false),
      })
    )
    .default([]),
  discount_amount: z.coerce.number().min(0).default(0),
  discount_reason: z.string().trim().optional().default(''),
  incluir_iva: z.boolean().default(false),
  validity_days: z.coerce.number().int().min(1).max(365).default(15),
  fecha_vencimiento: z.string().optional().default(''),
  show_validity: z.boolean().default(true),
  exclude_materials_note: z.boolean().default(false),
  show_payment_terms: z.boolean().default(true),
  payment_terms: z.string().trim().optional().default(''),
  notes: z.string().trim().optional().default(''),
  anticipo_monto: z.coerce.number().min(0).default(0),
  anticipo_cobrado: z.boolean().default(false),
});

const profileUpdateSchema = z.object({
  business_name: z.string().trim().max(120).optional(),
  full_name: z.string().trim().max(120).optional(),
  trade_specialty: z.string().trim().max(120).optional(),
  cuit_dni: z.string().trim().max(40).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(120).optional(),
  address: z.string().trim().max(200).optional(),
  zone: z.string().trim().max(120).optional(),
  logo_data_url: z.string().max(400000).optional(),
  alias_cbu: z.string().trim().max(120).optional(),
  currency: z.enum(['ARS', 'USD', 'UYU', 'CLP', 'MXN']).optional(),
  usd_to_ars_rate: z.coerce.number().min(1).max(1000000).optional(),
  default_validity_days: z.coerce.number().int().min(1).max(365).optional(),
  show_validity_default: z.boolean().optional(),
  exclude_materials_default: z.boolean().optional(),
  show_payment_terms_default: z.boolean().optional(),
  default_payment_terms: z.string().trim().max(500).optional(),
});

const subscriptionUpdateSchema = z.object({
  plan_tier: z.enum(['free', 'pro', 'business']),
  usd_to_ars_rate: z.coerce.number().min(1).max(1000000).optional(),
});

async function nextBudgetNumberForUser(
  supabase: SupabaseClient,
  userId: string
): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `P-${year}-`;
  const { data } = await supabase
    .from('budgets')
    .select('budget_number')
    .eq('user_id', userId)
    .like('budget_number', `${prefix}%`);

  let maxSeq = 0;
  for (const row of data ?? []) {
    const suffix = Number(String(row.budget_number).slice(prefix.length));
    if (Number.isFinite(suffix) && suffix > maxSeq) {
      maxSeq = suffix;
    }
  }
  const seq = String(maxSeq + 1).padStart(3, '0');
  return `${prefix}${seq}`;
}

function verifyMercadoPagoSignature(req: Request, resourceId: string): boolean {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim();
  if (!secret) return true;

  const signatureHeader = String(req.headers['x-signature'] || '').trim();
  const xRequestId = String(req.headers['x-request-id'] || '').trim();
  if (!signatureHeader) return false;

  let ts = '';
  let v1 = '';
  for (const part of signatureHeader.split(',')) {
    const [rawKey, ...rest] = part.split('=');
    const key = rawKey?.trim().toLowerCase();
    const val = rest.join('=').trim();
    if (key === 'ts') ts = val;
    if (key === 'v1') v1 = val.toLowerCase();
  }

  if (!ts || !v1) return false;

  const queryDataId = String(req.query['data.id'] || req.query.id || '').trim();
  const candidateIds = Array.from(
    new Set(
      [
        resourceId,
        resourceId.toLowerCase(),
        queryDataId,
        queryDataId.toLowerCase(),
      ].filter(Boolean)
    )
  );

  const sigBuf = Buffer.from(v1, 'utf8');
  for (const idCandidate of candidateIds) {
    const manifest = `id:${idCandidate};request-id:${xRequestId};ts:${ts};`;
    const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf)) {
      return true;
    }
  }

  return false;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/auth/register', async (req: Request, res: Response) => {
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

      // Email confirmation enabled in Supabase: try pre-creating profile via service role if available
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

  app.post('/api/auth/login', async (req: Request, res: Response) => {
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

  app.post('/api/auth/logout', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const cookies = parseCookies(req.headers.cookie);
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : cookies[ACCESS_COOKIE_NAME] || null;

    if (token) {
      const scoped = createSupabaseAnonClient(token);
      if (scoped) {
        await scoped.auth.signOut().catch(() => undefined);
      }
    }

    clearAuthCookies(req, res);
    res.json({ ok: true });
  });

  async function handleGetMe(req: AuthedRequest, res: Response) {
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

  app.get('/api/me', authenticateRequest, handleGetMe);
  app.get('/api/auth/me', authenticateRequest, handleGetMe);

  app.patch('/api/profile', authenticateRequest, async (req: AuthedRequest, res: Response) => {
    const userId = req.userId!;
    const supabase = req.supabase!;

    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
      return;
    }

    const current = await ensureProfileForUser(supabase, req.user!);
    const data = parsed.data;

    if (data.logo_data_url && data.logo_data_url.length > 0 && current.plan_tier === 'free') {
      res.status(403).json({
        error: 'El logo personalizado en PDF está disponible desde el Plan Pro.',
        code: 'PLAN_LIMIT_REACHED',
      });
      return;
    }

    const updateFields = {
      business_name: String(data.business_name ?? current.business_name ?? ''),
      full_name: String(data.full_name ?? current.full_name ?? ''),
      trade_specialty: String(data.trade_specialty ?? current.trade_specialty ?? ''),
      cuit_dni: String(data.cuit_dni ?? current.cuit_dni ?? ''),
      phone: String(data.phone ?? current.phone ?? ''),
      email: String(data.email ?? current.email ?? ''),
      address: String(data.address ?? current.address ?? ''),
      zone: String(data.zone ?? current.zone ?? ''),
      logo_data_url: String(data.logo_data_url ?? current.logo_data_url ?? ''),
      alias_cbu: String(data.alias_cbu ?? current.alias_cbu ?? ''),
      currency: String(data.currency ?? current.currency ?? 'ARS'),
      usd_to_ars_rate: Number(data.usd_to_ars_rate ?? current.usd_to_ars_rate ?? 1200),
      default_validity_days: Number(
        data.default_validity_days ?? current.default_validity_days ?? 15
      ),
      show_validity_default:
        data.show_validity_default !== undefined
          ? data.show_validity_default
          : Boolean(current.show_validity_default ?? true),
      exclude_materials_default:
        data.exclude_materials_default !== undefined
          ? data.exclude_materials_default
          : Boolean(current.exclude_materials_default ?? false),
      show_payment_terms_default:
        data.show_payment_terms_default !== undefined
          ? data.show_payment_terms_default
          : Boolean(current.show_payment_terms_default ?? true),
      default_payment_terms: String(
        data.default_payment_terms ?? current.default_payment_terms ?? ''
      ),
    };

    const { data: updated, error } = await supabase
      .from('profiles')
      .update(updateFields)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (error || !updated) {
      res.status(500).json({ error: error?.message || 'No se pudo actualizar el perfil.' });
      return;
    }

    res.json({ profile: mapProfileRow(updated as Record<string, unknown>) });
  });

  app.patch(
    '/api/subscription',
    authenticateRequest,
    async (req: AuthedRequest, res: Response) => {
      const userId = req.userId!;
      const supabase = req.supabase!;

      const parsed = subscriptionUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Plan inválido.' });
        return;
      }

      if (parsed.data.plan_tier !== 'free') {
        res.status(403).json({
          error: 'Para activar Plan Pro o Negocio completá la suscripción con Mercado Pago.',
        });
        return;
      }

      const current = await ensureProfileForUser(supabase, req.user!);
      const { data: updated, error } = await supabase
        .from('profiles')
        .update({
          plan_tier: 'free',
          plan_status: 'active',
          usd_to_ars_rate: Number(parsed.data.usd_to_ars_rate ?? current.usd_to_ars_rate ?? 1200),
        })
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error || !updated) {
        res.status(500).json({ error: error?.message || 'No se pudo actualizar el plan.' });
        return;
      }

      res.json({ profile: mapProfileRow(updated as Record<string, unknown>) });
    }
  );

  const PLAN_USD_PRICE: Record<'pro' | 'business', number> = {
    pro: 7,
    business: 20,
  };

  function getMpAccessToken(): string | null {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
    return token && token.length > 0 ? token : null;
  }

  function resolveAppUrl(req: Request): string {
    const envUrl = process.env.APP_URL?.trim();
    if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envUrl)) {
      return envUrl.replace(/\/+$/, '');
    }
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
      .split(',')[0]
      .trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000')
      .split(',')[0]
      .trim();
    return `${proto}://${host}`;
  }

  function formatMpError(payload: unknown, fallback: string): string {
    if (!payload || typeof payload !== 'object') return fallback;
    const obj = payload as Record<string, unknown>;
    const causes = Array.isArray(obj.cause)
      ? obj.cause
          .map((c) => {
            if (c && typeof c === 'object') {
              const rec = c as Record<string, unknown>;
              return String(rec.description || rec.code || '').trim();
            }
            return '';
          })
          .filter(Boolean)
      : [];
    const baseMsg =
      typeof obj.message === 'string'
        ? obj.message
        : typeof obj.error === 'string'
          ? obj.error
          : '';
    if (baseMsg && causes.length > 0) return `${baseMsg} (${causes.join('; ')})`;
    if (baseMsg) return baseMsg;
    if (causes.length > 0) return causes.join('; ');
    return fallback;
  }

  function parseExternalReference(
    ref: unknown
  ): { userId: string; planTier: 'pro' | 'business' } | null {
    if (typeof ref !== 'string') return null;
    const idx = ref.lastIndexOf(':');
    if (idx <= 0) return null;
    const userId = ref.slice(0, idx).trim();
    const planTier = ref.slice(idx + 1).trim();
    if (!userId || (planTier !== 'pro' && planTier !== 'business')) return null;
    return { userId, planTier };
  }

  async function isPreapprovalApproved(
    mpToken: string,
    preapprovalId: string,
    mpData: Record<string, unknown>
  ): Promise<boolean> {
    const status = String(mpData.status || '').toLowerCase();
    if (status === 'authorized') return true;
    if (status !== 'pending') return false;

    const summarized = mpData.summarized as Record<string, unknown> | undefined;
    if (
      Number(summarized?.charged_quantity || 0) > 0 ||
      Number(summarized?.last_charged_amount || 0) > 0
    ) {
      return true;
    }

    try {
      const authPayRes = await fetch(
        `https://api.mercadopago.com/authorized_payments/search?preapproval_id=${encodeURIComponent(
          preapprovalId
        )}`,
        {
          headers: { Authorization: `Bearer ${mpToken}` },
        }
      );
      if (!authPayRes.ok) return false;
      const authPayJson = (await authPayRes.json()) as {
        results?: Array<{ status?: string; payment?: { status?: string } }>;
      };
      const results = Array.isArray(authPayJson.results) ? authPayJson.results : [];
      return results.some(
        (r) =>
          String(r?.payment?.status || '').toLowerCase() === 'approved' ||
          String(r?.status || '').toLowerCase() === 'processed'
      );
    } catch {
      return false;
    }
  }

  const createBillingSchema = z.object({
    plan_tier: z.enum(['pro', 'business']),
    payer_email: z
      .string()
      .trim()
      .email('Ingresá un email válido para Mercado Pago')
      .optional()
      .or(z.literal('')),
    usd_to_ars_rate: z.coerce.number().min(1).max(1000000).optional(),
  });

  app.post(
    '/api/billing/create-subscription',
    authenticateRequest,
    async (req: AuthedRequest, res: Response) => {
      const mpToken = getMpAccessToken();
      if (!mpToken) {
        res.status(500).json({
          error:
            'Falta configurar MERCADOPAGO_ACCESS_TOKEN en las variables de entorno del servidor.',
        });
        return;
      }

      const parsed = createBillingSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
        return;
      }

      const userId = req.userId!;
      const supabase = req.supabase!;
      const profileRow = await ensureProfileForUser(supabase, req.user!);

      const effectiveRate = Number(
        parsed.data.usd_to_ars_rate ?? profileRow.usd_to_ars_rate ?? 1200
      );
      if (parsed.data.usd_to_ars_rate !== undefined) {
        await supabase
          .from('profiles')
          .update({ usd_to_ars_rate: effectiveRate })
          .eq('user_id', userId);
      }

      const planTier = parsed.data.plan_tier;
      const usdPrice = PLAN_USD_PRICE[planTier];
      const amountArs = Math.max(15, Math.round(usdPrice * effectiveRate));
      const payerEmail =
        (parsed.data.payer_email && parsed.data.payer_email.trim()) ||
        req.user?.email ||
        String(profileRow.email || '');

      if (!payerEmail) {
        res.status(400).json({
          error: 'Ingresá un email de cuenta Mercado Pago para generar la suscripción.',
        });
        return;
      }

      const appUrl = resolveAppUrl(req);
      const mpBody = {
        reason:
          planTier === 'pro'
            ? 'OficioPro - Plan Pro Mensual'
            : 'OficioPro - Plan Negocio Mensual',
        external_reference: `${userId}:${planTier}`,
        payer_email: payerEmail,
        auto_recurring: {
          frequency: 1,
          frequency_type: 'months',
          transaction_amount: amountArs,
          currency_id: 'ARS',
        },
        back_url: `${appUrl}/?mp_return=1&plan=${planTier}`,
        status: 'pending',
      };

      try {
        const mpRes = await fetch('https://api.mercadopago.com/preapproval', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${mpToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(mpBody),
        });

        const mpData = (await mpRes.json().catch(() => ({}))) as Record<string, unknown>;
        if (!mpRes.ok) {
          res.status(mpRes.status >= 400 && mpRes.status < 500 ? mpRes.status : 502).json({
            error: formatMpError(
              mpData,
              `Mercado Pago rechazó la creación de la suscripción (HTTP ${mpRes.status}).`
            ),
            mp_details: mpData,
          });
          return;
        }

        const initPoint = String(mpData.init_point || mpData.sandbox_init_point || '');
        const preapprovalId = String(mpData.id || '');
        if (!initPoint || !/^https:\/\//i.test(initPoint) || !preapprovalId) {
          res.status(502).json({
            error: 'Mercado Pago no devolvió una URL de checkout válida.',
          });
          return;
        }

        res.status(201).json({
          checkout_url: initPoint,
          preapproval_id: preapprovalId,
          amount_ars: amountArs,
        });
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? `No pudimos conectarnos con Mercado Pago: ${err.message}`
              : 'No pudimos conectarnos con Mercado Pago.',
        });
      }
    }
  );

  app.get(
    '/api/billing/verify-subscription',
    authenticateRequest,
    async (req: AuthedRequest, res: Response) => {
      const mpToken = getMpAccessToken();
      if (!mpToken) {
        res.status(500).json({
          error:
            'Falta configurar MERCADOPAGO_ACCESS_TOKEN en las variables de entorno del servidor.',
        });
        return;
      }

      const preapprovalId = String(req.query.preapproval_id || '').trim();
      if (!/^[a-zA-Z0-9_-]{4,100}$/.test(preapprovalId)) {
        res.status(400).json({ error: 'Identificador preapproval_id inválido.' });
        return;
      }

      const userId = req.userId!;
      const supabase = req.supabase!;
      try {
        const mpRes = await fetch(
          `https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`,
          {
            headers: {
              Authorization: `Bearer ${mpToken}`,
            },
          }
        );

        const mpData = (await mpRes.json().catch(() => ({}))) as Record<string, unknown>;
        if (!mpRes.ok) {
          res.status(mpRes.status >= 400 && mpRes.status < 500 ? mpRes.status : 502).json({
            error: formatMpError(
              mpData,
              `No se pudo verificar la suscripción en Mercado Pago (HTTP ${mpRes.status}).`
            ),
          });
          return;
        }

        const extRef = parseExternalReference(mpData.external_reference);
        if (!extRef || extRef.userId !== userId) {
          res.status(403).json({
            error: 'La suscripción consultada no pertenece a la cuenta autenticada.',
          });
          return;
        }

        const mpStatus = String(mpData.status || '').toLowerCase();
        const approved = await isPreapprovalApproved(mpToken, preapprovalId, mpData);

        if (approved) {
          await supabase
            .from('profiles')
            .update({
              plan_tier: extRef.planTier,
              plan_status: 'active',
              mp_preapproval_id: preapprovalId,
            })
            .eq('user_id', userId);
        } else if (mpStatus === 'paused' || mpStatus === 'cancelled') {
          await supabase
            .from('profiles')
            .update({
              plan_tier: 'free',
              plan_status: 'canceled',
              mp_preapproval_id: preapprovalId,
            })
            .eq('user_id', userId);
        }

        const updatedProfile = await ensureProfileForUser(supabase, req.user!);

        res.json({
          activated: approved,
          status: mpStatus,
          plan_tier: approved ? extRef.planTier : String(updatedProfile.plan_tier || 'free'),
          profile: mapProfileRow(updatedProfile),
        });
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? `Error consultando Mercado Pago: ${err.message}`
              : 'Error consultando Mercado Pago.',
        });
      }
    }
  );

  async function applySubscriptionStatusToProfile(params: {
    userId: string;
    planTier: 'pro' | 'business';
    approved: boolean;
    mpStatus: string;
    preapprovalId?: string;
  }) {
    const adminClient = createSupabaseAdminClient();
    const sbClient = adminClient ?? createSupabaseAnonClient();
    if (!sbClient) return;

    if (!adminClient) {
      console.warn(
        'Mercado Pago webhook: SUPABASE_SERVICE_ROLE_KEY no está configurada; RLS puede bloquear la actualización de profiles.'
      );
    }

    if (params.approved) {
      const updatePayload: Record<string, string> = {
        plan_tier: params.planTier,
        plan_status: 'active',
      };
      if (params.preapprovalId) {
        updatePayload.mp_preapproval_id = params.preapprovalId;
      }
      const { error } = await sbClient
        .from('profiles')
        .update(updatePayload)
        .eq('user_id', params.userId);
      if (error) {
        console.error('Supabase webhook profile update error:', error.message);
      }
    } else if (
      params.mpStatus === 'paused' ||
      params.mpStatus === 'cancelled' ||
      params.mpStatus === 'refunded' ||
      params.mpStatus === 'charged_back'
    ) {
      const updatePayload: Record<string, string> = {
        plan_tier: 'free',
        plan_status: 'canceled',
      };
      if (params.preapprovalId) {
        updatePayload.mp_preapproval_id = params.preapprovalId;
      }
      const { error } = await sbClient
        .from('profiles')
        .update(updatePayload)
        .eq('user_id', params.userId);
      if (error) {
        console.error('Supabase webhook profile cancel error:', error.message);
      }
    }
  }

  async function processPreapprovalWebhook(mpToken: string, preapprovalId: string) {
    const mpRes = await fetch(
      `https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`,
      {
        headers: { Authorization: `Bearer ${mpToken}` },
      }
    );
    if (!mpRes.ok) return;

    const mpData = (await mpRes.json().catch(() => ({}))) as Record<string, unknown>;
    const extRef = parseExternalReference(mpData.external_reference);
    if (!extRef) return;

    const mpStatus = String(mpData.status || '').toLowerCase();
    const approved = await isPreapprovalApproved(mpToken, preapprovalId, mpData);
    await applySubscriptionStatusToProfile({
      userId: extRef.userId,
      planTier: extRef.planTier,
      approved,
      mpStatus,
      preapprovalId,
    });
  }

  async function processPaymentWebhook(
    mpToken: string,
    paymentId: string,
    isAuthorizedPayment: boolean
  ) {
    const endpoint = isAuthorizedPayment
      ? `https://api.mercadopago.com/authorized_payments/${encodeURIComponent(paymentId)}`
      : `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`;

    const mpRes = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${mpToken}` },
    });
    if (!mpRes.ok) return;

    const payData = (await mpRes.json().catch(() => ({}))) as Record<string, unknown>;
    const metadata = (payData.metadata && typeof payData.metadata === 'object'
      ? payData.metadata
      : {}) as Record<string, unknown>;
    const nestedPayment = (payData.payment && typeof payData.payment === 'object'
      ? payData.payment
      : {}) as Record<string, unknown>;

    const linkedPreapprovalId = String(
      payData.preapproval_id || metadata.preapproval_id || ''
    ).trim();

    if (linkedPreapprovalId && /^[a-zA-Z0-9_-]{4,100}$/.test(linkedPreapprovalId)) {
      await processPreapprovalWebhook(mpToken, linkedPreapprovalId);
      return;
    }

    const extRef = parseExternalReference(
      payData.external_reference || nestedPayment.external_reference
    );
    if (!extRef) return;

    const payStatus = String(
      nestedPayment.status || payData.status || ''
    ).toLowerCase();
    const approved = payStatus === 'approved' || payStatus === 'processed';

    await applySubscriptionStatusToProfile({
      userId: extRef.userId,
      planTier: extRef.planTier,
      approved,
      mpStatus: payStatus,
    });
  }

  function handleMercadoPagoWebhookGet(_req: Request, res: Response) {
    res.status(200).json({
      ok: true,
      endpoint: '/api/webhooks/mercadopago',
      message: 'Webhook de Mercado Pago activo. Enviá notificaciones vía POST.',
    });
  }

  async function handleMercadoPagoWebhookPost(req: Request, res: Response) {
    try {
      const mpToken = getMpAccessToken();
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const dataObj = (body.data && typeof body.data === 'object' ? body.data : {}) as Record<
        string,
        unknown
      >;

      const topicOrType = String(
        body.type || body.topic || req.query.type || req.query.topic || ''
      )
        .trim()
        .toLowerCase();
      const resourceId = String(
        dataObj.id || body.id || req.query['data.id'] || req.query.id || ''
      ).trim();

      if (process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim()) {
        if (!resourceId || !verifyMercadoPagoSignature(req, resourceId)) {
          console.warn('Mercado Pago webhook: firma x-signature inválida.');
          res.status(401).json({ error: 'Firma de webhook inválida.' });
          return;
        }
      }

      const isValidId = /^[a-zA-Z0-9_-]{4,100}$/.test(resourceId);
      if (mpToken && isValidId) {
        if (topicOrType === 'subscription_preapproval' || topicOrType === 'preapproval') {
          await processPreapprovalWebhook(mpToken, resourceId);
        } else if (topicOrType === 'subscription_authorized_payment') {
          await processPaymentWebhook(mpToken, resourceId, true);
        } else if (topicOrType === 'payment') {
          await processPaymentWebhook(mpToken, resourceId, false);
        }
      }
    } catch (err) {
      console.error('Mercado Pago webhook processing error:', err);
    }

    res.status(200).json({ received: true });
  }

  app.get('/api/webhooks/mercadopago', handleMercadoPagoWebhookGet);
  app.post('/api/webhooks/mercadopago', handleMercadoPagoWebhookPost);
  app.get('/api/webhooks/mercado-pago', handleMercadoPagoWebhookGet);
  app.post('/api/webhooks/mercado-pago', handleMercadoPagoWebhookPost);
  app.get('/api/billing/webhook', handleMercadoPagoWebhookGet);
  app.post('/api/billing/webhook', handleMercadoPagoWebhookPost);

  app.get('/api/catalog', authenticateRequest, async (req: AuthedRequest, res: Response) => {
    const userId = req.userId!;
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('item_catalog')
      .select('*')
      .eq('user_id', userId)
      .order('category', { ascending: true })
      .order('title', { ascending: true });

    if (error) {
      res.status(500).json({ error: error.message || 'No se pudo cargar el catálogo.' });
      return;
    }

    res.json({ items: data ?? [] });
  });

  app.post('/api/catalog', authenticateRequest, async (req: AuthedRequest, res: Response) => {
    const userId = req.userId!;
    const supabase = req.supabase!;

    const profile = await ensureProfileForUser(supabase, req.user!);
    if ((profile.plan_tier || 'free') === 'free') {
      res.status(403).json({
        error: 'El catálogo de trabajos recurrentes está habilitado desde el Plan Pro.',
        code: 'PLAN_LIMIT_REACHED',
      });
      return;
    }

    const parsed = catalogItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
      return;
    }

    const d = parsed.data;
    const { data: created, error } = await supabase
      .from('item_catalog')
      .insert({
        user_id: userId,
        title: d.title,
        description: d.description,
        unit: d.unit,
        suggested_price: d.suggested_price,
        category: d.category,
      })
      .select('*')
      .single();

    if (error || !created) {
      res.status(500).json({ error: error?.message || 'No se pudo guardar en el catálogo.' });
      return;
    }

    res.status(201).json({ item: created });
  });

  app.patch('/api/catalog/:id', authenticateRequest, async (req: AuthedRequest, res: Response) => {
    const userId = req.userId!;
    const supabase = req.supabase!;

    const profile = await ensureProfileForUser(supabase, req.user!);
    if ((profile.plan_tier || 'free') === 'free') {
      res.status(403).json({
        error: 'Editar trabajos recurrentes está habilitado desde el Plan Pro.',
        code: 'PLAN_LIMIT_REACHED',
      });
      return;
    }

    const id = String(req.params.id);
    const { data: existing } = await supabase
      .from('item_catalog')
      .select('id')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (!existing) {
      res.status(404).json({ error: 'Trabajo recurrente no encontrado.' });
      return;
    }

    const parsed = catalogItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
      return;
    }

    const d = parsed.data;
    const { data: updated, error } = await supabase
      .from('item_catalog')
      .update({
        title: d.title,
        description: d.description,
        unit: d.unit,
        suggested_price: d.suggested_price,
        category: d.category,
      })
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (error || !updated) {
      res.status(500).json({ error: error?.message || 'No se pudo actualizar el trabajo.' });
      return;
    }

    res.json({ item: updated });
  });

  app.delete(
    '/api/catalog/:id',
    authenticateRequest,
    async (req: AuthedRequest, res: Response) => {
      const userId = req.userId!;
      const supabase = req.supabase!;

      const profile = await ensureProfileForUser(supabase, req.user!);
      if ((profile.plan_tier || 'free') === 'free') {
        res.status(403).json({
          error: 'Administrar el catálogo está habilitado desde el Plan Pro.',
          code: 'PLAN_LIMIT_REACHED',
        });
        return;
      }

      const id = String(req.params.id);
      const { data: deleted, error } = await supabase
        .from('item_catalog')
        .delete()
        .eq('id', id)
        .eq('user_id', userId)
        .select('id');

      if (error) {
        res.status(500).json({ error: error.message || 'No se pudo eliminar el trabajo.' });
        return;
      }

      if (!deleted || deleted.length === 0) {
        res.status(404).json({ error: 'Trabajo recurrente no encontrado.' });
        return;
      }

      res.json({ ok: true });
    }
  );

  app.get('/api/budgets', authenticateRequest, async (req: AuthedRequest, res: Response) => {
    const userId = req.userId!;
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('budgets')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: error.message || 'No se pudieron cargar los presupuestos.' });
      return;
    }

    res.json({
      budgets: (data ?? []).map((row) => mapBudgetRow(row as Record<string, unknown>)),
    });
  });

  app.post('/api/budgets', authenticateRequest, async (req: AuthedRequest, res: Response) => {
    const userId = req.userId!;
    const supabase = req.supabase!;

    const parsed = budgetPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
      return;
    }

    const profile = await ensureProfileForUser(supabase, req.user!);
    const planTier = String(profile.plan_tier || 'free');
    const d = parsed.data;

    if (planTier === 'free') {
      const monthStartIso = `${new Date().toISOString().slice(0, 7)}-01T00:00:00.000Z`;
      const { count, error: countErr } = await supabase
        .from('budgets')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('created_at', monthStartIso);

      if (countErr) {
        res.status(500).json({ error: countErr.message });
        return;
      }

      if ((count ?? 0) >= 5) {
        res.status(403).json({
          error: 'Alcanzaste el límite de 5 presupuestos mensuales del Plan Gratis.',
          code: 'PLAN_LIMIT_REACHED',
        });
        return;
      }
      if (d.materials.length > 5) {
        res.status(403).json({
          error: 'El Plan Gratis permite hasta 5 materiales por presupuesto.',
          code: 'PLAN_LIMIT_REACHED',
        });
        return;
      }
      if (d.status !== 'borrador') {
        res.status(403).json({
          error:
            'El seguimiento de estados (Enviado, Aprobado, Rechazado) está disponible desde el Plan Pro.',
          code: 'PLAN_LIMIT_REACHED',
        });
        return;
      }
    }

    const gross = d.items.reduce((s, it) => s + it.quantity * it.unit_price, 0);
    const discount = Math.min(d.discount_amount, gross);
    const subtotal = Math.max(0, Math.round((gross - discount) * 100) / 100);
    const iva_amount = d.incluir_iva ? Math.round(subtotal * 0.21 * 100) / 100 : 0;
    const total = Math.round((subtotal + iva_amount) * 100) / 100;

    const budgetNumber = await nextBudgetNumberForUser(supabase, userId);
    const fechaVenc =
      (d.fecha_vencimiento && d.fecha_vencimiento.trim()) ||
      new Date(Date.now() + d.validity_days * 86400000).toISOString().slice(0, 10);

    const { data: created, error } = await supabase
      .from('budgets')
      .insert({
        user_id: userId,
        budget_number: budgetNumber,
        status: d.status,
        client_name: d.client_name,
        client_phone: d.client_phone,
        client_zone: d.client_zone,
        client_address: d.client_address,
        title: d.title,
        items: d.items,
        materials: d.materials,
        discount_amount: discount,
        discount_reason: d.discount_reason,
        incluir_iva: d.incluir_iva,
        validity_days: d.validity_days,
        fecha_vencimiento: fechaVenc || null,
        show_validity: d.show_validity,
        exclude_materials_note: d.exclude_materials_note,
        show_payment_terms: d.show_payment_terms,
        payment_terms: d.payment_terms,
        notes: d.notes,
        anticipo_monto: d.anticipo_monto,
        anticipo_cobrado: d.anticipo_cobrado,
        subtotal,
        iva_amount,
        total,
      })
      .select('*')
      .single();

    if (error || !created) {
      res.status(500).json({ error: error?.message || 'No se pudo guardar el presupuesto.' });
      return;
    }

    res.status(201).json({ budget: mapBudgetRow(created as Record<string, unknown>) });
  });

  app.put('/api/budgets/:id', authenticateRequest, async (req: AuthedRequest, res: Response) => {
    const userId = req.userId!;
    const supabase = req.supabase!;
    const id = String(req.params.id);

    const { data: existing } = await supabase
      .from('budgets')
      .select('id')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (!existing) {
      res.status(404).json({ error: 'Presupuesto no encontrado.' });
      return;
    }

    const parsed = budgetPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' });
      return;
    }

    const profile = await ensureProfileForUser(supabase, req.user!);
    const d = parsed.data;
    const planTier = String(profile.plan_tier || 'free');

    if (planTier === 'free' && d.materials.length > 5) {
      res.status(403).json({
        error: 'El Plan Gratis permite hasta 5 materiales por presupuesto.',
        code: 'PLAN_LIMIT_REACHED',
      });
      return;
    }
    if (planTier === 'free' && d.status !== 'borrador') {
      res.status(403).json({
        error:
          'El seguimiento de estados (Enviado, Aprobado, Rechazado) está disponible desde el Plan Pro.',
        code: 'PLAN_LIMIT_REACHED',
      });
      return;
    }

    const gross = d.items.reduce((s, it) => s + it.quantity * it.unit_price, 0);
    const discount = Math.min(d.discount_amount, gross);
    const subtotal = Math.max(0, Math.round((gross - discount) * 100) / 100);
    const iva_amount = d.incluir_iva ? Math.round(subtotal * 0.21 * 100) / 100 : 0;
    const total = Math.round((subtotal + iva_amount) * 100) / 100;

    const { data: updated, error } = await supabase
      .from('budgets')
      .update({
        status: d.status,
        client_name: d.client_name,
        client_phone: d.client_phone,
        client_zone: d.client_zone,
        client_address: d.client_address,
        title: d.title,
        items: d.items,
        materials: d.materials,
        discount_amount: discount,
        discount_reason: d.discount_reason,
        incluir_iva: d.incluir_iva,
        validity_days: d.validity_days,
        fecha_vencimiento: d.fecha_vencimiento?.trim() ? d.fecha_vencimiento.trim() : null,
        show_validity: d.show_validity,
        exclude_materials_note: d.exclude_materials_note,
        show_payment_terms: d.show_payment_terms,
        payment_terms: d.payment_terms,
        notes: d.notes,
        anticipo_monto: d.anticipo_monto,
        anticipo_cobrado: d.anticipo_cobrado,
        subtotal,
        iva_amount,
        total,
      })
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (error || !updated) {
      res.status(500).json({ error: error?.message || 'No se pudo actualizar el presupuesto.' });
      return;
    }

    res.json({ budget: mapBudgetRow(updated as Record<string, unknown>) });
  });

  app.patch(
    '/api/budgets/:id/quick',
    authenticateRequest,
    async (req: AuthedRequest, res: Response) => {
      const userId = req.userId!;
      const supabase = req.supabase!;
      const id = String(req.params.id);

      const { data: existing } = await supabase
        .from('budgets')
        .select('*')
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle();

      if (!existing) {
        res.status(404).json({ error: 'Presupuesto no encontrado.' });
        return;
      }

      const patchSchema = z.object({
        status: z.enum(['borrador', 'enviado', 'aprobado', 'rechazado']).optional(),
        anticipo_monto: z.coerce.number().min(0).optional(),
        anticipo_cobrado: z.boolean().optional(),
        materials: z
          .array(
            z.object({
              id: z.string().min(1),
              descripcion: z.string().trim().min(1),
              cantidad: z.coerce.number().positive(),
              unidad: z.enum([
                'unidad',
                'm²',
                'm³',
                'metros',
                'kg',
                'litros',
                'rollo',
                'caja',
                'bolsa',
                'global',
              ]),
              costo_estimado: z.coerce.number().min(0).optional(),
              aporta_cliente: z.boolean().optional().default(false),
            })
          )
          .optional(),
      });

      const parsed = patchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos inválidos' });
        return;
      }

      const profile = await ensureProfileForUser(supabase, req.user!);
      const planTier = String(profile.plan_tier || 'free');

      if (planTier === 'free' && parsed.data.status && parsed.data.status !== 'borrador') {
        res.status(403).json({
          error:
            'El seguimiento de estados (Enviado, Aprobado, Rechazado) está disponible desde el Plan Pro.',
          code: 'PLAN_LIMIT_REACHED',
        });
        return;
      }

      if (parsed.data.materials && planTier === 'free' && parsed.data.materials.length > 5) {
        res.status(403).json({
          error: 'El Plan Gratis permite hasta 5 materiales por presupuesto.',
          code: 'PLAN_LIMIT_REACHED',
        });
        return;
      }

      const { data: updated, error } = await supabase
        .from('budgets')
        .update({
          status: String(parsed.data.status ?? existing.status ?? 'borrador'),
          anticipo_monto: Number(parsed.data.anticipo_monto ?? existing.anticipo_monto ?? 0),
          anticipo_cobrado:
            parsed.data.anticipo_cobrado !== undefined
              ? parsed.data.anticipo_cobrado
              : Boolean(existing.anticipo_cobrado ?? false),
          materials: parsed.data.materials ?? parseJsonArray(existing.materials),
        })
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .single();

      if (error || !updated) {
        res.status(500).json({ error: error?.message || 'No se pudo actualizar el presupuesto.' });
        return;
      }

      res.json({ budget: mapBudgetRow(updated as Record<string, unknown>) });
    }
  );

  app.post(
    '/api/budgets/:id/duplicate',
    authenticateRequest,
    async (req: AuthedRequest, res: Response) => {
      const userId = req.userId!;
      const supabase = req.supabase!;
      const id = String(req.params.id);

      const profile = await ensureProfileForUser(supabase, req.user!);
      if ((profile.plan_tier || 'free') === 'free') {
        res.status(403).json({
          error: 'Duplicar presupuestos está habilitado desde el Plan Pro.',
          code: 'PLAN_LIMIT_REACHED',
        });
        return;
      }

      const { data: source } = await supabase
        .from('budgets')
        .select('*')
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle();

      if (!source) {
        res.status(404).json({ error: 'Presupuesto no encontrado.' });
        return;
      }

      const budgetNumber = await nextBudgetNumberForUser(supabase, userId);
      const fechaVenc = new Date(Date.now() + Number(source.validity_days || 15) * 86400000)
        .toISOString()
        .slice(0, 10);

      const { data: created, error } = await supabase
        .from('budgets')
        .insert({
          user_id: userId,
          budget_number: budgetNumber,
          status: 'borrador',
          client_name: String(source.client_name ?? ''),
          client_phone: String(source.client_phone ?? ''),
          client_zone: String(source.client_zone ?? ''),
          client_address: String(source.client_address ?? ''),
          title: `${String(source.title ?? '')} (Copia)`,
          items: parseJsonArray(source.items),
          materials: parseJsonArray(source.materials),
          discount_amount: Number(source.discount_amount ?? 0),
          discount_reason: String(source.discount_reason ?? ''),
          incluir_iva: Boolean(source.incluir_iva),
          validity_days: Number(source.validity_days ?? 15),
          fecha_vencimiento: fechaVenc,
          show_validity: Boolean(source.show_validity),
          exclude_materials_note: Boolean(source.exclude_materials_note),
          show_payment_terms: Boolean(source.show_payment_terms),
          payment_terms: String(source.payment_terms ?? ''),
          notes: String(source.notes ?? ''),
          anticipo_monto: 0,
          anticipo_cobrado: false,
          subtotal: Number(source.subtotal ?? 0),
          iva_amount: Number(source.iva_amount ?? 0),
          total: Number(source.total ?? 0),
        })
        .select('*')
        .single();

      if (error || !created) {
        res.status(500).json({ error: error?.message || 'No se pudo duplicar el presupuesto.' });
        return;
      }

      res.status(201).json({ budget: mapBudgetRow(created as Record<string, unknown>) });
    }
  );

  app.delete(
    '/api/budgets/:id',
    authenticateRequest,
    async (req: AuthedRequest, res: Response) => {
      const userId = req.userId!;
      const supabase = req.supabase!;
      const id = String(req.params.id);

      const { data: deleted, error } = await supabase
        .from('budgets')
        .delete()
        .eq('id', id)
        .eq('user_id', userId)
        .select('id');

      if (error) {
        res.status(500).json({ error: error.message || 'No se pudo eliminar el presupuesto.' });
        return;
      }

      if (!deleted || deleted.length === 0) {
        res.status(404).json({ error: 'Presupuesto no encontrado.' });
        return;
      }

      res.json({ ok: true });
    }
  );

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Ruta de API no encontrada.' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OficioPro server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start OficioPro server:', err);
  process.exit(1);
});
