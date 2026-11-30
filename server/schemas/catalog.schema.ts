import { z } from 'zod';

export const catalogItemSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio'),
  description: z.string().trim().optional().default(''),
  unit: z.string().trim().min(1).default('unidad'),
  suggested_price: z.coerce.number().min(0, 'El precio no puede ser negativo'),
  category: z.string().trim().optional().default('General'),
});

export type CatalogItemInput = z.infer<typeof catalogItemSchema>;
