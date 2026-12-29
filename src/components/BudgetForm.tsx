import { useMemo } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';
import { ArrowLeft, BookmarkPlus, Package, Plus, Save, Trash2 } from 'lucide-react';
import {
  type Budget,
  type BudgetFormValues,
  type CatalogItem,
  MATERIAL_UNITS,
  PLAN_DEFINITIONS,
  type Profile,
  WORK_UNITS,
  addDaysToDateIso,
  budgetFormSchema,
  calculateBudgetTotals,
  calculateMaterialsCost,
  formatMoney,
} from '../types/budget';

interface BudgetFormProps {
  initialBudget?: Budget | null;
  profile: Profile;
  catalog: CatalogItem[];
  saving: boolean;
  onSave: (values: BudgetFormValues) => Promise<void>;
  onCancel: () => void;
  onQuickAddCatalog?: (item: {
    title: string;
    description: string;
    unit: string;
    suggested_price: number;
  }) => Promise<void>;
  onOpenPlans: () => void;
}

export function BudgetForm({
  initialBudget,
  profile,
  catalog,
  saving,
  onSave,
  onCancel,
  onQuickAddCatalog,
  onOpenPlans,
}: BudgetFormProps) {
  const planDef = PLAN_DEFINITIONS[profile.plan_tier];
  const materialLimit = planDef.materialsPerBudgetLimit;

  const defaultValues: BudgetFormValues = useMemo(() => {
    if (initialBudget) {
      return {
        title: initialBudget.title,
        status: initialBudget.status,
        client_name: initialBudget.client_name,
        client_cuit_dni: initialBudget.client_cuit_dni || '',
        client_phone: initialBudget.client_phone,
        client_zone: initialBudget.client_zone,
        client_address: initialBudget.client_address,
        items:
          initialBudget.items.length > 0
            ? initialBudget.items.map((it) => ({
                ...it,
                description: it.description || '',
              }))
            : [
                {
                  id: crypto.randomUUID(),
                  title: '',
                  description: '',
                  quantity: 1,
                  unit: 'unidad',
                  unit_price: 0,
                },
              ],
        materials: (initialBudget.materials || []).map((m) => ({
          ...m,
          unit_price: typeof m.unit_price === 'number' ? m.unit_price : undefined,
          aporta_cliente: Boolean(m.aporta_cliente),
        })),
        materials_mode: initialBudget.materials_mode || 'list_only',
        discount_amount: initialBudget.discount_amount || 0,
        discount_reason: initialBudget.discount_reason || '',
        incluir_iva: initialBudget.incluir_iva,
        validity_days: initialBudget.validity_days || profile.default_validity_days || 15,
        fecha_vencimiento:
          initialBudget.fecha_vencimiento ||
          addDaysToDateIso(profile.default_validity_days || 15),
        show_validity: initialBudget.show_validity,
        exclude_materials_note: initialBudget.exclude_materials_note,
        show_payment_terms: initialBudget.show_payment_terms,
        payment_terms: initialBudget.payment_terms || profile.default_payment_terms || '',
        notes: initialBudget.notes || '',
        anticipo_monto: initialBudget.anticipo_monto || 0,
        anticipo_cobrado: initialBudget.anticipo_cobrado || false,
      };
    }

    const vDays = profile.default_validity_days || 15;
    return {
      title: '',
      status: 'borrador',
      client_name: '',
      client_cuit_dni: '',
      client_phone: '',
      client_zone: '',
      client_address: '',
      items: [
        {
          id: crypto.randomUUID(),
          title: '',
          description: '',
          quantity: 1,
          unit: 'unidad',
          unit_price: 0,
        },
      ],
      materials: [],
      materials_mode: 'list_only',
      discount_amount: 0,
      discount_reason: '',
      incluir_iva: false,
      validity_days: vDays,
      fecha_vencimiento: addDaysToDateIso(vDays),
      show_validity: profile.show_validity_default ?? true,
      exclude_materials_note: profile.exclude_materials_default ?? false,
      show_payment_terms: profile.show_payment_terms_default ?? true,
      payment_terms:
        profile.default_payment_terms ||
        '50% de seña al aprobar el presupuesto y 50% al finalizar el trabajo.',
      notes: '',
      anticipo_monto: 0,
      anticipo_cobrado: false,
    };
  }, [initialBudget, profile]);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetFormSchema),
    defaultValues,
  });

  const {
    fields: itemFields,
    append: appendItem,
    remove: removeItem,
  } = useFieldArray({
    control,
    name: 'items',
  });

  const {
    fields: materialFields,
    append: appendMaterial,
    remove: removeMaterial,
  } = useFieldArray({
    control,
    name: 'materials',
  });

  const watchedItems = watch('items');
  const watchedMaterials = watch('materials');
  const watchedMaterialsMode = watch('materials_mode');
  const watchedDiscount = watch('discount_amount');
  const watchedIva = watch('incluir_iva');

  const totals = calculateBudgetTotals({
    items: watchedItems || [],
    materials: watchedMaterials || [],
    materials_mode: watchedMaterialsMode,
    discount_amount: watchedDiscount,
    incluir_iva: watchedIva,
  });

  const matCosts = calculateMaterialsCost(watchedMaterials || [], watchedMaterialsMode);
  const estimatedMargin = totals.subtotal - matCosts.ownCost;
  const canAddMoreMaterials =
    materialLimit === null || (watchedMaterials?.length || 0) < materialLimit;

  function handleSelectCatalogItem(index: number, catalogId: string) {
    if (!catalogId) return;
    const found = catalog.find((c) => c.id === catalogId);
    if (!found) return;
    setValue(`items.${index}.catalog_item_id`, found.id, { shouldDirty: true });
    setValue(`items.${index}.title`, found.title, { shouldValidate: true, shouldDirty: true });
    setValue(`items.${index}.description`, found.description || '', { shouldDirty: true });
    setValue(`items.${index}.unit`, found.unit || 'unidad', { shouldDirty: true });
    setValue(`items.${index}.unit_price`, found.suggested_price || 0, {
      shouldValidate: true,
      shouldDirty: true,
    });
  }

  function handleValidityDaysChange(days: number) {
    const safeDays = Math.min(365, Math.max(1, Number(days) || 15));
    setValue('validity_days', safeDays, { shouldDirty: true });
    setValue('fecha_vencimiento', addDaysToDateIso(safeDays), { shouldDirty: true });
  }

  return (
    <form onSubmit={handleSubmit(onSave)} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver</span>
          </button>
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              {initialBudget
                ? `Editar presupuesto ${initialBudget.budget_number}`
                : 'Nuevo presupuesto rápido'}
            </h1>
            <p className="text-xs text-slate-500">
              Cargá trabajos a mano o elegí desde tu catálogo recurrente.
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Guardando...' : 'Guardar presupuesto'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
            <h2 className="font-display text-base font-bold text-slate-900">
              1. Datos del cliente y referencia
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Título general del presupuesto *
                </label>
                <input
                  type="text"
                  {...register('title')}
                  placeholder="Ej: Instalación de tablero seccional y 6 tomas en cocina"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
                {errors.title && (
                  <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Nombre del cliente *
                </label>
                <input
                  type="text"
                  {...register('client_name')}
                  placeholder="Ej: Martín Gómez"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
                {errors.client_name && (
                  <p className="mt-1 text-xs text-rose-600">{errors.client_name.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  DNI / CUIT del cliente (opcional)
                </label>
                <input
                  type="text"
                  {...register('client_cuit_dni')}
                  placeholder="Ej: 20-30123456-7 o 30.123.456"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="tel"
                  {...register('client_phone')}
                  placeholder="Ej: +54 9 11 5555-1234"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Zona / Localidad
                </label>
                <input
                  type="text"
                  {...register('client_zone')}
                  placeholder="Ej: Palermo / San Isidro"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Dirección (opcional)
                </label>
                <input
                  type="text"
                  {...register('client_address')}
                  placeholder="Calle, altura, piso/depto"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  2. Ítems de mano de obra / servicio
                </h2>
                <p className="text-xs text-slate-500">
                  Escribí a mano o autocompletá cualquier fila desde "Trabajos recurrentes".
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  appendItem({
                    id: crypto.randomUUID(),
                    title: '',
                    description: '',
                    quantity: 1,
                    unit: 'unidad',
                    unit_price: 0,
                  })
                }
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Plus className="h-4 w-4" />
                <span>Agregar trabajo</span>
              </button>
            </div>

            {errors.items?.message && (
              <p className="mt-2 text-xs text-rose-600">{errors.items.message}</p>
            )}

            <div className="mt-4 divide-y divide-slate-200">
              {itemFields.map((field, index) => {
                const currentItem = watchedItems?.[index];
                const lineSubtotal =
                  (Number(currentItem?.quantity) || 0) * (Number(currentItem?.unit_price) || 0);

                return (
                  <div key={field.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-500">
                        Ítem #{index + 1}
                      </span>

                      <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                        {planDef.allowCatalog && catalog.length > 0 && (
                          <select
                            aria-label={`Autocompletar ítem ${index + 1} desde trabajos recurrentes`}
                            defaultValue=""
                            onChange={(e) => {
                              handleSelectCatalogItem(index, e.target.value);
                              e.target.value = '';
                            }}
                            className="min-h-[36px] w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 outline-none focus:border-emerald-600 sm:w-auto sm:max-w-[250px]"
                          >
                            <option value="">Elegir trabajo recurrente...</option>
                            {catalog.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.title} ({formatMoney(cat.suggested_price, profile.currency)})
                              </option>
                            ))}
                          </select>
                        )}

                        {planDef.allowCatalog && onQuickAddCatalog && currentItem?.title && (
                          <button
                            type="button"
                            onClick={() =>
                              onQuickAddCatalog({
                                title: currentItem.title,
                                description: currentItem.description || '',
                                unit: currentItem.unit || 'unidad',
                                suggested_price: Number(currentItem.unit_price) || 0,
                              })
                            }
                            title="Guardar este trabajo en mi catálogo recurrente"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          >
                            <BookmarkPlus className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Guardar en catálogo</span>
                          </button>
                        )}

                        {itemFields.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeItem(index)}
                            aria-label={`Eliminar ítem ${index + 1}`}
                            className="inline-flex min-h-[36px] items-center rounded-md p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-6">
                        <input
                          type="text"
                          {...register(`items.${index}.title`)}
                          placeholder="Nombre del trabajo (ej: Cambio de termomagnética)"
                          className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
                        />
                        {errors.items?.[index]?.title && (
                          <p className="mt-1 text-xs text-rose-600">
                            {errors.items[index]?.title?.message}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 sm:col-span-6">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-500 sm:hidden">
                            Cantidad
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                            placeholder="Cant."
                            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-500 sm:hidden">
                            Unidad
                          </label>
                          <select
                            {...register(`items.${index}.unit`)}
                            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
                          >
                            {WORK_UNITS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-500 sm:hidden">
                            P. Unitario
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            {...register(`items.${index}.unit_price`, { valueAsNumber: true })}
                            placeholder="Precio"
                            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-9">
                        <input
                          type="text"
                          {...register(`items.${index}.description`)}
                          placeholder="Detalle opcional: alcance, terminaciones, pruebas incluidas..."
                          className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700 outline-none focus:border-emerald-600 focus:bg-white"
                        />
                      </div>

                      <div className="flex items-center justify-end sm:col-span-3">
                        <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                          {formatMoney(lineSubtotal, profile.currency)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  3. Lista de materiales de la obra
                </h2>
                <p className="text-xs text-slate-500">
                  Mantené los materiales separados de la mano de obra y elegí si se cotizan con
                  precio o solo como lista de referencia.
                </p>
              </div>
              {canAddMoreMaterials ? (
                <button
                  type="button"
                  onClick={() =>
                    appendMaterial({
                      id: crypto.randomUUID(),
                      descripcion: '',
                      cantidad: 1,
                      unidad: 'unidad',
                      unit_price: undefined,
                      costo_estimado: undefined,
                      aporta_cliente: false,
                    })
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Plus className="h-4 w-4" />
                  <span>Agregar material</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <span>Límite {materialLimit} ítems (Gratis) · Ampliar a Pro</span>
                </button>
              )}
            </div>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div
                role="radiogroup"
                aria-label="Modalidad de lista de materiales"
                className="grid grid-cols-1 gap-2 sm:grid-cols-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={watchedMaterialsMode === 'list_only'}
                  onClick={() =>
                    setValue('materials_mode', 'list_only', {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  className={`rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                    watchedMaterialsMode === 'list_only'
                      ? 'border-emerald-600 bg-white shadow-sm'
                      : 'border-transparent bg-transparent hover:bg-white/60'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    Solo lista de materiales
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">
                    Sin precios · Referencia para que compre el cliente (no suma al total)
                  </div>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={watchedMaterialsMode === 'with_prices'}
                  onClick={() =>
                    setValue('materials_mode', 'with_prices', {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  className={`rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                    watchedMaterialsMode === 'with_prices'
                      ? 'border-emerald-600 bg-white shadow-sm'
                      : 'border-transparent bg-transparent hover:bg-white/60'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    Lista de materiales con precios
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">
                    Cantidad × precio unitario · Suma al subtotal de materiales y al total
                  </div>
                </button>
              </div>
            </div>

            {materialFields.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
                <Package className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                <p className="text-sm text-slate-600">
                  Todavía no agregaste materiales para este trabajo.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    appendMaterial({
                      id: crypto.randomUUID(),
                      descripcion: '',
                      cantidad: 1,
                      unidad: 'unidad',
                      unit_price: undefined,
                      costo_estimado: undefined,
                      aporta_cliente: false,
                    })
                  }
                  className="mt-2 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  + Agregar primer material
                </button>
              </div>
            ) : (
              <>
                <div className="mt-4 divide-y divide-slate-200">
                  {materialFields.map((field, index) => {
                    const currentMat = watchedMaterials?.[index];
                    const matLineSubtotal = currentMat?.aporta_cliente
                      ? 0
                      : (Number(currentMat?.cantidad) || 0) * (Number(currentMat?.unit_price) || 0);

                    return (
                      <div key={field.id} className="space-y-2.5 py-3.5 first:pt-0 last:pb-0">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                          <div
                            className={
                              watchedMaterialsMode === 'with_prices'
                                ? 'sm:col-span-4'
                                : 'sm:col-span-6'
                            }
                          >
                            <label className="mb-1 block text-[11px] font-medium text-slate-500 sm:hidden">
                              Material
                            </label>
                            <input
                              type="text"
                              {...register(`materials.${index}.descripcion`)}
                              placeholder="Material (ej: Cable unipolar 2.5mm, Cemento)"
                              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
                            />
                            {errors.materials?.[index]?.descripcion && (
                              <p className="mt-1 text-xs text-rose-600">
                                {errors.materials[index]?.descripcion?.message}
                              </p>
                            )}
                          </div>

                          <div
                            className={`grid grid-cols-2 gap-2 ${
                              watchedMaterialsMode === 'with_prices'
                                ? 'sm:col-span-4'
                                : 'sm:col-span-5'
                            }`}
                          >
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-slate-500 sm:hidden">
                                Cantidad
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                {...register(`materials.${index}.cantidad`, {
                                  valueAsNumber: true,
                                })}
                                placeholder="Cant."
                                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-slate-500 sm:hidden">
                                Unidad
                              </label>
                              <select
                                {...register(`materials.${index}.unidad`)}
                                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
                              >
                                {MATERIAL_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {watchedMaterialsMode === 'with_prices' ? (
                            <div className="flex items-center gap-2 sm:col-span-4">
                              <div className="min-w-0 flex-1">
                                <label className="mb-1 block text-[11px] font-medium text-slate-500 sm:hidden">
                                  P. Unitario ($)
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  disabled={Boolean(currentMat?.aporta_cliente)}
                                  {...register(`materials.${index}.unit_price`, {
                                    setValueAs: (v) =>
                                      v === '' || Number.isNaN(Number(v)) ? undefined : Number(v),
                                  })}
                                  placeholder="P. Unit. ($)"
                                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600 disabled:bg-slate-100 disabled:text-slate-400"
                                />
                              </div>
                              <div className="min-w-[82px] text-right font-mono text-xs font-semibold tabular-nums text-slate-800">
                                {formatMoney(matLineSubtotal, profile.currency)}
                              </div>
                              <button
                                type="button"
                                onClick={() => removeMaterial(index)}
                                aria-label={`Quitar material ${index + 1}`}
                                className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end sm:col-span-1">
                              <button
                                type="button"
                                onClick={() => removeMaterial(index)}
                                aria-label={`Quitar material ${index + 1}`}
                                className="inline-flex min-h-[44px] items-center rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>

                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                          <input
                            type="checkbox"
                            {...register(`materials.${index}.aporta_cliente`)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                          />
                          <span>
                            {watchedMaterialsMode === 'with_prices'
                              ? 'Aporta el cliente (no suma al subtotal de materiales)'
                              : 'Aporta el cliente'}
                          </span>
                        </label>
                      </div>
                    );
                  })}
                </div>

                {watchedMaterialsMode === 'with_prices' && (
                  <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
                    <span className="font-medium text-slate-700">Subtotal Materiales</span>
                    <span className="font-mono font-bold tabular-nums text-slate-900">
                      {formatMoney(totals.materials_subtotal, profile.currency)}
                    </span>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        <div className="space-y-6 xl:col-span-4">
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
            <h2 className="font-display text-base font-bold text-slate-900">
              Resumen y ajustes económicos
            </h2>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Descuento s/ Mano de Obra ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    {...register('discount_amount', {
                      setValueAs: (v) => (v === '' || Number.isNaN(Number(v)) ? 0 : Number(v)),
                    })}
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Estado
                  </label>
                  <select
                    {...register('status')}
                    disabled={!planDef.allowStatusTracking}
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="borrador">Borrador</option>
                    {planDef.allowStatusTracking && (
                      <>
                        <option value="enviado">Enviado</option>
                        <option value="aprobado">Aprobado</option>
                        <option value="rechazado">Rechazado</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {(Number(watchedDiscount) || 0) > totals.labor_subtotal && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                  La bonificación solo aplica sobre la mano de obra y queda topada en{' '}
                  {formatMoney(totals.labor_subtotal, profile.currency)} (mano de obra neta: $0).
                </p>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Motivo del descuento (opcional)
                </label>
                <input
                  type="text"
                  {...register('discount_reason')}
                  placeholder="Ej: Pago en efectivo / Cliente frecuente"
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 outline-none focus:border-emerald-600"
                />
              </div>

              <label className="flex min-h-[40px] cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <span className="font-medium text-slate-700">Agregar IVA (21%)</span>
                <input
                  type="checkbox"
                  {...register('incluir_iva')}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
              </label>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal Mano de Obra</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(totals.labor_subtotal, profile.currency)}
                  </span>
                </div>
                {totals.discount > 0 && (
                  <>
                    <div className="flex justify-between text-rose-700">
                      <span>Descuento s/ Mano de Obra</span>
                      <span className="font-mono tabular-nums">
                        -{formatMoney(totals.discount, profile.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>Mano de Obra neta</span>
                      <span className="font-mono tabular-nums">
                        {formatMoney(totals.labor_net, profile.currency)}
                      </span>
                    </div>
                  </>
                )}
                {watchedMaterialsMode === 'with_prices' && (
                  <div className="flex justify-between text-slate-700">
                    <span>Subtotal Materiales</span>
                    <span className="font-mono tabular-nums">
                      {formatMoney(totals.materials_subtotal, profile.currency)}
                    </span>
                  </div>
                )}
                {watchedIva && (
                  <div className="flex justify-between text-slate-600">
                    <span>IVA 21%</span>
                    <span className="font-mono tabular-nums">
                      {formatMoney(totals.iva_amount, profile.currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-slate-900">
                  <span>Total al cliente</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(totals.total, profile.currency)}
                  </span>
                </div>

                {watchedMaterialsMode === 'list_only' && (watchedMaterials?.length || 0) > 0 && (
                  <p className="border-t border-slate-200 pt-2 text-[11px] text-slate-500">
                    Materiales en modalidad &ldquo;Solo lista&rdquo;: no suman al total del
                    presupuesto.
                  </p>
                )}

                {watchedMaterialsMode === 'list_only' && matCosts.ownCost > 0 && (
                  <div className="mt-1 space-y-1 border-t border-slate-200 pt-2 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>Costo est. materiales propios</span>
                      <span className="font-mono tabular-nums">
                        {formatMoney(matCosts.ownCost, profile.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between font-semibold text-emerald-800">
                      <span>Margen estimado mano de obra</span>
                      <span className="font-mono tabular-nums">
                        {formatMoney(estimatedMargin, profile.currency)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
            <h2 className="font-display text-base font-bold text-slate-900">
              Validez, condiciones y seña
            </h2>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Validez (días)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={watch('validity_days')}
                    onChange={(e) => handleValidityDaysChange(Number(e.target.value))}
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Vence el
                  </label>
                  <input
                    type="date"
                    {...register('fecha_vencimiento')}
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
                  <span>Mostrar validez en el PDF</span>
                  <input
                    type="checkbox"
                    {...register('show_validity')}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
                  <span>Aclarar &ldquo;No incluye materiales&rdquo;</span>
                  <input
                    type="checkbox"
                    {...register('exclude_materials_note')}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
                  <span>Mostrar condiciones de pago y Alias/CBU</span>
                  <input
                    type="checkbox"
                    {...register('show_payment_terms')}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                </label>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Condiciones de pago
                </label>
                <textarea
                  rows={2}
                  {...register('payment_terms')}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Notas / Garantía
                </label>
                <textarea
                  rows={2}
                  {...register('notes')}
                  placeholder="Ej: Garantía de 6 meses sobre mano de obra."
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-emerald-600"
                />
              </div>

              <div className="border-t border-slate-200 pt-3">
                <div className="grid grid-cols-1 gap-2">
                  <label className="block text-xs font-medium text-slate-600">
                    Seña / Anticipo acordado ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    {...register('anticipo_monto', {
                      setValueAs: (v) => (v === '' || Number.isNaN(Number(v)) ? 0 : Number(v)),
                    })}
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
                  />
                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      {...register('anticipo_cobrado')}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Anticipo ya cobrado</span>
                  </label>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="flex min-w-0 flex-col-reverse gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-center text-sm text-slate-600 sm:text-left">
          Total del presupuesto:{' '}
          <strong className="font-mono text-base font-bold tabular-nums text-slate-900">
            {formatMoney(totals.total, profile.currency)}
          </strong>
        </div>

        <div className="flex min-w-0 flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[44px] w-full min-w-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] w-full min-w-0 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 sm:w-auto"
          >
            <Save className="h-4 w-4 shrink-0" />
            <span className="truncate">{saving ? 'Guardando...' : 'Guardar presupuesto'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
