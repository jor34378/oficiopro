import { useMemo, useState } from 'react';
import { CopyPlus, FileText, Plus, Search, Trash2 } from 'lucide-react';
import {
  BUDGET_STATUS_META,
  type Budget,
  type BudgetStatus,
  PLAN_DEFINITIONS,
  type Profile,
  formatMoney,
} from '../types/budget';

interface BudgetsViewProps {
  budgets: Budget[];
  profile: Profile;
  loading: boolean;
  onNewBudget: () => void;
  onViewBudget: (budget: Budget) => void;
  onEditBudget: (budget: Budget) => void;
  onDuplicateBudget: (budget: Budget) => Promise<void>;
  onDeleteBudget: (id: string) => Promise<void>;
  onOpenPlans: () => void;
}

export function BudgetsView({
  budgets,
  profile,
  loading,
  onNewBudget,
  onViewBudget,
  onEditBudget,
  onDuplicateBudget,
  onDeleteBudget,
  onOpenPlans,
}: BudgetsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BudgetStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  const planDef = PLAN_DEFINITIONS[profile.plan_tier];
  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthlyCount = useMemo(
    () => budgets.filter((b) => b.created_at.slice(0, 7) === currentMonth).length,
    [budgets, currentMonth]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return budgets.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.client_name.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        b.budget_number.toLowerCase().includes(q) ||
        b.client_zone.toLowerCase().includes(q)
      );
    });
  }, [budgets, search, statusFilter]);

  async function handleConfirmDelete(id: string) {
    setDeletingId(id);
    try {
      await onDeleteBudget(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDuplicateClick(budget: Budget) {
    if (!planDef.allowDuplicate) {
      onOpenPlans();
      return;
    }
    setDuplicatingId(budget.id);
    try {
      await onDuplicateBudget(budget);
    } finally {
      setDuplicatingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Presupuestos
          </h1>
          <p className="text-sm text-slate-600">
            Armá cotizaciones en segundos, descargá el PDF y enviá por WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewBudget}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo presupuesto</span>
        </button>
      </div>

      {planDef.monthlyBudgetLimit !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="text-sm text-slate-700">
            Uso mensual del Plan Gratis:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {monthlyCount} / {planDef.monthlyBudgetLimit}
            </strong>{' '}
            presupuestos este mes.
          </div>
          <button
            type="button"
            onClick={onOpenPlans}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Pasar a Pro (ilimitado y sin marca de agua)
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, obra o número..."
            className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'borrador', label: 'Borrador' },
              { id: 'enviado', label: 'Enviado' },
              { id: 'aprobado', label: 'Aprobado' },
              { id: 'rechazado', label: 'Rechazado' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <FileText className="mx-auto mb-3 h-8 w-8 text-slate-400" />
          <h2 className="font-display text-base font-bold text-slate-900">
            {budgets.length === 0
              ? 'Todavía no creaste presupuestos'
              : 'No hay presupuestos que coincidan con tu búsqueda'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {budgets.length === 0
              ? 'Creá el primero cargando los datos del cliente y los ítems del trabajo.'
              : 'Probá limpiando el filtro o buscando por otro nombre.'}
          </p>
          {budgets.length === 0 && (
            <button
              type="button"
              onClick={onNewBudget}
              className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              <span>Crear primer presupuesto</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                  <th className="py-3 pl-4 pr-3">Nro.</th>
                  <th className="py-3 px-3">Cliente y trabajo</th>
                  <th className="py-3 px-3">Estado</th>
                  <th className="py-3 px-3 text-right">Materiales</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 pl-3 pr-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((b) => {
                  const st = BUDGET_STATUS_META[b.status];
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pl-4 pr-3 font-mono text-xs font-semibold text-slate-700">
                        {b.budget_number}
                      </td>
                      <td className="py-3.5 px-3">
                        <button
                          type="button"
                          onClick={() => onViewBudget(b)}
                          className="text-left hover:underline"
                        >
                          <div className="font-semibold text-slate-900">{b.client_name}</div>
                          <div className="text-xs text-slate-500">
                            {b.title}
                            {b.client_zone ? ` · ${b.client_zone}` : ''}
                          </div>
                        </button>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-slate-600">
                        {b.materials.length} ítems
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatMoney(b.total, profile.currency)}
                      </td>
                      <td className="py-3.5 pl-3 pr-4 text-right">
                        {confirmDeleteId === b.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={deletingId === b.id}
                              onClick={() => handleConfirmDelete(b.id)}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onViewBudget(b)}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                            >
                              Ver
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditBudget(b)}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              disabled={duplicatingId === b.id}
                              onClick={() => handleDuplicateClick(b)}
                              title={
                                planDef.allowDuplicate
                                  ? 'Duplicar presupuesto'
                                  : 'Disponible desde Plan Pro'
                              }
                              aria-label={`Duplicar presupuesto ${b.budget_number}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              <CopyPlus className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">
                                {duplicatingId === b.id ? '...' : 'Duplicar'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(b.id)}
                              aria-label={`Eliminar presupuesto ${b.budget_number}`}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {filtered.map((b) => {
              const st = BUDGET_STATUS_META[b.status];
              return (
                <div
                  key={b.id}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {b.budget_number} · {new Date(b.created_at).toLocaleDateString('es-AR')}
                      </span>
                      <h3 className="mt-0.5 font-display text-base font-bold text-slate-900">
                        {b.client_name}
                      </h3>
                    </div>
                    <span
                      className={`inline-flex shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                    >
                      {st.label}
                    </span>
                  </div>

                  <p className="mt-1 text-sm text-slate-600">{b.title}</p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div>
                      <span className="text-xs text-slate-500">Total</span>
                      <div className="font-mono text-base font-bold tabular-nums text-slate-900">
                        {formatMoney(b.total, profile.currency)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {confirmDeleteId === b.id ? (
                        <>
                          <button
                            type="button"
                            disabled={deletingId === b.id}
                            onClick={() => handleConfirmDelete(b.id)}
                            className="min-h-[40px] rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
                          >
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onViewBudget(b)}
                            className="min-h-[40px] rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white"
                          >
                            Abrir
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditBudget(b)}
                            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            disabled={duplicatingId === b.id}
                            onClick={() => handleDuplicateClick(b)}
                            aria-label={`Duplicar ${b.budget_number}`}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700"
                          >
                            <CopyPlus className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(b.id)}
                            aria-label={`Eliminar ${b.budget_number}`}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
