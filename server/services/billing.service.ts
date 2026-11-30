import crypto from 'node:crypto';
import type { Request } from 'express';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { ENV, PLAN_USD_PRICE } from '../config/env';
import { createSupabaseAdminClient, createSupabaseAnonClient } from '../db/supabase';
import type { CreateBillingInput } from '../schemas/billing.schema';
import { ensureProfileForUser } from './auth.service';
import { mapProfileRow } from './profile.service';

export function getMpAccessToken(): string | null {
  const token = ENV.MERCADOPAGO_ACCESS_TOKEN;
  return token && token.length > 0 ? token : null;
}

export function resolveAppUrl(req: Request): string {
  const envUrl = ENV.APP_URL;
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

export function formatMpError(payload: unknown, fallback: string): string {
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

export function parseExternalReference(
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

export async function isPreapprovalApproved(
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

export function verifyMercadoPagoSignature(req: Request, resourceId: string): boolean {
  const secret = ENV.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return false;

  const signatureHeader = String(req.headers['x-signature'] || '').trim();
  const xRequestId = String(req.headers['x-request-id'] || '').trim();
  if (!signatureHeader || !xRequestId) return false;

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

  // Validación de frescura temporal (anti-replay attack): ventana máxima de 10 minutos
  const tsNumber = Number(ts);
  if (!Number.isFinite(tsNumber) || tsNumber <= 0) return false;
  const tsMs = tsNumber > 1e11 ? tsNumber : tsNumber * 1000;
  const maxToleranceMs = 10 * 60 * 1000;
  if (Math.abs(Date.now() - tsMs) > maxToleranceMs) {
    return false;
  }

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

export async function createSubscriptionCheckout(
  req: Request,
  user: User,
  supabase: SupabaseClient,
  input: CreateBillingInput
) {
  const mpToken = getMpAccessToken();
  if (!mpToken) {
    const err = new Error(
      'Falta configurar MERCADOPAGO_ACCESS_TOKEN en las variables de entorno del servidor.'
    ) as Error & { statusCode?: number };
    err.statusCode = 500;
    throw err;
  }

  const profileRow = await ensureProfileForUser(supabase, user);

  // Si el usuario envía cotización para sus presupuestos, actualizar la preferencia de perfil
  if (input.usd_to_ars_rate !== undefined && input.usd_to_ars_rate >= 1) {
    await supabase
      .from('profiles')
      .update({ usd_to_ars_rate: input.usd_to_ars_rate })
      .eq('user_id', user.id);
  }

  // Integridad financiera: la suscripción del SaaS se cotiza estrictamente con la tasa oficial del servidor
  const planTier = input.plan_tier;
  const usdPrice = PLAN_USD_PRICE[planTier];
  const platformRate = ENV.PLATFORM_USD_TO_ARS_RATE;
  const amountArs = Math.max(1000, Math.round(usdPrice * platformRate));
  const payerEmail =
    (input.payer_email && input.payer_email.trim()) ||
    user.email ||
    String(profileRow.email || '');

  if (!payerEmail) {
    const err = new Error(
      'Ingresá un email de cuenta Mercado Pago para generar la suscripción.'
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  const appUrl = resolveAppUrl(req);
  const mpBody = {
    reason:
      planTier === 'pro'
        ? 'OficioPro - Plan Pro Mensual'
        : 'OficioPro - Plan Negocio Mensual',
    external_reference: `${user.id}:${planTier}`,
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
    const err = new Error(
      formatMpError(
        mpData,
        `Mercado Pago rechazó la creación de la suscripción (HTTP ${mpRes.status}).`
      )
    ) as Error & { statusCode?: number; mpDetails?: unknown };
    err.statusCode = mpRes.status >= 400 && mpRes.status < 500 ? mpRes.status : 502;
    err.mpDetails = mpData;
    throw err;
  }

  const initPoint = String(mpData.init_point || mpData.sandbox_init_point || '');
  const preapprovalId = String(mpData.id || '');
  if (!initPoint || !/^https:\/\//i.test(initPoint) || !preapprovalId) {
    const err = new Error('Mercado Pago no devolvió una URL de checkout válida.') as Error & {
      statusCode?: number;
    };
    err.statusCode = 502;
    throw err;
  }

  return {
    checkout_url: initPoint,
    preapproval_id: preapprovalId,
    amount_ars: amountArs,
  };
}

export async function verifySubscription(
  user: User,
  supabase: SupabaseClient,
  preapprovalId: string
) {
  const mpToken = getMpAccessToken();
  if (!mpToken) {
    const err = new Error(
      'Falta configurar MERCADOPAGO_ACCESS_TOKEN en las variables de entorno del servidor.'
    ) as Error & { statusCode?: number };
    err.statusCode = 500;
    throw err;
  }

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
    const err = new Error(
      formatMpError(
        mpData,
        `No se pudo verificar la suscripción en Mercado Pago (HTTP ${mpRes.status}).`
      )
    ) as Error & { statusCode?: number };
    err.statusCode = mpRes.status >= 400 && mpRes.status < 500 ? mpRes.status : 502;
    throw err;
  }

  const extRef = parseExternalReference(mpData.external_reference);
  if (!extRef || extRef.userId !== user.id) {
    const err = new Error(
      'La suscripción consultada no pertenece a la cuenta autenticada.'
    ) as Error & { statusCode?: number };
    err.statusCode = 403;
    throw err;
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
      .eq('user_id', user.id);
  } else if (mpStatus === 'paused' || mpStatus === 'cancelled') {
    await supabase
      .from('profiles')
      .update({
        plan_tier: 'free',
        plan_status: 'canceled',
        mp_preapproval_id: preapprovalId,
      })
      .eq('user_id', user.id);
  }

  const updatedProfile = await ensureProfileForUser(supabase, user);

  return {
    activated: approved,
    status: mpStatus,
    plan_tier: approved ? extRef.planTier : String(updatedProfile.plan_tier || 'free'),
    profile: mapProfileRow(updatedProfile),
  };
}

// Registro de IDs aprobados ya procesados para garantizar estricta idempotencia
const processedApprovedEvents = new Set<string>();
const MAX_PROCESSED_HISTORY = 10000;

export function isApprovedEventProcessed(key: string): boolean {
  return processedApprovedEvents.has(key);
}

export function markApprovedEventProcessed(key: string): void {
  if (processedApprovedEvents.size >= MAX_PROCESSED_HISTORY) {
    const oldestKey = processedApprovedEvents.values().next().value;
    if (oldestKey) processedApprovedEvents.delete(oldestKey);
  }
  processedApprovedEvents.add(key);
}

export async function applySubscriptionStatusToProfile(params: {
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
    // Verificación de idempotencia en base de datos: si el usuario ya posee el plan activo, no duplicar escritura
    const { data: currentProfile } = await sbClient
      .from('profiles')
      .select('plan_tier, plan_status, mp_preapproval_id')
      .eq('user_id', params.userId)
      .maybeSingle();

    if (
      currentProfile &&
      currentProfile.plan_status === 'active' &&
      currentProfile.plan_tier === params.planTier &&
      (!params.preapprovalId || currentProfile.mp_preapproval_id === params.preapprovalId)
    ) {
      console.info(
        `[Billing MP] Perfil de usuario ${params.userId} ya posee el plan ${params.planTier} activo. Omitiendo actualización redundante.`
      );
      return;
    }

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
  const eventKey = `preapproval:${preapprovalId}`;
  if (isApprovedEventProcessed(eventKey)) {
    console.info(`[Billing MP] Preapproval ${preapprovalId} ya fue procesado y aprobado previamente. Omitiendo.`);
    return;
  }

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

  if (approved) {
    if (isApprovedEventProcessed(eventKey)) {
      return;
    }
    await applySubscriptionStatusToProfile({
      userId: extRef.userId,
      planTier: extRef.planTier,
      approved: true,
      mpStatus,
      preapprovalId,
    });
    markApprovedEventProcessed(eventKey);
  } else {
    await applySubscriptionStatusToProfile({
      userId: extRef.userId,
      planTier: extRef.planTier,
      approved: false,
      mpStatus,
      preapprovalId,
    });
  }
}

async function processPaymentWebhook(
  mpToken: string,
  paymentId: string,
  isAuthorizedPayment: boolean
) {
  const eventKey = `payment:${paymentId}`;
  if (isApprovedEventProcessed(eventKey)) {
    console.info(`[Billing MP] Payment ${paymentId} ya fue procesado y aprobado previamente. Omitiendo.`);
    return;
  }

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
    markApprovedEventProcessed(eventKey);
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

  if (approved) {
    if (isApprovedEventProcessed(eventKey)) {
      return;
    }
    await applySubscriptionStatusToProfile({
      userId: extRef.userId,
      planTier: extRef.planTier,
      approved: true,
      mpStatus: payStatus,
    });
    markApprovedEventProcessed(eventKey);
  } else {
    await applySubscriptionStatusToProfile({
      userId: extRef.userId,
      planTier: extRef.planTier,
      approved: false,
      mpStatus: payStatus,
    });
  }
}

export async function processWebhookNotification(
  topicOrType: string,
  resourceId: string
) {
  const mpToken = getMpAccessToken();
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
}
