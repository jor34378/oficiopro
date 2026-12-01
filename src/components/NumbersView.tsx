import { useMemo, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, Lock } from 'lucide-react';
import writeXlsxFile, { type SheetData } from 'write-excel-file/browser';
import {
  BUDGET_STATUS_META,
  type Budget,
  PLAN_DEFINITIONS,
  type Profile,
  calculateMaterialsCost,
  formatMoney,
} from '../types/budget';

interface NumbersViewProps {
  budgets: Budget[];
  profile: Profile;
  onToggleAdvancePaid: (budget: Budget) => Promise<void>;
  onOpenPlans: () => void;
  onNotify: (variant: 'success' | 'error' | 'info', text: string) => void;
}

function escapeCsvCell(value: unknown): string {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '0';
    const rounded = Math.round(value * 100) / 100;
    return String(rounded).replace('.', ',');
  }
  const raw = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function NumbersView({
  budgets,
  profile,
  onToggleAdvancePaid,
  onOpenPlans,
  onNotify,
}: NumbersViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );

  const planDef = PLAN_DEFINITIONS[profile.plan_tier];

  const monthBudgets = useMemo(
    () => budgets.filter((b) => b.created_at.slice(0, 7) === selectedMonth),
    [budgets, selectedMonth]
  );

  const metrics = useMemo(() => {
    let totalPresupuestado = 0;
    let totalAprobado = 0;
    let totalCobradoAprobado = 0;
    let pendienteCobro = 0;
    let totalCobradoOtros = 0;
    let totalMaterialesPropios = 0;

    for (const b of monthBudgets) {
      if (b.status !== 'rechazado') {
        totalPresupuestado += b.total;
      }
      if (b.status === 'aprobado') {
        totalAprobado += b.total;
        totalMaterialesPropios += calculateMaterialsCost(b.materials, b.materials_mode).ownCost;
        const paid =
          b.anticipo_cobrado && b.anticipo_monto > 0
            ? Math.min(b.anticipo_monto, b.total)
            : 0;
        totalCobradoAprobado += paid;
        pendienteCobro += Math.max(0, b.total - paid);
      } else if (b.status !== 'rechazado' && b.anticipo_cobrado && b.anticipo_monto > 0) {
        totalCobradoOtros += Math.min(b.anticipo_monto, b.total);
      }
    }

    const margenNetoEstimado = totalAprobado - totalMaterialesPropios;

    return {
      totalPresupuestado,
      totalAprobado,
      totalCobradoAprobado,
      pendienteCobro,
      totalCobradoOtros,
      totalMaterialesPropios,
      margenNetoEstimado,
    };
  }, [monthBudgets]);

  function handleExportCsv() {
    if (!planDef.allowNumbersFull) {
      onOpenPlans();
      return;
    }
    const header = [
      'Numero',
      'Fecha',
      'Cliente',
      'Titulo',
      'Estado',
      'Subtotal',
      'IVA',
      'Total',
      'Anticipo',
      'Anticipo Cobrado',
      'Saldo Pendiente',
      'Materiales Propios',
      'Margen Mano de Obra',
    ];
    const rows = monthBudgets.map((b) => {
      const matCost = calculateMaterialsCost(b.materials, b.materials_mode).ownCost;
      const paidAdvance =
        b.anticipo_cobrado && b.anticipo_monto > 0
          ? Math.min(b.anticipo_monto, b.total)
          : 0;
      const pendingBalance =
        b.status === 'aprobado' ? Math.max(0, Math.round((b.total - paidAdvance) * 100) / 100) : 0;
      const laborMargin = Math.round((b.total - matCost) * 100) / 100;

      return [
        escapeCsvCell(b.budget_number),
        escapeCsvCell(b.created_at.slice(0, 10)),
        escapeCsvCell(b.client_name),
        escapeCsvCell(b.title),
        escapeCsvCell(BUDGET_STATUS_META[b.status].label),
        escapeCsvCell(b.subtotal),
        escapeCsvCell(b.iva_amount),
        escapeCsvCell(b.total),
        escapeCsvCell(b.anticipo_monto),
        escapeCsvCell(b.anticipo_cobrado ? 'SI' : 'NO'),
        escapeCsvCell(pendingBalance),
        escapeCsvCell(matCost),
        escapeCsvCell(laborMargin),
      ].join(';');
    });
    const csv = '\uFEFF' + [header.map(escapeCsvCell).join(';'), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Resumen_OficioPro_${selectedMonth}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('success', `Resumen ${selectedMonth} exportado en CSV.`);
  }

  async function handleExportExcel() {
    if (!planDef.allowNumbersFull) {
      onOpenPlans();
      return;
    }

    const headers = [
      'Numero',
      'Fecha',
      'Cliente',
      'Titulo',
      'Estado',
      'Subtotal',
      'IVA',
      'Total',
      'Anticipo',
      'Anticipo Cobrado',
      'Saldo Pendiente',
      'Materiales Propios',
      'Margen Mano de Obra',
    ];

    const sheetData: SheetData = [
      headers.map((text) => ({
        value: text,
        fontWeight: 'bold' as const,
        backgroundColor: '#F1F5F9',
      })),
      ...monthBudgets.map((b) => {
        const matCost = calculateMaterialsCost(b.materials, b.materials_mode).ownCost;
        const paidAdvance =
          b.anticipo_cobrado && b.anticipo_monto > 0
            ? Math.min(b.anticipo_monto, b.total)
            : 0;
        const pendingBalance =
          b.status === 'aprobado'
            ? Math.max(0, Math.round((b.total - paidAdvance) * 100) / 100)
            : 0;
        const laborMargin = Math.round((b.total - matCost) * 100) / 100;

        return [
          { type: String, value: b.budget_number },
          { type: String, value: b.created_at.slice(0, 10) },
          { type: String, value: b.client_name },
          { type: String, value: b.title },
          { type: String, value: BUDGET_STATUS_META[b.status].label },
          { type: Number, value: b.subtotal, format: '#,##0.00' },
          { type: Number, value: b.iva_amount, format: '#,##0.00' },
          { type: Number, value: b.total, format: '#,##0.00' },
          { type: Number, value: b.anticipo_monto, format: '#,##0.00' },
          { type: String, value: b.anticipo_cobrado ? 'SI' : 'NO' },
          { type: Number, value: pendingBalance, format: '#,##0.00' },
          { type: Number, value: matCost, format: '#,##0.00' },
          { type: Number, value: laborMargin, format: '#,##0.00' },
        ];
      }),
    ];

    try {
      await writeXlsxFile(sheetData, {
        sheet: `Resumen ${selectedMonth}`,
        stickyRowsCount: 1,
        columns: [
          { width: 14 },
          { width: 12 },
          { width: 24 },
          { width: 32 },
          { width: 12 },
          { width: 14 },
          { width: 12 },
          { width: 14 },
          { width: 14 },
          { width: 16 },
          { width: 16 },
          { width: 18 },
          { width: 20 },
        ],
      }).toFile(`Resumen_OficioPro_${selectedMonth}.xlsx`);
      onNotify('success', `Planilla Excel ${selectedMonth} (.xlsx) descargada.`);
    } catch {
      onNotify('error', 'No se pudo generar el archivo Excel.');
    }
  }

  if (!planDef.allowNumbersSummary) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Números y cobros
          </h1>
          <p className="text-sm text-slate-600">
            Controlá lo presupuestado, tus señas cobradas y el margen real frente a materiales.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <Lock className="mx-auto mb-3 h-8 w-8 text-slate-400" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            Organización práctica de números
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            El resumen mensual está incluido en el Plan Pro, y el control completo de señas,
            márgenes de materiales y exportación CSV en el Plan Negocio.
          </p>
          <button
            type="button"
            onClick={onOpenPlans}
            className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Ver planes Pro y Negocio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Números y cobros
          </h1>
          <p className="text-sm text-slate-600">
            {planDef.allowNumbersFull
              ? 'Vista completa mensual de facturación, señas y margen estimado de mano de obra.'
              : 'Vista resumida del Plan Pro. Pasate a Negocio para controlar señas, márgenes y exportar CSV.'}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="min-h-[42px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 sm:flex-none"
          />
          {planDef.allowNumbersFull ? (
            <>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Download className="h-4 w-4" />
                <span>CSV</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenPlans}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <span>Desbloquear Plan Negocio</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total presupuestado ({selectedMonth})</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatMoney(metrics.totalPresupuestado, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {monthBudgets.filter((b) => b.status !== 'rechazado').length} activos (sin rechazados)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total aprobado</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-800">
            {formatMoney(metrics.totalAprobado, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {monthBudgets.filter((b) => b.status === 'aprobado').length} obras confirmadas
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Cobrado en obras aprobadas</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {planDef.allowNumbersFull
              ? formatMoney(metrics.totalCobradoAprobado, profile.currency)
              : 'Plan Negocio'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Saldo pendiente:{' '}
            <span className="font-mono tabular-nums">
              {planDef.allowNumbersFull
                ? formatMoney(metrics.pendienteCobro, profile.currency)
                : '—'}
            </span>
          </p>
          {planDef.allowNumbersFull && metrics.totalCobradoOtros > 0 && (
            <p className="mt-0.5 text-[11px] text-amber-800">
              +{formatMoney(metrics.totalCobradoOtros, profile.currency)} en señas sin aprobar
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Ganancia est. mano de obra</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {planDef.allowNumbersFull
              ? formatMoney(metrics.margenNetoEstimado, profile.currency)
              : 'Plan Negocio'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Materiales propios:{' '}
            <span className="font-mono tabular-nums">
              {planDef.allowNumbersFull
                ? formatMoney(metrics.totalMaterialesPropios, profile.currency)
                : '—'}
            </span>
          </p>
        </div>
      </div>

      {planDef.allowNumbersFull ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              Detalle de cobros y márgenes del mes
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Los materiales marcados como &ldquo;Aporta el cliente&rdquo; no se descuentan de tu
              margen de mano de obra.
            </p>
          </div>

          {monthBudgets.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <BarChart3 className="mx-auto mb-2 h-7 w-7 text-slate-400" />
              <p className="text-sm text-slate-600">
                No hay presupuestos registrados en {selectedMonth}.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="py-3 pl-5 pr-3">Presupuesto</th>
                      <th className="py-3 px-3">Estado</th>
                      <th className="py-3 px-3 text-right">Total</th>
                      <th className="py-3 px-3 text-right">Mat. propios</th>
                      <th className="py-3 px-3 text-right">Anticipo</th>
                      <th className="py-3 pl-3 pr-5 text-right">Cobro de seña</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {monthBudgets.map((b) => {
                      const matCost = calculateMaterialsCost(b.materials, b.materials_mode).ownCost;
                      const st = BUDGET_STATUS_META[b.status];
                      return (
                        <tr key={b.id}>
                          <td className="py-3 pl-5 pr-3">
                            <div className="font-semibold text-slate-900">{b.client_name}</div>
                            <div className="text-xs text-slate-500">
                              {b.budget_number} · {b.title}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                            >
                              {st.label}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                            {formatMoney(b.total, profile.currency)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                            {formatMoney(matCost, profile.currency)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                            {b.anticipo_monto > 0
                              ? formatMoney(b.anticipo_monto, profile.currency)
                              : '—'}
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right">
                            {b.anticipo_monto > 0 ? (
                              <button
                                type="button"
                                onClick={() => onToggleAdvancePaid(b)}
                                className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                                  b.anticipo_cobrado
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                    : 'border-amber-300 bg-amber-50 text-amber-900'
                                }`}
                              >
                                {b.anticipo_cobrado ? 'Cobrada' : 'Marcar cobrada'}
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">Sin seña</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-slate-200 md:hidden">
                {monthBudgets.map((b) => {
                  const matCost = calculateMaterialsCost(b.materials, b.materials_mode).ownCost;
                  const st = BUDGET_STATUS_META[b.status];
                  return (
                    <div key={b.id} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-xs text-slate-500">{b.budget_number}</div>
                          <div className="truncate font-semibold text-slate-900">
                            {b.client_name}
                          </div>
                          <div className="truncate text-xs text-slate-500">{b.title}</div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                        >
                          {st.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                        <div>
                          <span className="text-slate-500">Total</span>
                          <div className="font-mono font-semibold tabular-nums text-slate-900">
                            {formatMoney(b.total, profile.currency)}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-500">Mat. propios</span>
                          <div className="font-mono font-semibold tabular-nums text-slate-700">
                            {formatMoney(matCost, profile.currency)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs text-slate-600">
                          Anticipo:{' '}
                          <strong className="font-mono tabular-nums text-slate-900">
                            {b.anticipo_monto > 0
                              ? formatMoney(b.anticipo_monto, profile.currency)
                              : 'Sin seña'}
                          </strong>
                        </div>
                        {b.anticipo_monto > 0 && (
                          <button
                            type="button"
                            onClick={() => onToggleAdvancePaid(b)}
                            className={`min-h-[38px] rounded-md border px-3 text-xs font-semibold ${
                              b.anticipo_cobrado
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : 'border-amber-300 bg-amber-50 text-amber-900'
                            }`}
                          >
                            {b.anticipo_cobrado ? 'Cobrada' : 'Marcar cobrada'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
