import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { BudgetPayloadInput, BudgetQuickPatchInput } from '../schemas/budget.schema';
import { ensureProfileForUser } from './auth.service';

export function parseJsonArray(val: unknown): unknown[] {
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

export type MaterialsMode = 'list_only' | 'with_prices';

export interface FinancialMaterialInput {
  cantidad: number;
  unit_price?: number;
  aporta_cliente?: boolean;
}

function isMissingColumnError(
  error: { code?: string; message?: string } | null | undefined,
  columnName: string
): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    (msg.includes(columnName.toLowerCase()) &&
      (msg.includes('column') || msg.includes('schema cache')))
  );
}

function normalizeMaterialsForMode<T extends { unit_price?: number }>(
  materials: T[],
  mode: MaterialsMode
): T[] {
  return materials.map((mat) => {
    if (mode === 'with_prices') {
      return {
        ...mat,
        unit_price: Math.max(0, Number(mat.unit_price) || 0),
      };
    }
    const rest = { ...mat };
    delete rest.unit_price;
    return rest;
  });
}

export function calculateBudgetFinancials(params: {
  items: Array<{ quantity: number; unit_price: number }>;
  materials?: FinancialMaterialInput[];
  materials_mode?: MaterialsMode;
  discount_amount?: number;
  discount_percent?: number;
  incluir_iva?: boolean;
  anticipo_monto?: number;
  anticipo_cobrado?: boolean;
}) {
  const laborGross =
    Math.round(
      (params.items || []).reduce(
        (s, it) => s + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0),
        0
      ) * 100
    ) / 100;

  const fixedDiscount = Math.max(0, Number(params.discount_amount) || 0);
  const discountPercent = Math.min(100, Math.max(0, Number(params.discount_percent) || 0));
  const rawDiscount =
    fixedDiscount > 0
      ? fixedDiscount
      : discountPercent > 0
        ? Math.round(laborGross * (discountPercent / 100) * 100) / 100
        : 0;

  const discount = Math.min(rawDiscount, laborGross);
  const laborNet = Math.max(0, Math.round((laborGross - discount) * 100) / 100);

  const materialsMode: MaterialsMode =
    params.materials_mode === 'with_prices' ? 'with_prices' : 'list_only';

  const materialsSubtotal =
    materialsMode === 'with_prices'
      ? Math.round(
          (params.materials || []).reduce((s, m) => {
            if (m.aporta_cliente) return s;
            return s + (Number(m.cantidad) || 0) * (Number(m.unit_price) || 0);
          }, 0) * 100
        ) / 100
      : 0;

  const subtotal = Math.round((laborNet + materialsSubtotal) * 100) / 100;
  const iva_amount = params.incluir_iva ? Math.round(subtotal * 0.21 * 100) / 100 : 0;
  const total = Math.round((subtotal + iva_amount) * 100) / 100;
  const anticipo_monto = Math.max(0, Number(params.anticipo_monto) || 0);
  const anticipoEfectivo =
    params.anticipo_cobrado && anticipo_monto > 0 ? Math.min(anticipo_monto, total) : 0;
  const saldo_pendiente = Math.max(0, Math.round((total - anticipoEfectivo) * 100) / 100);

  return {
    gross: laborGross,
    labor_subtotal: laborGross,
    discount,
    labor_net: laborNet,
    materials_subtotal: materialsSubtotal,
    subtotal,
    iva_amount,
    total,
    anticipo_monto,
    anticipo_cobrado: Boolean(params.anticipo_cobrado),
    anticipo_efectivo: anticipoEfectivo,
    saldo_pendiente,
  };
}

export function mapBudgetRow(row: Record<string, unknown>) {
  const materials = parseJsonArray(row.materials) as Array<Record<string, unknown>>;
  const materialsMode: MaterialsMode =
    row.materials_mode === 'with_prices' || row.materials_mode === 'list_only'
      ? row.materials_mode
      : materials.some((m) => typeof m?.unit_price === 'number')
        ? 'with_prices'
        : 'list_only';

  return {
    id: String(row.id),
    user_id: String(row.user_id),
    budget_number: String(row.budget_number),
    status: String(row.status),
    client_name: String(row.client_name),
    client_cuit_dni: String(row.client_cuit_dni ?? ''),
    client_phone: String(row.client_phone ?? ''),
    client_zone: String(row.client_zone ?? ''),
    client_address: String(row.client_address ?? ''),
    title: String(row.title ?? ''),
    items: parseJsonArray(row.items),
    materials,
    materials_mode: materialsMode,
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

export async function nextBudgetNumberForUser(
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

export async function listBudgets(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from('budgets')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'No se pudieron cargar los presupuestos.');
  }

  return (data ?? []).map((row) => mapBudgetRow(row as Record<string, unknown>));
}

export async function createBudget(
  supabase: SupabaseClient,
  user: User,
  d: BudgetPayloadInput
) {
  const profile = await ensureProfileForUser(supabase, user);
  const planTier = String(profile.plan_tier || 'free');

  if (planTier === 'free') {
    const monthStartIso = `${new Date().toISOString().slice(0, 7)}-01T00:00:00.000Z`;
    const { count, error: countErr } = await supabase
      .from('budgets')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', monthStartIso);

    if (countErr) {
      throw new Error(countErr.message);
    }

    if ((count ?? 0) >= 5) {
      const err = new Error('Alcanzaste el límite de 5 presupuestos mensuales del Plan Gratis.') as Error & {
        statusCode?: number;
        code?: string;
      };
      err.statusCode = 403;
      err.code = 'PLAN_LIMIT_REACHED';
      throw err;
    }
    if (d.materials.length > 5) {
      const err = new Error('El Plan Gratis permite hasta 5 materiales por presupuesto.') as Error & {
        statusCode?: number;
        code?: string;
      };
      err.statusCode = 403;
      err.code = 'PLAN_LIMIT_REACHED';
      throw err;
    }
    if (d.status !== 'borrador') {
      const err = new Error(
        'El seguimiento de estados (Enviado, Aprobado, Rechazado) está disponible desde el Plan Pro.'
      ) as Error & { statusCode?: number; code?: string };
      err.statusCode = 403;
      err.code = 'PLAN_LIMIT_REACHED';
      throw err;
    }
  }

  const materialsMode: MaterialsMode =
    d.materials_mode === 'with_prices' ? 'with_prices' : 'list_only';
  const normalizedMaterials = normalizeMaterialsForMode(d.materials || [], materialsMode);

  const { subtotal, discount, iva_amount, total } = calculateBudgetFinancials({
    items: d.items,
    materials: normalizedMaterials,
    materials_mode: materialsMode,
    discount_amount: d.discount_amount,
    discount_percent: d.discount_percent,
    incluir_iva: d.incluir_iva,
    anticipo_monto: d.anticipo_monto,
    anticipo_cobrado: d.anticipo_cobrado,
  });

  const resolvedDiscountReason =
    d.discount_reason?.trim() ||
    (discount > 0 && Number(d.discount_amount || 0) === 0 && Number(d.discount_percent || 0) > 0
      ? `Descuento ${d.discount_percent}%`
      : '');

  const budgetNumber = await nextBudgetNumberForUser(supabase, user.id);
  const fechaVenc =
    (d.fecha_vencimiento && d.fecha_vencimiento.trim()) ||
    new Date(Date.now() + d.validity_days * 86400000).toISOString().slice(0, 10);

  const basePayload: Record<string, unknown> = {
    user_id: user.id,
    budget_number: budgetNumber,
    status: d.status,
    client_name: d.client_name,
    client_cuit_dni: d.client_cuit_dni || '',
    client_phone: d.client_phone,
    client_zone: d.client_zone,
    client_address: d.client_address,
    title: d.title,
    items: d.items,
    materials: normalizedMaterials,
    materials_mode: materialsMode,
    discount_amount: discount,
    discount_reason: resolvedDiscountReason,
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
  };

  let insertPayload = { ...basePayload };
  let { data: created, error } = await supabase
    .from('budgets')
    .insert(insertPayload)
    .select('*')
    .single();

  for (const optionalCol of ['materials_mode', 'client_cuit_dni'] as const) {
    if (error && isMissingColumnError(error, optionalCol) && optionalCol in insertPayload) {
      const nextPayload = { ...insertPayload };
      delete nextPayload[optionalCol];
      insertPayload = nextPayload;
      const fallback = await supabase
        .from('budgets')
        .insert(insertPayload)
        .select('*')
        .single();
      created = fallback.data;
      error = fallback.error;
    }
  }

  if (error || !created) {
    throw new Error(error?.message || 'No se pudo guardar el presupuesto.');
  }

  return mapBudgetRow(created as Record<string, unknown>);
}

export async function updateBudget(
  supabase: SupabaseClient,
  user: User,
  id: string,
  d: BudgetPayloadInput
) {
  const { data: existing } = await supabase
    .from('budgets')
    .select('id')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!existing) {
    const err = new Error('Presupuesto no encontrado.') as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  const profile = await ensureProfileForUser(supabase, user);
  const planTier = String(profile.plan_tier || 'free');

  if (planTier === 'free' && d.materials.length > 5) {
    const err = new Error('El Plan Gratis permite hasta 5 materiales por presupuesto.') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 403;
    err.code = 'PLAN_LIMIT_REACHED';
    throw err;
  }
  if (planTier === 'free' && d.status !== 'borrador') {
    const err = new Error(
      'El seguimiento de estados (Enviado, Aprobado, Rechazado) está disponible desde el Plan Pro.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 403;
    err.code = 'PLAN_LIMIT_REACHED';
    throw err;
  }

  const materialsMode: MaterialsMode =
    d.materials_mode === 'with_prices' ? 'with_prices' : 'list_only';
  const normalizedMaterials = normalizeMaterialsForMode(d.materials || [], materialsMode);

  const { subtotal, discount, iva_amount, total } = calculateBudgetFinancials({
    items: d.items,
    materials: normalizedMaterials,
    materials_mode: materialsMode,
    discount_amount: d.discount_amount,
    discount_percent: d.discount_percent,
    incluir_iva: d.incluir_iva,
    anticipo_monto: d.anticipo_monto,
    anticipo_cobrado: d.anticipo_cobrado,
  });

  const resolvedDiscountReason =
    d.discount_reason?.trim() ||
    (discount > 0 && Number(d.discount_amount || 0) === 0 && Number(d.discount_percent || 0) > 0
      ? `Descuento ${d.discount_percent}%`
      : '');

  const basePayload: Record<string, unknown> = {
    status: d.status,
    client_name: d.client_name,
    client_cuit_dni: d.client_cuit_dni || '',
    client_phone: d.client_phone,
    client_zone: d.client_zone,
    client_address: d.client_address,
    title: d.title,
    items: d.items,
    materials: normalizedMaterials,
    materials_mode: materialsMode,
    discount_amount: discount,
    discount_reason: resolvedDiscountReason,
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
  };

  let updatePayload = { ...basePayload };
  let { data: updated, error } = await supabase
    .from('budgets')
    .update(updatePayload)
    .eq('id', id)
    .eq('user_id', user.id)
    .select('*')
    .single();

  for (const optionalCol of ['materials_mode', 'client_cuit_dni'] as const) {
    if (error && isMissingColumnError(error, optionalCol) && optionalCol in updatePayload) {
      const nextPayload = { ...updatePayload };
      delete nextPayload[optionalCol];
      updatePayload = nextPayload;
      const fallback = await supabase
        .from('budgets')
        .update(updatePayload)
        .eq('id', id)
        .eq('user_id', user.id)
        .select('*')
        .single();
      updated = fallback.data;
      error = fallback.error;
    }
  }

  if (error || !updated) {
    throw new Error(error?.message || 'No se pudo actualizar el presupuesto.');
  }

  return mapBudgetRow(updated as Record<string, unknown>);
}

export async function quickPatchBudget(
  supabase: SupabaseClient,
  user: User,
  id: string,
  data: BudgetQuickPatchInput
) {
  const { data: existing } = await supabase
    .from('budgets')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!existing) {
    const err = new Error('Presupuesto no encontrado.') as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  const profile = await ensureProfileForUser(supabase, user);
  const planTier = String(profile.plan_tier || 'free');

  if (planTier === 'free' && data.status && data.status !== 'borrador') {
    const err = new Error(
      'El seguimiento de estados (Enviado, Aprobado, Rechazado) está disponible desde el Plan Pro.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 403;
    err.code = 'PLAN_LIMIT_REACHED';
    throw err;
  }

  if (data.materials && planTier === 'free' && data.materials.length > 5) {
    const err = new Error('El Plan Gratis permite hasta 5 materiales por presupuesto.') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 403;
    err.code = 'PLAN_LIMIT_REACHED';
    throw err;
  }

  const existingMapped = mapBudgetRow(existing as Record<string, unknown>);
  const nextMaterialsMode: MaterialsMode =
    data.materials_mode ?? existingMapped.materials_mode;
  const nextMaterials = data.materials
    ? normalizeMaterialsForMode(data.materials, nextMaterialsMode)
    : (existingMapped.materials as Array<{ cantidad: number; unit_price?: number; aporta_cliente?: boolean }>);

  const financials = calculateBudgetFinancials({
    items: existingMapped.items as Array<{ quantity: number; unit_price: number }>,
    materials: nextMaterials,
    materials_mode: nextMaterialsMode,
    discount_amount: existingMapped.discount_amount,
    incluir_iva: existingMapped.incluir_iva,
    anticipo_monto: Number(data.anticipo_monto ?? existing.anticipo_monto ?? 0),
    anticipo_cobrado:
      data.anticipo_cobrado !== undefined
        ? data.anticipo_cobrado
        : Boolean(existing.anticipo_cobrado ?? false),
  });

  const patchPayload = {
    status: String(data.status ?? existing.status ?? 'borrador'),
    anticipo_monto: Number(data.anticipo_monto ?? existing.anticipo_monto ?? 0),
    anticipo_cobrado:
      data.anticipo_cobrado !== undefined
        ? data.anticipo_cobrado
        : Boolean(existing.anticipo_cobrado ?? false),
    materials: nextMaterials,
    subtotal: financials.subtotal,
    iva_amount: financials.iva_amount,
    total: financials.total,
  };

  let { data: updated, error } = await supabase
    .from('budgets')
    .update({ ...patchPayload, materials_mode: nextMaterialsMode })
    .eq('id', id)
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (isMissingColumnError(error, 'materials_mode')) {
    const fallback = await supabase
      .from('budgets')
      .update(patchPayload)
      .eq('id', id)
      .eq('user_id', user.id)
      .select('*')
      .single();
    updated = fallback.data;
    error = fallback.error;
  }

  if (error || !updated) {
    throw new Error(error?.message || 'No se pudo actualizar el presupuesto.');
  }

  return mapBudgetRow(updated as Record<string, unknown>);
}

export async function duplicateBudget(
  supabase: SupabaseClient,
  user: User,
  id: string
) {
  const profile = await ensureProfileForUser(supabase, user);
  if ((profile.plan_tier || 'free') === 'free') {
    const err = new Error('Duplicar presupuestos está habilitado desde el Plan Pro.') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 403;
    err.code = 'PLAN_LIMIT_REACHED';
    throw err;
  }

  const { data: source } = await supabase
    .from('budgets')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!source) {
    const err = new Error('Presupuesto no encontrado.') as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  const budgetNumber = await nextBudgetNumberForUser(supabase, user.id);
  const fechaVenc = new Date(Date.now() + Number(source.validity_days || 15) * 86400000)
    .toISOString()
    .slice(0, 10);

  const sourceMapped = mapBudgetRow(source as Record<string, unknown>);
  const baseDuplicatePayload: Record<string, unknown> = {
    user_id: user.id,
    budget_number: budgetNumber,
    status: 'borrador',
    client_name: String(source.client_name ?? ''),
    client_cuit_dni: String(source.client_cuit_dni ?? ''),
    client_phone: String(source.client_phone ?? ''),
    client_zone: String(source.client_zone ?? ''),
    client_address: String(source.client_address ?? ''),
    title: `${String(source.title ?? '')} (Copia)`,
    items: parseJsonArray(source.items),
    materials: parseJsonArray(source.materials),
    materials_mode: sourceMapped.materials_mode,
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
  };

  let duplicatePayload = { ...baseDuplicatePayload };
  let { data: created, error } = await supabase
    .from('budgets')
    .insert(duplicatePayload)
    .select('*')
    .single();

  for (const optionalCol of ['materials_mode', 'client_cuit_dni'] as const) {
    if (error && isMissingColumnError(error, optionalCol) && optionalCol in duplicatePayload) {
      const nextPayload = { ...duplicatePayload };
      delete nextPayload[optionalCol];
      duplicatePayload = nextPayload;
      const fallback = await supabase
        .from('budgets')
        .insert(duplicatePayload)
        .select('*')
        .single();
      created = fallback.data;
      error = fallback.error;
    }
  }

  if (error || !created) {
    throw new Error(error?.message || 'No se pudo duplicar el presupuesto.');
  }

  return mapBudgetRow(created as Record<string, unknown>);
}

export async function deleteBudget(
  supabase: SupabaseClient,
  userId: string,
  id: string
) {
  const { data: deleted, error } = await supabase
    .from('budgets')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('id');

  if (error) {
    throw new Error(error.message || 'No se pudo eliminar el presupuesto.');
  }

  if (!deleted || deleted.length === 0) {
    const err = new Error('Presupuesto no encontrado.') as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  return true;
}
