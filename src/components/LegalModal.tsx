import { useEffect, useState } from 'react';
import { FileText, Mail, Scale, ShieldCheck, X } from 'lucide-react';

export type LegalDocumentTab = 'terms' | 'privacy';

export const SUPPORT_EMAIL = 'soporte@oficiopro.app';

interface LegalModalProps {
  open: boolean;
  initialTab?: LegalDocumentTab;
  onClose: () => void;
}

export function LegalModal({
  open,
  initialTab = 'terms',
  onClose,
}: LegalModalProps) {
  const [activeTab, setActiveTab] = useState<LegalDocumentTab>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/65 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-xl">
        <div className="border-b border-slate-200 bg-white px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Scale className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="legal-modal-title"
                  className="font-display text-lg font-bold text-slate-900 sm:text-xl"
                >
                  Información Legal — OficioPro
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Condiciones de uso del servicio y protección de datos personales · Vigente 2026
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ventana legal"
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Documentos legales"
            className="mt-4 flex rounded-lg border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'terms'}
              onClick={() => setActiveTab('terms')}
              className={`flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors sm:text-sm ${
                activeTab === 'terms'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="h-4 w-4 shrink-0" />
              <span>Términos y Condiciones</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'privacy'}
              onClick={() => setActiveTab('privacy')}
              className={`flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors sm:text-sm ${
                activeTab === 'privacy'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Política de Privacidad</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {activeTab === 'terms' ? <TermsContent /> : <PrivacyContent />}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-7">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Mail className="h-3.5 w-3.5 text-slate-500" />
            <span>
              Consultas legales o soporte:{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-800"
              >
                {SUPPORT_EMAIL}
              </a>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}

function TermsContent() {
  return (
    <article className="space-y-5 text-sm leading-relaxed text-slate-700">
      <section className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="font-display text-sm font-bold text-slate-900">
          1. Qué es Oficio Pro y alcance del servicio
        </h3>
        <p className="mt-1.5">
          <strong>Oficio Pro</strong> es una herramienta digital de gestión de presupuestos, listas
          de materiales, catálogo de trabajos recurrentes y seguimiento de cobros diseñada para
          trabajadores de oficios, técnicos independientes, cuadrillas y prestadores de servicios
          (como electricidad, plomería, gas, climatización, albañilería y mantenimiento general).
        </p>
        <p className="mt-2">
          Al crear una cuenta o utilizar la plataforma, aceptás estos Términos y Condiciones.
          Oficio Pro funciona exclusivamente como software de apoyo administrativo y generación de
          documentos comerciales en PDF/Excel: no constituye asesoramiento contable, impositivo ni
          legal, ni reemplaza la facturación electrónica oficial ante los organismos tributarios
          correspondientes.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold text-slate-900">
          2. Registro y uso de la cuenta
        </h3>
        <p>
          Para operar en la plataforma debés registrarte con una dirección de correo electrónico
          válida y mantener la confidencialidad de tu contraseña. Sos responsable de toda actividad
          realizada desde tu cuenta y de mantener actualizados tus datos comerciales de emisor.
        </p>
      </section>

      <section className="space-y-2.5">
        <h3 className="font-display text-sm font-bold text-slate-900">
          3. Planes disponibles y diferencias del servicio
        </h3>
        <p>
          Oficio Pro ofrece tres modalidades de uso con características diferenciadas según las
          necesidades de tu actividad:
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-3.5">
            <div className="font-display text-sm font-bold text-slate-900">Plan Gratis</div>
            <p className="mt-1 text-xs text-slate-600">
              Sin costo mensual. Incluye un límite de hasta <strong>5 presupuestos por mes</strong>{' '}
              y hasta 5 ítems de materiales por presupuesto, carga manual, estado en borrador y
              descarga de PDF con marca de agua discreta de OficioPro.
            </p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5">
            <div className="font-display text-sm font-bold text-slate-900">Plan Pro</div>
            <p className="mt-1 text-xs text-slate-600">
              Suscripción mensual paga. Presupuestos y materiales ilimitados, PDF sin marca de agua
              y con tu propio logo, catálogo de trabajos recurrentes con autocompletado, envío
              directo por WhatsApp, duplicación, seguimiento de estados y resumen de números.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5">
            <div className="font-display text-sm font-bold text-slate-900">Plan Negocio</div>
            <p className="mt-1 text-xs text-slate-600">
              Suscripción mensual paga. Incluye todo lo del Plan Pro más métricas mensuales
              completas (presupuestado, aprobado, cobrado y pendiente), control de señas/anticipos,
              análisis de costo de materiales vs. ganancia neta y exportación en CSV/Excel.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold text-slate-900">
          4. Pagos, suscripciones recurrentes y cancelación
        </h3>
        <p>
          Los planes pagos (<strong>Plan Pro</strong> y <strong>Plan Negocio</strong>) tienen un
          valor de referencia en dólares estadounidenses (USD) y se cobran mensualmente en pesos
          argentinos (ARS) según la cotización vigente al momento de iniciar la suscripción.
        </p>
        <p>
          Todos los pagos y suscripciones recurrentes se procesan de manera segura a través de{' '}
          <strong>Mercado Pago</strong>. Oficio Pro no almacena números completos de tarjetas de
          crédito, débito ni credenciales bancarias de los usuarios.
        </p>
        <p>
          <strong>Cancelación en cualquier momento:</strong> Podés cancelar tu suscripción o
          cambiar al Plan Gratis en cualquier momento, sin plazos mínimos de permanencia ni
          penalidades, directamente desde la sección de Planes de la aplicación o desde tu cuenta
          de Mercado Pago. Al cancelar, se detendrán los débitos automáticos futuros.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold text-slate-900">
          5. Responsabilidad sobre precios, impuestos (IVA) y presupuestos emitidos
        </h3>
        <p>
          El usuario es el único y exclusivo responsable por la confección, exactitud, alcance y
          validez de cada presupuesto emitido a sus clientes, incluyendo:
        </p>
        <ul className="list-disc space-y-1 pl-5 text-slate-700">
          <li>
            La definición de precios unitarios, descuentos, honorarios de mano de obra, costos de
            materiales y montos de señas o anticipos.
          </li>
          <li>
            La correcta aplicación o exclusión de impuestos y tributos aplicables a su condición
            fiscal (como el <strong>IVA 21%</strong>, ingresos brutos o régimen de monotributo).
          </li>
          <li>
            El cumplimiento comercial, técnico y legal de los trabajos acordados con sus clientes a
            partir de los documentos generados en Oficio Pro.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold text-slate-900">
          6. Disponibilidad, modificaciones y jurisdicción
        </h3>
        <p>
          Trabajamos para mantener la plataforma disponible y segura de forma continua, aunque
          pueden existir interrupciones programadas por mantenimiento o causas de fuerza mayor.
          Podemos actualizar estos Términos y Condiciones informándolo dentro de la aplicación.
          Para cualquier divergencia, será de aplicación la legislación vigente de la República
          Argentina.
        </p>
      </section>
    </article>
  );
}

function PrivacyContent() {
  return (
    <article className="space-y-5 text-sm leading-relaxed text-slate-700">
      <section className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="font-display text-sm font-bold text-slate-900">
          1. Compromiso de privacidad y marco legal (Ley 25.326)
        </h3>
        <p className="mt-1.5">
          En <strong>Oficio Pro</strong> respetamos la privacidad de tu información comercial y la
          de tus clientes. El tratamiento de los datos personales se realiza en cumplimiento de la{' '}
          <strong>Ley N.º 25.326 de Protección de Datos Personales</strong> de la República
          Argentina, su decreto reglamentario y las disposiciones de la Agencia de Acceso a la
          Información Pública (AAIP).
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold text-slate-900">
          2. Qué datos recopilamos
        </h3>
        <p>
          Recopilamos únicamente los datos necesarios para que puedas operar tu espacio de trabajo
          y emitir presupuestos profesionales:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Datos de registro y contacto:</strong> nombre y apellido, correo electrónico y
            contraseña (resguardada de forma cifrada).
          </li>
          <li>
            <strong>Datos comerciales del perfil:</strong> nombre comercial o empresa, oficio o
            especialidad, CUIT/DNI, teléfono o WhatsApp, dirección, zona de cobertura, alias/CBU/CVU
            para cobros, logo cargado y configuración por defecto de presupuestos.
          </li>
          <li>
            <strong>Catálogo y presupuestos cargados:</strong> trabajos recurrentes, precios
            sugeridos, listas de materiales, montos, señas e información de los clientes que cargás
            en tus presupuestos (nombre, teléfono, dirección y zona).
          </li>
          <li>
            <strong>Referencias de suscripción:</strong> identificador y estado de tu suscripción en
            Mercado Pago (sin almacenar datos de tarjetas ni cuentas bancarias).
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold text-slate-900">
          3. Almacenamiento seguro y finalidad de uso (Supabase)
        </h3>
        <p>
          Toda tu información se almacena de forma segura en infraestructura en la nube mediante{' '}
          <strong>Supabase</strong>, con cifrado en tránsito (HTTPS/TLS), almacenamiento protegido,
          control de sesiones mediante cookies seguras y aislamiento de datos por usuario para que
          solo vos puedas acceder a tu información.
        </p>
        <p>
          Utilizamos estos datos <strong>únicamente para prestar el servicio</strong> de Oficio Pro:
          autenticar tu sesión, guardar tus presupuestos y catálogo, generar tus archivos PDF o
          planillas y gestionar tu suscripción.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold text-slate-900">
          4. No venta ni cesión de datos a terceros
        </h3>
        <p>
          Oficio Pro <strong>no vende, alquila ni cede a terceros</strong> tus datos personales,
          precios, presupuestos ni la información de tus clientes bajo ningún concepto comercial o
          publicitario. Solo interactúan proveedores de infraestructura esenciales para la
          prestación técnica del servicio (Supabase para base de datos y autenticación, y Mercado
          Pago exclusivamente cuando iniciás una suscripción paga).
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-sm font-bold text-slate-900">
          5. Derechos de acceso, rectificación y eliminación (Ley 25.326)
        </h3>
        <p>
          Conforme a la Ley N.º 25.326, como titular de los datos tenés derecho a ejercer en
          cualquier momento el <strong>acceso, rectificación, actualización o eliminación
          definitiva</strong> de tu cuenta y de toda la información asociada (perfil, catálogo y
          presupuestos).
        </p>
        <p>
          Podés modificar tus datos comerciales directamente desde la sección <em>Ajustes</em> de
          la app, o solicitar el acceso, rectificación o borrado definitivo de tu cuenta escribiendo
          desde tu correo registrado a{' '}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-800"
          >
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
        <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a los
          mismos en forma gratuita a intervalos no inferiores a seis meses, salvo que se acredite
          un interés legítimo al efecto conforme lo establecido en el artículo 14, inciso 3 de la
          Ley N.º 25.326. La Agencia de Acceso a la Información Pública, órgano de control de la Ley
          N.º 25.326, tiene la atribución de atender las denuncias y reclamos que se interpongan con
          relación al incumplimiento de las normas sobre protección de datos personales.
        </p>
      </section>
    </article>
  );
}