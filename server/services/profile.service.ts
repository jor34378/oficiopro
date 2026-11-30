import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { ProfileUpdateInput, SubscriptionUpdateInput } from '../schemas/profile.schema';
import { ensureProfileForUser } from './auth.service';

export function mapProfileRow(row: Record<string, unknown>) {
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

export async function updateProfile(
  supabase: SupabaseClient,
  user: User,
  data: ProfileUpdateInput
) {
  const current = await ensureProfileForUser(supabase, user);

  if (data.logo_data_url && data.logo_data_url.length > 0 && current.plan_tier === 'free') {
    const err = new Error('El logo personalizado en PDF está disponible desde el Plan Pro.') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 403;
    err.code = 'PLAN_LIMIT_REACHED';
    throw err;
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
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (error || !updated) {
    throw new Error(error?.message || 'No se pudo actualizar el perfil.');
  }

  return mapProfileRow(updated as Record<string, unknown>);
}

export async function updateSubscription(
  supabase: SupabaseClient,
  user: User,
  data: SubscriptionUpdateInput
) {
  if (data.plan_tier !== 'free') {
    const err = new Error('Para activar Plan Pro o Negocio completá la suscripción con Mercado Pago.') as Error & {
      statusCode?: number;
    };
    err.statusCode = 403;
    throw err;
  }

  const current = await ensureProfileForUser(supabase, user);
  const { data: updated, error } = await supabase
    .from('profiles')
    .update({
      plan_tier: 'free',
      plan_status: 'active',
      usd_to_ars_rate: Number(data.usd_to_ars_rate ?? current.usd_to_ars_rate ?? 1200),
    })
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (error || !updated) {
    throw new Error(error?.message || 'No se pudo actualizar el plan.');
  }

  return mapProfileRow(updated as Record<string, unknown>);
}
