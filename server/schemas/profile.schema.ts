import { z } from 'zod';

export const profileUpdateSchema = z.object({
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

export const subscriptionUpdateSchema = z.object({
  plan_tier: z.enum(['free', 'pro', 'business']),
  usd_to_ars_rate: z.coerce.number().min(1).max(1000000).optional(),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type SubscriptionUpdateInput = z.infer<typeof subscriptionUpdateSchema>;
