import { useEffect, useState } from 'react';
import { Check, Copy, CreditCard, ExternalLink, RefreshCw, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { PLAN_DEFINITIONS, type PlanTier, type Profile, formatMoney } from '../types/budget';
import type { LegalDocumentTab } from './LegalModal';

interface PlansModalProps {
  open: boolean;
  profile: Profile;
  userEmail: string;
  onClose: () => void;
  onUpdated: (profile: Profile) => void;
  onNotify: (variant: 'success' | 'error' | 'info', text: string) => void;
  onOpenLegal: (tab: LegalDocumentTab) => void;
}

interface PendingCheckout {
  plan_tier: 'pro' | 'business';
  checkout_url: string;
  preapproval_id: string;
  amount_ars: number;
}

export function PlansModal({
  open,
  profile,
  userEmail,
  onClose,
  onUpdated,
  onNotify,
  onOpenLegal,
}: PlansModalProps) {
  const [usdRate, setUsdRate] = useState<number>(profile.usd_to_ars_rate || 1200);
  const [payerEmail, setPayerEmail] = useState<string>(userEmail || profile.email || '');
  const [savingTier, setSavingTier] = useState<PlanTier | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState<PendingCheckout | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (open) {
      setUsdRate(profile.usd_to_ars_rate || 1200);
      setPayerEmail((prev) => prev || userEmail || profile.email || '');
    } else {
      setPendingCheckout(null);
      setCopiedLink(false);
    }
  }, [open, profile.usd_to_ars_rate, profile.email, userEmail]);

  if (!open) return null;

  const tiers: PlanTier[] = ['free', 'pro', 'business'];

  async function handleSelectPlan(tier: PlanTier) {
    setSavingTier(tier);
    setCopiedLink(false);
    try {
      if (tier === 'free') {
        const res = await api.updateSubscription({
          plan_tier: 'free',
          usd_to_ars_rate: usdRate > 0 ? usdRate : 1200,
        });
        setPendingCheckout(null);
        onUpdated(res.profile);
        onNotify('success', `Plan actualizado a ${PLAN_DEFINITIONS.free.name}.`);
        onClose();
        return;
      }

      const res = await api.createBillingSubscription({
        plan_tier: tier,
        payer_email: payerEmail.trim() || undefined,
        usd_to_ars_rate: usdRate > 0 ? usdRate : 1200,
      });

      setPendingCheckout({
        plan_tier: tier,
        checkout_url: res.checkout_url,
        preapproval_id: res.preapproval_id,
        amount_ars: res.amount_ars,
      });
      onNotify(
        'success',
        `Link de suscripción generado para ${PLAN_DEFINITIONS[tier].name} (${formatMoney(res.amount_ars, 'ARS')}/mes).`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiError ? err.message : 'No se pudo iniciar la suscripción.'
      );
    } finally {
      setSavingTier(null);
    }
  }

  async function handleCopyCheckoutUrl() {
    if (!pendingCheckout) return;
    try {
      await navigator.clipboard.writeText(pendingCheckout.checkout_url);
      setCopiedLink(true);
      onNotify('success', 'Link de Mercado Pago copiado para abrir en ventana de incógnito.');
      setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      onNotify('error', 'No pudimos copiar el link al portapapeles.');
    }
  }

  async function handleVerifyCheckout() {
    if (!pendingCheckout) return;
    setVerifying(true);
    try {
      const verify = await api.verifyBillingSubscription(pendingCheckout.preapproval_id);
      if (verify.activated) {
        const meRes = await api.me();
        onUpdated(meRes.profile);
        onNotify(
          'success',
          `¡Suscripción confirmada! Activaste el ${PLAN_DEFINITIONS[meRes.profile.plan_tier].name}.`
        );
        setPendingCheckout(null);
        onClose();
      } else {
        onNotify(
          'info',
          `Estado actual en Mercado Pago: "${verify.status}". Completá el pago en el link y volvé a verificar.`
        );
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiError ? err.message : 'No pudimos verificar el estado en Mercado Pago.'
      );
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plans-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 sm:rounded-xl sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 id="plans-modal-title" className="font-display text-xl font-bold text-slate-900">
              Planes simples pensados para tu oficio
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Valores anclados en USD y cobrados mensualmente en pesos argentinos (ARS) mediante
              Suscripciones de Mercado Pago.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de planes"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 sm:grid-cols-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <CreditCard className="h-4 w-4 text-emerald-700" />
              <span>Cotización USD → ARS:</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">1 USD =</span>
              <input
                type="number"
                min={1}
                step={10}
                value={usdRate}
                onChange={(e) => setUsdRate(Number(e.target.value) || 1200)}
                className="w-24 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-600"
              />
              <span className="text-xs font-medium text-slate-600">ARS</span>
            </div>
          </div>

          <div>
            <label
              htmlFor="mp-payer-email"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Email de cuenta Mercado Pago (para pruebas sandbox)
            </label>
            <input
              id="mp-payer-email"
              type="email"
              value={payerEmail}
              onChange={(e) => setPayerEmail(e.target.value)}
              placeholder="test_user_...@testuser.com"
              className="min-h-[36px] w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        {pendingCheckout && /^https:\/\//i.test(pendingCheckout.checkout_url) && (
          <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-emerald-950">
                  Suscripción lista para pagar —{' '}
                  {PLAN_DEFINITIONS[pendingCheckout.plan_tier].name} (
                  {formatMoney(pendingCheckout.amount_ars, 'ARS')}/mes)
                </h3>
                <p className="mt-0.5 font-mono text-xs text-emerald-800">
                  ID: {pendingCheckout.preapproval_id}
                </p>
              </div>
            </div>

            <div className="mt-2 break-all rounded-md border border-emerald-200 bg-white px-3 py-2 font-mono text-[11px] text-slate-700">
              {pendingCheckout.checkout_url}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <a
                href={pendingCheckout.checkout_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Ir a pagar en Mercado Pago</span>
              </a>

              <button
                type="button"
                onClick={handleCopyCheckoutUrl}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Link copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar link (para incógnito)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={verifying}
                onClick={handleVerifyCheckout}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${verifying ? 'animate-spin' : ''}`} />
                <span>{verifying ? 'Verificando...' : 'Ya pagué, verificar'}</span>
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {tiers.map((tier) => {
            const def = PLAN_DEFINITIONS[tier];
            const isCurrent = profile.plan_tier === tier;
            const arsMonthly = Math.max(15, Math.round(def.usdPrice * (usdRate || 1200)));

            return (
              <div
                key={tier}
                className={`flex flex-col justify-between rounded-xl border p-5 ${
                  tier === 'pro'
                    ? 'border-emerald-600 bg-emerald-50/30'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-slate-900">{def.name}</h3>
                    {isCurrent && (
                      <span className="text-xs font-semibold text-emerald-700">Plan actual</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">{def.audience}</p>

                  <div className="mt-4 border-b border-slate-200 pb-4">
                    {def.usdPrice === 0 ? (
                      <div className="font-display text-2xl font-bold tabular-nums text-slate-900">
                        $0 <span className="text-sm font-normal text-slate-500">/ mes</span>
                      </div>
                    ) : (
                      <div>
                        <div className="font-display text-2xl font-bold tabular-nums text-slate-900">
                          {formatMoney(arsMonthly, 'ARS')}{' '}
                          <span className="text-sm font-normal text-slate-500">/ mes</span>
                        </div>
                        <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
                          Referencia: ~{def.usdPrice} USD / mes
                        </p>
                      </div>
                    )}
                  </div>

                  <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                    {def.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6">
                  <button
                    type="button"
                    disabled={isCurrent || savingTier !== null}
                    onClick={() => handleSelectPlan(tier)}
                    className={`min-h-[44px] w-full rounded-lg px-4 text-sm font-semibold transition-colors ${
                      isCurrent
                        ? 'cursor-default border border-slate-200 bg-slate-100 text-slate-500'
                        : tier === 'pro'
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                    } disabled:opacity-60`}
                  >
                    {savingTier === tier
                      ? 'Generando link...'
                      : isCurrent
                        ? 'Plan activo'
                        : def.usdPrice === 0
                          ? 'Cambiar a Gratis'
                          : `Suscribirme a ${def.name}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Pagos procesados por Mercado Pago. Podés cancelar tu suscripción o volver al Plan
              Gratis en cualquier momento.
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="font-semibold text-slate-800 underline underline-offset-2 hover:text-emerald-700"
              >
                Términos y Condiciones
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="font-semibold text-slate-800 underline underline-offset-2 hover:text-emerald-700"
              >
                Política de Privacidad
              </button>
            </div>
          </div>
        </div>

        <p className="mt-3 text-center text-xs text-slate-500">
          Para probar en sandbox sin afectar tu sesión, copiá el link generado y abrilo en una
          ventana de incógnito iniciando sesión con tu usuario Comprador de prueba de Mercado Pago.
        </p>
      </div>
    </div>
  );
}
