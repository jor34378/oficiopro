import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { CatalogItemInput } from '../schemas/catalog.schema';
import { ensureProfileForUser } from './auth.service';

export async function listCatalogItems(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from('item_catalog')
    .select('*')
    .eq('user_id', userId)
    .order('category', { ascending: true })
    .order('title', { ascending: true });

  if (error) {
    throw new Error(error.message || 'No se pudo cargar el catálogo.');
  }

  return data ?? [];
}

export async function createCatalogItem(
  supabase: SupabaseClient,
  user: User,
  input: CatalogItemInput
) {
  const profile = await ensureProfileForUser(supabase, user);
  if ((profile.plan_tier || 'free') === 'free') {
    const err = new Error('El catálogo de trabajos recurrentes está habilitado desde el Plan Pro.') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 403;
    err.code = 'PLAN_LIMIT_REACHED';
    throw err;
  }

  const { data: created, error } = await supabase
    .from('item_catalog')
    .insert({
      user_id: user.id,
      title: input.title,
      description: input.description,
      unit: input.unit,
      suggested_price: input.suggested_price,
      category: input.category,
    })
    .select('*')
    .single();

  if (error || !created) {
    throw new Error(error?.message || 'No se pudo guardar en el catálogo.');
  }

  return created;
}

export async function updateCatalogItem(
  supabase: SupabaseClient,
  user: User,
  id: string,
  input: CatalogItemInput
) {
  const profile = await ensureProfileForUser(supabase, user);
  if ((profile.plan_tier || 'free') === 'free') {
    const err = new Error('Editar trabajos recurrentes está habilitado desde el Plan Pro.') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 403;
    err.code = 'PLAN_LIMIT_REACHED';
    throw err;
  }

  const { data: existing } = await supabase
    .from('item_catalog')
    .select('id')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!existing) {
    const err = new Error('Trabajo recurrente no encontrado.') as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  const { data: updated, error } = await supabase
    .from('item_catalog')
    .update({
      title: input.title,
      description: input.description,
      unit: input.unit,
      suggested_price: input.suggested_price,
      category: input.category,
    })
    .eq('id', id)
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (error || !updated) {
    throw new Error(error?.message || 'No se pudo actualizar el trabajo.');
  }

  return updated;
}

export async function deleteCatalogItem(
  supabase: SupabaseClient,
  user: User,
  id: string
) {
  const profile = await ensureProfileForUser(supabase, user);
  if ((profile.plan_tier || 'free') === 'free') {
    const err = new Error('Administrar el catálogo está habilitado desde el Plan Pro.') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 403;
    err.code = 'PLAN_LIMIT_REACHED';
    throw err;
  }

  const { data: deleted, error } = await supabase
    .from('item_catalog')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id');

  if (error) {
    throw new Error(error.message || 'No se pudo eliminar el trabajo.');
  }

  if (!deleted || deleted.length === 0) {
    const err = new Error('Trabajo recurrente no encontrado.') as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  return true;
}
