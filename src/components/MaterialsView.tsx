import { useEffect, useState } from 'react';
import { Download, Package, Plus, Save, Trash2 } from 'lucide-react';
import { downloadMaterialsPdf } from '../pdf/MaterialsPdf';
import {
  type Budget,
  MATERIAL_UNITS,
  type MaterialItem,
  type MaterialUnit,
  PLAN_DEFINITIONS,
  type Profile,
  calculateMaterialsCost,
  formatMoney,
} from '../types/budget';

interface MaterialsViewProps {
  budgets: Budget[];
  profile: Profile;
  onSaveBudgetMaterials: (budgetId: string, materials: MaterialItem[]) => Promise<void>;
  onNotify: (variant: 'success' | 'error' | 'info', text: string) => void;
  onOpenPlans: () => void;
}

export function MaterialsView({
  budgets,
  profile,
  onSaveBudgetMaterials,
  onNotify,
  onOpenPlans,
}: MaterialsViewProps) {
  const [mode, setMode] = useState<'budget' | 'express'>(
    budgets.length > 0 ? 'budget' : 'express'
  );
  const [selectedBudgetId, setSelectedBudgetId] = useState<string>(budgets[0]?.id || '');
  const [expressTitle, setExpressTitle] = useState('Lista rápida de corralón');
  const [items, setItems] = useState<MaterialItem[]>(
    budgets[0]?.materials || [
      {
        id: crypto.randomUUID(),
        descripcion: '',
        cantidad: 1,
        unidad: 'unidad',
        costo_estimado: undefined,
        aporta_cliente: false,
      },
    ]
  );
  const [includeCostsInPdf, setIncludeCostsInPdf] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const planDef = PLAN_DEFINITIONS[profile.plan_tier];
  const limit = planDef.materialsPerBudgetLimit;

  useEffect(() => {
    if (mode === 'budget') {
      const target = budgets.find((b) => b.id === selectedBudgetId) || budgets[0];
      if (target) {
        if (target.id !== selectedBudgetId) setSelectedBudgetId(target.id);
        setItems(target.materials.map((m) => ({ ...m })));
      }
    }
  }, [mode, selectedBudgetId, budgets]);

  const activeBudget = budgets.find((b) => b.id === selectedBudgetId);
  const activeMaterialsMode =
    mode === 'budget' && activeBudget ? activeBudget.materials_mode : 'list_only';
  const canAddMore = limit === null || items.length < limit;
  const costs = calculateMaterialsCost(items, activeMaterialsMode);

  function addRow() {
    if (!canAddMore) {
      onOpenPlans();
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        descripcion: '',
        cantidad: 1,
        unidad: 'unidad',
        costo_estimado: undefined,
        aporta_cliente: false,
      },
    ]);
  }

  function updateRow(id: string, patch: Partial<MaterialItem>) {
    setItems((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function removeRow(id: string) {
    setItems((prev) => prev.filter((row) => row.id !== id));
  }

  async function handleSaveToBudget() {
    if (!activeBudget) return;
    const valid = items.filter((m) => m.descripcion.trim().length > 0 && Number(m.cantidad) > 0);
    setSaving(true);
    try {
      await onSaveBudgetMaterials(activeBudget.id, valid);
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadPdf() {
    const valid = items.filter((m) => m.descripcion.trim().length > 0 && Number(m.cantidad) > 0);
    if (valid.length === 0) {
      onNotify('info', 'Agregá al menos un material con descripción y cantidad.');
      return;
    }
    setDownloading(true);
    try {
      await downloadMaterialsPdf({
        title: mode === 'budget' && activeBudget ? activeBudget.title : expressTitle,
        clientName: mode === 'budget' ? activeBudget?.client_name : undefined,
        budgetNumber: mode === 'budget' ? activeBudget?.budget_number : undefined,
        materials: valid,
        profile,
        includeCosts: includeCostsInPdf,
      });
      onNotify('success', 'PDF de lista de materiales descargado.');
    } catch {
      onNotify('error', 'No se pudo generar el PDF de materiales.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Lista de materiales
          </h1>
          <p className="text-sm text-slate-600">
            Armá pedidos con decimales y unidades de obra para llevar al corralón o enviar aparte.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloading}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          <span>{downloading ? 'Generando PDF...' : 'Descargar PDF Materiales'}</span>
        </button>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid w-full grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            disabled={budgets.length === 0}
            onClick={() => setMode('budget')}
            className={`min-h-[38px] rounded-md px-3 text-xs font-semibold transition-colors ${
              mode === 'budget'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 disabled:opacity-40'
            }`}
          >
            De un presupuesto
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('express');
              if (items.length === 0) {
                setItems([
                  {
                    id: crypto.randomUUID(),
                    descripcion: '',
                    cantidad: 1,
                    unidad: 'unidad',
                    aporta_cliente: false,
                  },
                ]);
              }
            }}
            className={`min-h-[38px] rounded-md px-3 text-xs font-semibold transition-colors ${
              mode === 'express'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lista rápida suelta
          </button>
        </div>

        {mode === 'budget' && activeBudget ? (
          <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-1 sm:flex-row sm:items-center sm:justify-end">
            <select
              value={selectedBudgetId}
              onChange={(e) => setSelectedBudgetId(e.target.value)}
              className="min-h-[42px] w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 sm:max-w-sm sm:flex-1"
            >
              {budgets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.budget_number} — {b.client_name} ({b.materials.length} mat.)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleSaveToBudget}
              disabled={saving}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Guardando...' : 'Guardar en presupuesto'}</span>
            </button>
          </div>
        ) : (
          <input
            type="text"
            value={expressTitle}
            onChange={(e) => setExpressTitle(e.target.value)}
            placeholder="Título de esta lista (ej: Materiales baño planta baja)"
            className="min-h-[42px] w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 sm:max-w-sm"
          />
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={includeCostsInPdf}
              onChange={(e) => setIncludeCostsInPdf(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700"
            />
            <span>Incluir columna de costos estimados en el PDF (desactivarlo para corralón)</span>
          </label>

          <button
            type="button"
            onClick={addRow}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            <Plus className="h-4 w-4" />
            <span>{canAddMore ? 'Agregar fila' : 'Límite Gratis (Ampliar a Pro)'}</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-8 text-center">
            <Package className="mx-auto mb-2 h-6 w-6 text-slate-400" />
            <p className="text-sm text-slate-600">Lista vacía. Agregá materiales para empezar.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {items.map((item) => (
              <div key={item.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      value={item.descripcion}
                      onChange={(e) => updateRow(item.id, { descripcion: e.target.value })}
                      placeholder="Descripción del material"
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:col-span-4">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={item.cantidad}
                      onChange={(e) =>
                        updateRow(item.id, { cantidad: Number(e.target.value) || 0 })
                      }
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
                    />
                    <select
                      value={item.unidad}
                      onChange={(e) =>
                        updateRow(item.id, { unidad: e.target.value as MaterialUnit })
                      }
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
                    >
                      {MATERIAL_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-3">
                    {activeMaterialsMode === 'with_prices' ? (
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={Boolean(item.aporta_cliente)}
                        value={item.unit_price ?? ''}
                        onChange={(e) =>
                          updateRow(item.id, {
                            unit_price:
                              e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        placeholder="P. Unit. ($)"
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600 disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    ) : (
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.costo_estimado ?? ''}
                        onChange={(e) =>
                          updateRow(item.id, {
                            costo_estimado:
                              e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        placeholder="Costo est. ($)"
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => removeRow(item.id)}
                      aria-label="Eliminar material"
                      className="min-h-[44px] rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={Boolean(item.aporta_cliente)}
                    onChange={(e) => updateRow(item.id, { aporta_cliente: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>Aporta el cliente</span>
                </label>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm">
          <span className="text-slate-600">
            Total ítems: <strong className="font-mono tabular-nums">{items.length}</strong>
          </span>
          <div className="flex flex-wrap gap-4 font-mono text-xs tabular-nums text-slate-700">
            <span>
              Compra propia est.:{' '}
              <strong className="text-slate-900">
                {formatMoney(costs.ownCost, profile.currency)}
              </strong>
            </span>
            <span>
              Aporta cliente est.:{' '}
              <strong className="text-slate-900">
                {formatMoney(costs.clientCost, profile.currency)}
              </strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
