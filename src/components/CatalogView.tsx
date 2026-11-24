import { useMemo, useState } from 'react';
import { BookOpen, Edit3, Lock, Plus, Search, Trash2, X } from 'lucide-react';
import {
  PLAN_DEFINITIONS,
  WORK_UNITS,
  type CatalogItem,
  type Profile,
  formatMoney,
} from '../types/budget';

interface CatalogViewProps {
  catalog: CatalogItem[];
  profile: Profile;
  loading: boolean;
  onCreate: (item: {
    title: string;
    description: string;
    unit: string;
    suggested_price: number;
    category: string;
  }) => Promise<void>;
  onUpdate: (
    id: string,
    item: {
      title: string;
      description: string;
      unit: string;
      suggested_price: number;
      category: string;
    }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenPlans: () => void;
}

export function CatalogView({
  catalog,
  profile,
  loading,
  onCreate,
  onUpdate,
  onDelete,
  onOpenPlans,
}: CatalogViewProps) {
  const planDef = PLAN_DEFINITIONS[profile.plan_tier];
  const [search, setSearch] = useState('');
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [unit, setUnit] = useState('unidad');
  const [suggestedPrice, setSuggestedPrice] = useState('0');
  const [category, setCategory] = useState('General');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    );
  }, [catalog, search]);

  function openCreate() {
    setEditingItem(null);
    setTitle('');
    setDescription('');
    setUnit('unidad');
    setSuggestedPrice('0');
    setCategory('General');
    setFormOpen(true);
  }

  function openEdit(item: CatalogItem) {
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description);
    setUnit(item.unit);
    setSuggestedPrice(String(item.suggested_price));
    setCategory(item.category || 'General');
    setFormOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        unit: unit || 'unidad',
        suggested_price: Math.max(0, Number(suggestedPrice) || 0),
        category: category.trim() || 'General',
      };
      if (editingItem) {
        await onUpdate(editingItem.id, payload);
      } else {
        await onCreate(payload);
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Trabajos recurrentes
          </h1>
          <p className="text-sm text-slate-600">
            Guardá tus tareas habituales con precio sugerido y unidad para autocompletar
            presupuestos en un clic.
          </p>
        </div>

        {planDef.allowCatalog ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo trabajo recurrente</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenPlans}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Lock className="h-4 w-4" />
            <span>Desbloquear catálogo (Plan Pro)</span>
          </button>
        )}
      </div>

      {!planDef.allowCatalog && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
          <span>
            En el Plan Gratis podés cargar todos tus presupuestos a mano. El catálogo guardado y el
            autocompletado rápido se habilitan desde el Plan Pro.
          </span>
          <button
            type="button"
            onClick={onOpenPlans}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Ver Plan Pro
          </button>
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por tarea o rubro..."
          className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
        />
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-300 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              {editingItem ? 'Editar trabajo recurrente' : 'Agregar trabajo al catálogo'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Nombre del trabajo *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Colocación de artefacto de iluminación"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Descripción sugerida (opcional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detalle técnico que se autocompleta en el presupuesto"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Unidad</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              >
                {WORK_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Precio sugerido ({profile.currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={suggestedPrice}
                onChange={(e) => setSuggestedPrice(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Categoría</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ej: Electricidad, Plomería, Gas"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {saving ? 'Guardando...' : editingItem ? 'Guardar cambios' : 'Agregar al catálogo'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
          <BookOpen className="mx-auto mb-3 h-7 w-7 text-slate-400" />
          <p className="text-sm font-medium text-slate-700">
            No encontramos trabajos recurrentes cargados.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-medium text-slate-500">
                      {item.category || 'General'} · por {item.unit}
                    </span>
                    <h3 className="mt-0.5 font-display text-base font-bold text-slate-900">
                      {item.title}
                    </h3>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-emerald-800">
                    {formatMoney(item.suggested_price, profile.currency)}
                  </span>
                </div>
                {item.description && (
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                {confirmDeleteId === item.id ? (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDelete(item.id);
                        setConfirmDeleteId(null);
                      }}
                      className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Confirmar baja
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      Cancelar
                    </button>
                  </>
                ) : planDef.allowCatalog ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Eliminar ${item.title}`}
                      className="inline-flex min-h-[36px] items-center rounded-md p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenPlans}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Activar Pro para editar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
