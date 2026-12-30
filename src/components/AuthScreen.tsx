import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Hammer, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { api, ApiError, setAuthToken } from '../lib/api';
import type { AuthUser, Profile } from '../types/budget';
import type { LegalDocumentTab } from './LegalModal';

interface AuthScreenProps {
  mode: 'login' | 'register';
  onSwitchMode: (mode: 'login' | 'register') => void;
  onAuthenticated: (data: { user: AuthUser; profile: Profile }) => void;
  onNotify: (variant: 'success' | 'error' | 'info', text: string) => void;
  onOpenLegal: (tab: LegalDocumentTab) => void;
  onBackToLanding?: () => void;
}

export function AuthScreen({
  mode,
  onSwitchMode,
  onAuthenticated,
  onNotify,
  onOpenLegal,
  onBackToLanding,
}: AuthScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [tradeSpecialty, setTradeSpecialty] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await api.register({
          email,
          password,
          full_name: fullName,
          trade_specialty: tradeSpecialty,
        });
        if (res.requires_email_confirmation || !res.user || !res.profile) {
          const msg =
            res.message ||
            'Revisá tu correo electrónico para confirmar la cuenta antes de iniciar sesión.';
          setInfoMsg(msg);
          onNotify('info', msg);
          onSwitchMode('login');
          return;
        }
        if (res.token) setAuthToken(res.token);
        onNotify('success', 'Cuenta creada. Tu espacio de trabajo está listo.');
        onAuthenticated({ user: res.user, profile: res.profile });
      } else {
        const res = await api.login({ email, password });
        if (!res.user || !res.profile) {
          throw new Error('No pudimos obtener tu perfil.');
        }
        if (res.token) setAuthToken(res.token);
        onNotify('success', 'Sesión iniciada correctamente.');
        onAuthenticated({ user: res.user, profile: res.profile });
      }
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'No pudimos completar la autenticación.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 lg:grid-cols-12">
        <div className="flex flex-col justify-between bg-slate-900 px-6 py-8 text-white sm:px-10 lg:col-span-6 lg:py-12">
          <div>
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBackToLanding}
                className="flex items-center gap-2.5 text-left"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
                  <Hammer className="h-5 w-5" />
                </div>
                <span className="font-display text-xl font-bold tracking-tight">OficioPro</span>
              </button>
              {onBackToLanding && (
                <button
                  type="button"
                  onClick={onBackToLanding}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 transition-colors hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Volver al inicio</span>
                </button>
              )}
            </div>

            <div className="mt-8 space-y-4">
              <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Presupuestos claros, lista de materiales y cobros ordenados desde la obra.
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-slate-300">
                Pensado para electricistas, plomeros, gasistas, instaladores y técnicos que
                necesitan cotizar rápido y enviar PDFs prolijos por WhatsApp.
              </p>
            </div>

            <div className="mt-6 overflow-hidden rounded-xl border border-slate-800 bg-slate-800/60">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/trades_workshop_hero_1795485478300.jpg"
                  alt="Mesa de trabajo de oficio con planos, herramientas e instrumental"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="aspect-[4/3] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[4/3] w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 p-6 text-center">
                  <Hammer className="mb-3 h-10 w-10 text-emerald-400" />
                  <p className="text-sm font-medium text-slate-200">
                    Herramienta de presupuestos para oficios
                  </p>
                </div>
              )}
            </div>
          </div>

          <ul className="mt-8 grid grid-cols-1 gap-2.5 text-xs text-slate-300 sm:grid-cols-2">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>PDF profesional + Lista de materiales</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Catálogo de trabajos recurrentes</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Control de señas y margen mensual</span>
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Datos privados por usuario</span>
            </li>
          </ul>
        </div>

        <div className="flex flex-col justify-between px-5 py-8 sm:px-10 lg:col-span-6 lg:px-14">
          <div className="my-auto mx-auto w-full max-w-md py-4">
            <div className="mb-6 flex rounded-lg border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setInfoMsg('');
                  onSwitchMode('login');
                }}
                className={`min-h-[40px] flex-1 rounded-md px-3 text-sm font-medium transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setInfoMsg('');
                  onSwitchMode('register');
                }}
                className={`min-h-[40px] flex-1 rounded-md px-3 text-sm font-medium transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Crear cuenta
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-xl font-bold text-slate-900">
                {mode === 'login' ? 'Entrá a tu panel' : 'Empezá gratis en 1 minuto'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {mode === 'login'
                  ? 'Accedé a tus presupuestos, catálogo y materiales.'
                  : 'Cargá tus datos y armá tu primer presupuesto al instante.'}
              </p>

              {errorMsg && (
                <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
                  {infoMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {mode === 'register' && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-slate-700">
                        Nombre o Razón Social
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Ej: Juan Pérez / Electricidad JP"
                          className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-slate-700">
                        Rubro / Especialidad (opcional)
                      </label>
                      <input
                        type="text"
                        value={tradeSpecialty}
                        onChange={(e) => setTradeSpecialty(e.target.value)}
                        placeholder="Ej: Electricista matriculado, Plomería y gas"
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu@correo.com"
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? 'Procesando...'
                      : mode === 'login'
                        ? 'Ingresar al panel'
                        : 'Crear mi cuenta gratis'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <p className="pt-1 text-center text-xs leading-relaxed text-slate-500">
                  Al {mode === 'login' ? 'iniciar sesión' : 'crear tu cuenta'}, aceptás los{' '}
                  <button
                    type="button"
                    onClick={() => onOpenLegal('terms')}
                    className="font-semibold text-slate-700 underline underline-offset-2 hover:text-emerald-700"
                  >
                    Términos y Condiciones
                  </button>{' '}
                  y la{' '}
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className="font-semibold text-slate-700 underline underline-offset-2 hover:text-emerald-700"
                  >
                    Política de Privacidad
                  </button>
                  .
                </p>
              </form>
            </div>
          </div>

          <footer className="mx-auto mt-6 flex w-full max-w-md flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-200 pt-4 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} OficioPro</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900"
              >
                Términos y Condiciones
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900"
              >
                Política de Privacidad
              </button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
