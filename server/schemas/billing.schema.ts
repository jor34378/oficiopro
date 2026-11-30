import { z } from 'zod';

export const createBillingSchema = z.object({
  plan_tier: z.enum(['pro', 'business']),
  payer_email: z
    .string()
    .trim()
    .email('Ingresá un email válido para Mercado Pago')
    .optional()
    .or(z.literal('')),
  usd_to_ars_rate: z.coerce.number().min(1).max(1000000).optional(),
});

export type CreateBillingInput = z.infer<typeof createBillingSchema>;
