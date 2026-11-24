import { useEffect, useState } from 'react';
import { ImagePlus, Save, Trash2 } from 'lucide-react';
import { PLAN_DEFINITIONS, type Profile } from '../types/budget';

interface SettingsViewProps {
  profile: Profile;
  onSaveProfile: (patch: Partial<Profile>) => Promise<void>;
  onOpenPlans: () => void;
  onNotify: (variant: 'success' | 'error' | 'info', text: string) => void;
}

function buildFormFromProfile(profile: Profile) {
  return {
    business_name: profile.business_name,
    full_name: profile.full_name,
    trade_specialty: profile.trade_specialty,
    cuit_dni: profile.cuit_dni,
    phone: profile.phone,
    email: profile.email,
    address: profile.address,
    zone: profile.zone,
    alias_cbu: profile.alias_cbu,
    currency: profile.currency || 'ARS',
    usd_to_ars_rate: profile.usd_to_ars_rate || 1200,
    default_validity_days: profile.default_validity_days || 15,
    show_validity_default: profile.show_validity_default,
    exclude_materials_default: profile.exclude_materials_default,
    show_payment_terms_default: profile.show_payment_terms_default,
    default_payment_terms: profile.default_payment_terms,
    logo_data_url: profile.logo_data_url,
  };
}

export function SettingsView({
  profile,
  onSaveProfile,
  onOpenPlans,
  onNotify,
}: SettingsViewProps) {
  const [form, setForm] = useState(() => buildFormFromProfile(profile));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(buildFormFromProfile(profile));
  }, [profile]);

  const planDef = PLAN_DEFINITIONS[profile.plan_tier];

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    if (!planDef.allowLogo) {
      onOpenPlans();
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 260;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png', 0.9);
        setForm((prev) => ({ ...prev, logo_data_url: dataUrl }));
        onNotify('info', 'Logo cargado. Recordá guardar los cambios.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Ajustes del emisor
          </h1>
          <p className="text-sm text-slate-600">
            Estos datos se sincronizan automáticamente en tus presupuestos y PDFs generados.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Guardando...' : 'Guardar ajustes'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-slate-900">
            Identidad comercial y contacto
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Nombre comercial / Empresa
              </label>
              <input
                type="text"
                value={form.business_name}
                onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Nombre y apellido del titular
              </label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Oficio / Especialidad
              </label>
              <input
                type="text"
                value={form.trade_specialty}
                onChange={(e) => setForm({ ...form, trade_specialty: e.target.value })}
                placeholder="Ej: Electricista matriculado"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">CUIT / DNI</label>
              <input
                type="text"
                value={form.cuit_dni}
                onChange={(e) => setForm({ ...form, cuit_dni: e.target.value })}
                placeholder="20-12345678-9"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Teléfono / WhatsApp
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Email de contacto
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Dirección</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Zona de cobertura
              </label>
              <input
                type="text"
                value={form.zone}
                onChange={(e) => setForm({ ...form, zone: e.target.value })}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Alias / CBU / CVU para cobros
              </label>
              <input
                type="text"
                value={form.alias_cbu}
                onChange={(e) => setForm({ ...form, alias_cbu: e.target.value })}
                placeholder="Ej: mi.oficio.mp"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>
          </div>
        </section>

        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">Logo en PDF</h2>
              {!planDef.allowLogo && (
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Habilitar con Plan Pro
                </button>
              )}
            </div>

            <div className="mt-4 flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                {form.logo_data_url ? (
                  <img
                    src={form.logo_data_url}
                    alt="Logo del emisor"
                    className="h-full w-full object-contain p-1"
                  />
                ) : (
                  <ImagePlus className="h-6 w-6 text-slate-400" />
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <label
                  className={`inline-flex min-h-[40px] cursor-pointer items-center rounded-lg border px-3 text-xs font-semibold ${
                    planDef.allowLogo
                      ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      : 'border-slate-200 bg-slate-100 text-slate-500'
                  }`}
                >
                  <span>{planDef.allowLogo ? 'Subir imagen' : 'Solo Plan Pro / Negocio'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={!planDef.allowLogo}
                    onChange={handleLogoUpload}
                    className="sr-only"
                  />
                </label>

                {form.logo_data_url && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, logo_data_url: '' })}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Quitar</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-slate-900">
              Moneda y valores por defecto
            </h2>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Moneda</label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
                  >
                    <option value="ARS">ARS ($)</option>
                    <option value="USD">USD (US$)</option>
                    <option value="UYU">UYU ($U)</option>
                    <option value="CLP">CLP ($)</option>
                    <option value="MXN">MXN ($)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Validez base (días)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={form.default_validity_days}
                    onChange={(e) =>
                      setForm({ ...form, default_validity_days: Number(e.target.value) || 15 })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
                <div>
                  <span className="text-slate-500">Plan actual: </span>
                  <strong className="text-emerald-800">{planDef.name}</strong>
                </div>
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="font-semibold text-slate-800 underline underline-offset-2 hover:text-emerald-700"
                >
                  Cambiar plan / ver referencia USD
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Condiciones de pago por defecto
                </label>
                <textarea
                  rows={2}
                  value={form.default_payment_terms}
                  onChange={(e) => setForm({ ...form, default_payment_terms: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-emerald-600"
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
                  <span>Mostrar validez en nuevos presupuestos</span>
                  <input
                    type="checkbox"
                    checked={form.show_validity_default}
                    onChange={(e) =>
                      setForm({ ...form, show_validity_default: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
                  <span>Aclarar &ldquo;No incluye materiales&rdquo; por defecto</span>
                  <input
                    type="checkbox"
                    checked={form.exclude_materials_default}
                    onChange={(e) =>
                      setForm({ ...form, exclude_materials_default: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
                  <span>Incluir condiciones de pago y Alias/CBU por defecto</span>
                  <input
                    type="checkbox"
                    checked={form.show_payment_terms_default}
                    onChange={(e) =>
                      setForm({ ...form, show_payment_terms_default: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                </label>
              </div>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
