import type { SupabaseClient, User } from '@supabase/supabase-js';

export function mapUserSummary(user: User, profile?: Record<string, unknown> | null) {
  const metaName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';
  return {
    id: user.id,
    email: user.email || String(profile?.email ?? ''),
    full_name: String(profile?.full_name ?? metaName),
  };
}

export async function seedStarterCatalogIfEmpty(supabase: SupabaseClient, userId: string) {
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

export async function ensureProfileForUser(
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
