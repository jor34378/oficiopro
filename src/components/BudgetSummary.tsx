import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  CopyPlus,
  Download,
  Edit3,
  MessageCircle,
  Package,
} from 'lucide-react';
import { downloadBudgetPdf } from '../pdf/BudgetPdf';
import { downloadMaterialsPdf } from '../pdf/MaterialsPdf';
import {
  BUDGET_STATUS_META,
  type Budget,
  type BudgetStatus,
  PLAN_DEFINITIONS,
  type Profile,
  calculateBudgetTotals,
  calculateMaterialsCost,
  formatMoney,
} from '../types/budget';

interface BudgetSummaryProps {
  budget: Budget;
  profile: Profile;
  onBack: () => void;
  onEdit: () => void;
  onDuplicate: (budget: Budget) => Promise<void>;
  onStatusChange: (budgetId: string, status: BudgetStatus) => Promise<void>;
  onToggleAdvancePaid: (budget: Budget) => Promise<void>;
  onNotify: (variant: 'success' | 'error' | 'info', text: string) => void;
  onOpenPlans: () => void;
}

export function BudgetSummary({
  budget,
  profile,
  onBack,
  onEdit,
  onDuplicate,
  onStatusChange,
  onToggleAdvancePaid,
  onNotify,
  onOpenPlans,
}: BudgetSummaryProps) {
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingMatPdf, setDownloadingMatPdf] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  const planDef = PLAN_DEFINITIONS[profile.plan_tier];
  const currency = profile.currency || 'ARS';
  const statusMeta = BUDGET_STATUS_META[budget.status];
  const totals = calculateBudgetTotals({
    items: budget.items,
    materials: budget.materials,
    materials_mode: budget.materials_mode,
    discount_amount: budget.discount_amount,
    incluir_iva: budget.incluir_iva,
  });
  const isPricedMaterials = budget.materials_mode === 'with_prices';
  const matCosts = calculateMaterialsCost(budget.materials, budget.materials_mode);

  function buildWhatsAppMessage(): string {
    const emitter = profile.business_name || profile.full_name || 'OficioPro';
    const lines = [
      `Hola ${budget.client_name}, te comparto el presupuesto *${budget.budget_number}* de *${emitter}*:`,
      `Trabajo: ${budget.title}`,
      '',
      ...budget.items.map(
        (it) =>
          `• ${it.title} (${it.quantity} ${it.unit}): ${formatMoney(
            it.quantity * it.unit_price,
            currency
          )}`
      ),
      '',
      `Subtotal Mano de Obra: ${formatMoney(totals.labor_subtotal, currency)}`,
    ];
    if (totals.discount > 0) {
      lines.push(
        `Descuento s/ Mano de Obra${budget.discount_reason ? ` (${budget.discount_reason})` : ''}: -${formatMoney(
          totals.discount,
          currency
        )}`
      );
    }
    if (isPricedMaterials) {
      lines.push(`Subtotal Materiales: ${formatMoney(totals.materials_subtotal, currency)}`);
    }
    if (budget.incluir_iva) {
      lines.push(`IVA (21%): ${formatMoney(totals.iva_amount, currency)}`);
    }
    lines.push(`Total: *${formatMoney(totals.total, currency)}*`);
    if (budget.anticipo_monto > 0) {
      lines.push(
        `Seña / Anticipo: ${formatMoney(budget.anticipo_monto, currency)} (${
          budget.anticipo_cobrado ? 'Cobrada' : 'Pendiente'
        })`
      );
    }
    if (budget.exclude_materials_note) {
      lines.push('Nota: Mano de obra (no incluye materiales).');
    }
    if (budget.show_validity && budget.fecha_vencimiento) {
      lines.push(
        `Validez hasta el ${new Date(`${budget.fecha_vencimiento}T12:00:00`).toLocaleDateString('es-AR')}.`
      );
    }
    if (budget.show_payment_terms && profile.alias_cbu) {
      lines.push(`Alias / CBU: ${profile.alias_cbu}`);
    }
    lines.push('', 'Te adjunto el detalle completo en PDF.');
    return lines.join('\n');
  }

  function stripArgentine15(localDigits: string): string {
    if (localDigits.length !== 12) return localDigits;
    if (localDigits.startsWith('1115')) return `11${localDigits.slice(4)}`;
    if (localDigits.slice(3, 5) === '15') return `${localDigits.slice(0, 3)}${localDigits.slice(5)}`;
    if (localDigits.slice(4, 6) === '15') return `${localDigits.slice(0, 4)}${localDigits.slice(6)}`;
    return localDigits;
  }

  function normalizeWhatsAppPhone(rawPhone: string): string {
    let digits = rawPhone.replace(/[^\d]/g, '');
    if (!digits) return '';
    digits = digits.replace(/^00+/, '').replace(/^0+/, '');
    if (digits.startsWith('54')) {
      if (digits.startsWith('549')) {
        const rest = stripArgentine15(digits.slice(3));
        return `549${rest}`;
      }
      const rest = stripArgentine15(digits.slice(2));
      if (rest.length === 10 || rest.startsWith('11')) {
        return `549${rest}`;
      }
      return `54${rest}`;
    }
    const localNormalized = stripArgentine15(digits);
    if (localNormalized.startsWith('11') || localNormalized.length === 10) {
      return `549${localNormalized}`;
    }
    return localNormalized;
  }

  const cleanPhone = normalizeWhatsAppPhone(budget.client_phone);
  const waHref = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(buildWhatsAppMessage())}`;

  async function handleDownloadBudget() {
    setDownloadingPdf(true);
    try {
      await downloadBudgetPdf(budget, profile);
      onNotify('success', 'PDF del presupuesto descargado.');
    } catch {
      onNotify('error', 'No se pudo generar el PDF en este momento.');
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleDownloadMaterials() {
    if (budget.materials.length === 0) {
      onNotify('info', 'Este presupuesto no tiene materiales cargados.');
      return;
    }
    setDownloadingMatPdf(true);
    try {
      await downloadMaterialsPdf({
        title: budget.title,
        clientName: budget.client_name,
        budgetNumber: budget.budget_number,
        materials: budget.materials,
        profile,
        includeCosts: isPricedMaterials,
      });
      onNotify('success', 'PDF de lista de materiales descargado.');
    } catch {
      onNotify('error', 'No se pudo generar el PDF de materiales.');
    } finally {
      setDownloadingMatPdf(false);
    }
  }

  async function handleCopyWhatsApp() {
    if (!planDef.allowWhatsAppDirect) {
      onNotify('info', 'El envío directo por WhatsApp está disponible desde el Plan Pro.');
      onOpenPlans();
      return;
    }
    try {
      await navigator.clipboard.writeText(buildWhatsAppMessage());
      setCopiedWa(true);
      onNotify('success', 'Mensaje listo para WhatsApp copiado al portapapeles.');
      setTimeout(() => setCopiedWa(false), 2500);
    } catch {
      onNotify('error', 'No se pudo copiar al portapapeles.');
    }
  }

  async function handleDuplicateClick() {
    if (!planDef.allowDuplicate) {
      onOpenPlans();
      return;
    }
    setDuplicating(true);
    try {
      await onDuplicate(budget);
    } finally {
      setDuplicating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Presupuestos</span>
          </button>

          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-xl font-bold text-slate-900">
                {budget.budget_number}
              </h1>
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
              >
                {statusMeta.label}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Creado el {new Date(budget.created_at).toLocaleDateString('es-AR')} ·{' '}
              {budget.client_name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <Edit3 className="h-4 w-4" />
            <span>Editar</span>
          </button>

          <button
            type="button"
            onClick={handleDuplicateClick}
            disabled={duplicating}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            <CopyPlus className="h-4 w-4" />
            <span>{duplicating ? 'Duplicando...' : 'Duplicar'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadBudget}
            disabled={downloadingPdf}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>{downloadingPdf ? 'Generando PDF...' : 'Descargar PDF'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">{budget.title}</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Cliente: <strong className="text-slate-900">{budget.client_name}</strong>
                  {budget.client_cuit_dni ? ` · DNI/CUIT: ${budget.client_cuit_dni}` : ''}
                  {budget.client_zone ? ` · ${budget.client_zone}` : ''}
                  {budget.client_address ? ` · ${budget.client_address}` : ''}
                </p>
                {budget.client_phone && (
                  <p className="mt-0.5 font-mono text-xs text-slate-500">
                    Tel / WhatsApp: {budget.client_phone}
                  </p>
                )}
              </div>

              {budget.show_validity && budget.fecha_vencimiento && (
                <div className="text-left sm:text-right">
                  <p className="text-xs text-slate-500">Validez ({budget.validity_days} días)</p>
                  <p className="font-mono text-sm font-medium tabular-nums text-slate-800">
                    Hasta{' '}
                    {new Date(`${budget.fecha_vencimiento}T12:00:00`).toLocaleDateString('es-AR')}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2 pr-3">Trabajo / Concepto</th>
                    <th className="py-2 px-3 text-right">Cant.</th>
                    <th className="py-2 px-3">Unidad</th>
                    <th className="py-2 px-3 text-right">P. Unit.</th>
                    <th className="py-2 pl-3 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {budget.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-900">{item.title}</p>
                        {item.description && (
                          <p className="mt-0.5 text-xs text-slate-500">{item.description}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {item.quantity}
                      </td>
                      <td className="py-3 px-3 text-slate-600">{item.unit}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatMoney(item.unit_price, currency)}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatMoney(item.quantity * item.unit_price, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-col items-end border-t border-slate-200 pt-4">
              <div className="w-full max-w-xs space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal Mano de Obra</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(totals.labor_subtotal, currency)}
                  </span>
                </div>
                {totals.discount > 0 && (
                  <>
                    <div className="flex justify-between text-rose-700">
                      <span>
                        Descuento s/ Mano de Obra
                        {budget.discount_reason ? ` (${budget.discount_reason})` : ''}
                      </span>
                      <span className="font-mono tabular-nums">
                        -{formatMoney(totals.discount, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>Mano de Obra neta</span>
                      <span className="font-mono tabular-nums">
                        {formatMoney(totals.labor_net, currency)}
                      </span>
                    </div>
                  </>
                )}
                {isPricedMaterials && (
                  <div className="flex justify-between text-slate-700">
                    <span>Subtotal Materiales</span>
                    <span className="font-mono tabular-nums">
                      {formatMoney(totals.materials_subtotal, currency)}
                    </span>
                  </div>
                )}
                {budget.incluir_iva && (
                  <div className="flex justify-between text-slate-600">
                    <span>IVA (21%)</span>
                    <span className="font-mono tabular-nums">
                      {formatMoney(totals.iva_amount, currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(totals.total, currency)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Lista de materiales ({budget.materials.length})
                </h2>
                <p className="text-xs text-slate-500">
                  {isPricedMaterials
                    ? 'Modalidad con precios: los materiales se detallan aparte y suman al total del presupuesto.'
                    : 'Modalidad solo lista de referencia (sin precios): no suma al total del presupuesto.'}
                </p>
              </div>
              {budget.materials.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadMaterials}
                  disabled={downloadingMatPdf}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Package className="h-4 w-4" />
                  <span>{downloadingMatPdf ? 'Generando...' : 'PDF Lista de Materiales'}</span>
                </button>
              )}
            </div>

            {budget.materials.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No hay materiales cargados en este presupuesto. Podés agregarlos desde &ldquo;Editar&rdquo;.
              </p>
            ) : isPricedMaterials ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2 pr-3">Material</th>
                      <th className="py-2 px-3 text-right">Cant.</th>
                      <th className="py-2 px-3">Unidad</th>
                      <th className="py-2 px-3 text-right">P. Unit.</th>
                      <th className="py-2 pl-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {budget.materials.map((m) => {
                      const unitPrice = Number(m.unit_price) || 0;
                      const lineTotal = m.aporta_cliente ? 0 : (Number(m.cantidad) || 0) * unitPrice;
                      return (
                        <tr key={m.id}>
                          <td className="py-2.5 pr-3">
                            <span className="font-medium text-slate-900">{m.descripcion}</span>
                            {m.aporta_cliente && (
                              <span className="ml-2 text-xs font-medium text-slate-500">
                                · Aporta cliente
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {m.cantidad}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{m.unidad}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {m.aporta_cliente ? '—' : formatMoney(unitPrice, currency)}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                            {m.aporta_cliente ? 'Aporta cliente' : formatMoney(lineTotal, currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="mt-3 flex justify-between border-t border-slate-200 pt-3 text-sm">
                  <span className="font-medium text-slate-700">Subtotal Materiales</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    {formatMoney(totals.materials_subtotal, currency)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {budget.materials.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-medium text-slate-900">{m.descripcion}</span>
                      {m.aporta_cliente && (
                        <span className="ml-2 text-xs font-medium text-slate-500">
                          · Aporta el cliente
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 font-mono text-xs tabular-nums text-slate-700">
                      <span>
                        {m.cantidad} {m.unidad}
                      </span>
                    </div>
                  </div>
                ))}

                {matCosts.ownCost > 0 && (
                  <div className="mt-2 flex flex-wrap justify-between gap-2 pt-3 text-xs text-slate-600">
                    <span>Costo interno estimado materiales propios:</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {formatMoney(matCosts.ownCost, currency)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Seguimiento de estado
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {planDef.allowStatusTracking
                ? 'Actualizá el estado para ordenar tus presupuestos y métricas.'
                : 'El seguimiento avanzado de estados y filtros está incluido desde el Plan Pro.'}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(['borrador', 'enviado', 'aprobado', 'rechazado'] as BudgetStatus[]).map((st) => {
                const active = budget.status === st;
                const locked = !planDef.allowStatusTracking && st !== 'borrador';
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      if (locked) {
                        onNotify(
                          'info',
                          'El seguimiento de estados está incluido desde el Plan Pro.'
                        );
                        onOpenPlans();
                        return;
                      }
                      onStatusChange(budget.id, st);
                    }}
                    className={`min-h-[40px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : locked
                          ? 'border-slate-200 bg-slate-50 text-slate-400 hover:bg-slate-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {BUDGET_STATUS_META[st].label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Compartir por WhatsApp
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Copiá el resumen listo para pegar o abrí el chat directo con el cliente.
            </p>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {planDef.allowWhatsAppDirect ? (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>Abrir WhatsApp</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>Enviar directo (Pro)</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                {copiedWa ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-emerald-700" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0" />
                    <span>Copiar mensaje</span>
                  </>
                )}
              </button>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Seña / Anticipo y condiciones
            </h3>
            <div className="mt-3 space-y-2.5 text-xs text-slate-600">
              {budget.anticipo_monto > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <span>Anticipo pactado:</span>
                    <span className="font-mono font-bold tabular-nums text-slate-900">
                      {formatMoney(budget.anticipo_monto, currency)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleAdvancePaid(budget)}
                    className={`mt-2 min-h-[36px] w-full rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                      budget.anticipo_cobrado
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-amber-300 bg-amber-50 text-amber-900'
                    }`}
                  >
                    {budget.anticipo_cobrado
                      ? 'Seña cobrada (clic para marcar pendiente)'
                      : 'Seña pendiente (clic para marcar cobrada)'}
                  </button>
                </div>
              )}

              {budget.exclude_materials_note && (
                <p>
                  <strong className="text-slate-800">Materiales:</strong> Aclara que el presupuesto
                  no incluye materiales.
                </p>
              )}
              {budget.show_payment_terms && budget.payment_terms && (
                <p>
                  <strong className="text-slate-800">Condiciones:</strong> {budget.payment_terms}
                </p>
              )}
              {budget.notes && (
                <p>
                  <strong className="text-slate-800">Notas:</strong> {budget.notes}
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
