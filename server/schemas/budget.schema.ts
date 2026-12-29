import { z } from 'zod';

export const budgetPayloadSchema = z.object({
  title: z.string().trim().min(1, 'Ingresá un título para el presupuesto'),
  status: z.enum(['borrador', 'enviado', 'aprobado', 'rechazado']).default('borrador'),
  client_name: z.string().trim().min(1, 'El nombre del cliente es obligatorio'),
  client_cuit_dni: z.string().trim().max(40).optional().default(''),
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
        unit_price: z.coerce.number().min(0).optional(),
        aporta_cliente: z.boolean().optional().default(false),
      })
    )
    .default([]),
  materials_mode: z.enum(['list_only', 'with_prices']).default('list_only'),
  discount_amount: z.coerce.number().min(0).default(0),
  discount_percent: z.coerce.number().min(0).max(100).optional().default(0),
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

export const budgetQuickPatchSchema = z.object({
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
        unit_price: z.coerce.number().min(0).optional(),
        aporta_cliente: z.boolean().optional().default(false),
      })
    )
    .optional(),
  materials_mode: z.enum(['list_only', 'with_prices']).optional(),
});

export type BudgetPayloadInput = z.infer<typeof budgetPayloadSchema>;
export type BudgetQuickPatchInput = z.infer<typeof budgetQuickPatchSchema>;
