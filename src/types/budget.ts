import { z } from 'zod';

export type PlanTier = 'free' | 'pro' | 'business';
export type PlanStatus = 'active' | 'trialing' | 'past_due' | 'canceled';
export type BudgetStatus = 'borrador' | 'enviado' | 'aprobado' | 'rechazado';
export type MaterialsMode = 'list_only' | 'with_prices';

export const MATERIAL_UNITS = [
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
] as const;

export type MaterialUnit = (typeof MATERIAL_UNITS)[number];

export const WORK_UNITS = [
  'unidad',
  'hora',
  'jornada',
  'm²',
  'metros',
  'boca',
  'punto',
  'visita',
  'global',
] as const;

export type WorkUnit = (typeof WORK_UNITS)[number];

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
}

export interface Profile {
  id: string;
  user_id: string;
  business_name: string;
  full_name: string;
  trade_specialty: string;
  cuit_dni: string;
  phone: string;
  email: string;
  address: string;
  zone: string;
  logo_data_url: string;
  alias_cbu: string;
  currency: string;
  usd_to_ars_rate: number;
  default_validity_days: number;
  show_validity_default: boolean;
  exclude_materials_default: boolean;
  show_payment_terms_default: boolean;
  default_payment_terms: string;
  plan_tier: PlanTier;
  plan_status: PlanStatus;
  mp_preapproval_id?: string;
  created_at: string;
  updated_at: string;
}

export interface CatalogItem {
  id: string;
  user_id: string;
  title: string;
  description: string;
  unit: string;
  suggested_price: number;
  category: string;
  created_at: string;
  updated_at: string;
}

export interface BudgetItem {
  id: string;
  catalog_item_id?: string;
  title: string;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
}

export interface MaterialItem {
  id: string;
  descripcion: string;
  cantidad: number;
  unidad: MaterialUnit;
  unit_price?: number;
  costo_estimado?: number;
  aporta_cliente?: boolean;
}

export interface Budget {
  id: string;
  user_id: string;
  budget_number: string;
  status: BudgetStatus;
  client_name: string;
  client_cuit_dni?: string;
  client_phone: string;
  client_zone: string;
  client_address: string;
  title: string;
  items: BudgetItem[];
  materials: MaterialItem[];
  materials_mode: MaterialsMode;
  discount_amount: number;
  discount_reason: string;
  incluir_iva: boolean;
  validity_days: number;
  fecha_vencimiento: string;
  show_validity: boolean;
  exclude_materials_note: boolean;
  show_payment_terms: boolean;
  payment_terms: string;
  notes: string;
  anticipo_monto: number;
  anticipo_cobrado: boolean;
  subtotal: number;
  iva_amount: number;
  total: number;
  created_at: string;
  updated_at: string;
}

export const budgetItemSchema = z.object({
  id: z.string().min(1),
  catalog_item_id: z.string().optional(),
  title: z.string().trim().min(1, 'Ingresá un título para el trabajo'),
  description: z.string(),
  quantity: z.number({ error: 'Ingresá una cantidad válida' }).positive('La cantidad debe ser mayor a 0'),
  unit: z.string().trim().min(1),
  unit_price: z.number({ error: 'Ingresá un precio válido' }).min(0, 'El precio no puede ser negativo'),
});

export const materialItemSchema = z.object({
  id: z.string().min(1),
  descripcion: z.string().trim().min(1, 'Ingresá la descripción del material'),
  cantidad: z.number({ error: 'Ingresá una cantidad válida' }).positive('La cantidad debe ser mayor a 0'),
  unidad: z.enum(MATERIAL_UNITS),
  unit_price: z.number({ error: 'Ingresá un precio válido' }).min(0, 'El precio no puede ser negativo').optional(),
  costo_estimado: z.number().min(0).optional(),
  aporta_cliente: z.boolean(),
});

export const budgetFormSchema = z.object({
  title: z.string().trim().min(1, 'Ingresá un título general del trabajo'),
  status: z.enum(['borrador', 'enviado', 'aprobado', 'rechazado']),
  client_name: z.string().trim().min(1, 'El nombre del cliente es obligatorio'),
  client_cuit_dni: z.string().max(40),
  client_phone: z.string(),
  client_zone: z.string(),
  client_address: z.string(),
  items: z.array(budgetItemSchema).min(1, 'Agregá al menos un ítem de trabajo'),
  materials: z.array(materialItemSchema),
  materials_mode: z.enum(['list_only', 'with_prices']),
  discount_amount: z.number().min(0),
  discount_reason: z.string(),
  incluir_iva: z.boolean(),
  validity_days: z.number().int().min(1).max(365),
  fecha_vencimiento: z.string(),
  show_validity: z.boolean(),
  exclude_materials_note: z.boolean(),
  show_payment_terms: z.boolean(),
  payment_terms: z.string(),
  notes: z.string(),
  anticipo_monto: z.number().min(0),
  anticipo_cobrado: z.boolean(),
});

export type BudgetFormValues = z.infer<typeof budgetFormSchema>;

export const PLAN_DEFINITIONS: Record<
  PlanTier,
  {
    tier: PlanTier;
    name: string;
    audience: string;
    usdPrice: number;
    monthlyBudgetLimit: number | null;
    materialsPerBudgetLimit: number | null;
    allowLogo: boolean;
    noWatermark: boolean;
    allowCatalog: boolean;
    allowWhatsAppDirect: boolean;
    allowDuplicate: boolean;
    allowStatusTracking: boolean;
    allowNumbersFull: boolean;
    allowNumbersSummary: boolean;
    features: string[];
  }
> = {
  free: {
    tier: 'free',
    name: 'Plan Gratis',
    audience: 'Para empezar a presupuestar',
    usdPrice: 0,
    monthlyBudgetLimit: 5,
    materialsPerBudgetLimit: 5,
    allowLogo: false,
    noWatermark: false,
    allowCatalog: false,
    allowWhatsAppDirect: false,
    allowDuplicate: false,
    allowStatusTracking: false,
    allowNumbersFull: false,
    allowNumbersSummary: false,
    features: [
      'Hasta 5 presupuestos por mes',
      'Lista de materiales básica (hasta 5 ítems por presupuesto)',
      'Carga manual rápida y descarga en PDF',
      'Marca de agua discreta de OficioPro en el PDF',
    ],
  },
  pro: {
    tier: 'pro',
    name: 'Plan Pro',
    audience: 'Para trabajadores independientes activos',
    usdPrice: 7,
    monthlyBudgetLimit: null,
    materialsPerBudgetLimit: null,
    allowLogo: true,
    noWatermark: true,
    allowCatalog: true,
    allowWhatsAppDirect: true,
    allowDuplicate: true,
    allowStatusTracking: true,
    allowNumbersFull: false,
    allowNumbersSummary: true,
    features: [
      'Presupuestos y listas de materiales ilimitados',
      'PDF sin marca de agua y con tu propio logo',
      'Catálogo de trabajos recurrentes + autocompletado rápido',
      'Envío directo por WhatsApp, duplicar y seguimiento de estados',
      'Vista resumida de números mensuales',
    ],
  },
  business: {
    tier: 'business',
    name: 'Plan Negocio',
    audience: 'Para cuadrillas y control de rentabilidad',
    usdPrice: 20,
    monthlyBudgetLimit: null,
    materialsPerBudgetLimit: null,
    allowLogo: true,
    noWatermark: true,
    allowCatalog: true,
    allowWhatsAppDirect: true,
    allowDuplicate: true,
    allowStatusTracking: true,
    allowNumbersFull: true,
    allowNumbersSummary: true,
    features: [
      'Todo lo incluido en el Plan Pro',
      'Métricas mensuales: presupuestado, aprobado, cobrado y pendiente',
      'Control de seña / anticipo por presupuesto',
      'Costo estimado de materiales vs. ganancia neta de mano de obra',
      'Exportación del resumen mensual en CSV',
    ],
  },
};

export const BUDGET_STATUS_META: Record<
  BudgetStatus,
  {
    label: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
  }
> = {
  borrador: {
    label: 'Borrador',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100',
    borderClass: 'border-slate-300',
  },
  enviado: {
    label: 'Enviado',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50',
    borderClass: 'border-sky-300',
  },
  aprobado: {
    label: 'Aprobado',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-300',
  },
  rechazado: {
    label: 'Rechazado',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-300',
  },
};

export function calculateBudgetTotals(params: {
  items: Pick<BudgetItem, 'quantity' | 'unit_price'>[];
  materials?: Pick<MaterialItem, 'cantidad' | 'unit_price' | 'aporta_cliente'>[];
  materials_mode?: MaterialsMode;
  discount_amount?: number;
  incluir_iva?: boolean;
}) {
  const laborGross =
    Math.round(
      (params.items || []).reduce(
        (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
        0
      ) * 100
    ) / 100;
  const discount = Math.min(Math.max(Number(params.discount_amount) || 0, 0), laborGross);
  const laborNet = Math.max(0, Math.round((laborGross - discount) * 100) / 100);
  const materialsSubtotal =
    params.materials_mode === 'with_prices'
      ? Math.round(
          (params.materials || []).reduce((sum, mat) => {
            if (mat.aporta_cliente) return sum;
            return sum + (Number(mat.cantidad) || 0) * (Number(mat.unit_price) || 0);
          }, 0) * 100
        ) / 100
      : 0;
  const subtotal = Math.round((laborNet + materialsSubtotal) * 100) / 100;
  const iva_amount = params.incluir_iva ? Math.round(subtotal * 0.21 * 100) / 100 : 0;
  const total = Math.round((subtotal + iva_amount) * 100) / 100;
  return {
    gross: laborGross,
    labor_subtotal: laborGross,
    discount,
    labor_net: laborNet,
    materials_subtotal: materialsSubtotal,
    subtotal,
    iva_amount,
    total,
  };
}

export function calculateMaterialsCost(
  materials: MaterialItem[],
  materialsMode: MaterialsMode = 'list_only'
) {
  let ownCost = 0;
  let clientCost = 0;
  for (const m of materials) {
    const pricedTotal =
      materialsMode === 'with_prices' && typeof m.unit_price === 'number'
        ? (Number(m.cantidad) || 0) * (Number(m.unit_price) || 0)
        : 0;
    const cost =
      typeof m.costo_estimado === 'number' && m.costo_estimado > 0
        ? Number(m.costo_estimado)
        : pricedTotal;
    if (m.aporta_cliente) {
      clientCost += cost;
    } else {
      ownCost += cost;
    }
  }
  return {
    ownCost: Math.round(ownCost * 100) / 100,
    clientCost: Math.round(clientCost * 100) / 100,
    totalCost: Math.round((ownCost + clientCost) * 100) / 100,
  };
}

export function formatMoney(amount: number, currency = 'ARS'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: currency || 'ARS',
      maximumFractionDigits: safeAmount % 1 === 0 ? 0 : 2,
    }).format(safeAmount);
  } catch {
    return `$${safeAmount.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;
  }
}

export function addDaysToDateIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + Math.max(1, days || 15));
  return d.toISOString().slice(0, 10);
}
