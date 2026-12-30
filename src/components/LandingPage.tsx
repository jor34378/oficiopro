import { useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  Globe,
  Hammer,
  LogIn,
  MapPin,
  Menu,
  Play,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { LegalDocumentTab } from './LegalModal';

/* ============================================================================
   CONFIGURACIÓN EDITABLE DE LA PORTADA
   Reemplazá estos placeholders antes de publicar en producción
   (también podés definir VITE_WHATSAPP_NUMBER en tus variables de entorno).
   ============================================================================ */
export const LANDING_CONFIG = {
  // Número de WhatsApp en formato internacional sin "+" ni espacios (ej: '5491123456789')
  whatsappNumber:
    (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined)?.trim() || '54911XXXXXXXX',

  // Link a un PDF real de ejemplo (ej: 'https://tudominio.com/ejemplo-presupuesto.pdf').
  // Si queda en '#ejemplo-pdf' o vacío, abre la vista previa A4 integrada en la página.
  samplePdfUrl: '#ejemplo-pdf',

  // OPCIONAL: pegá aquí el "src" del iframe de Google Maps ("Insertar un mapa")
  // Ejemplo: 'https://www.google.com/maps/embed?pb=!1m18!...'
  googleMapsEmbedUrl: '',

  // Etiqueta y coordenadas de muestra mientras no haya iframe real cargado
  googleMapsLabel: 'Mapa de Google embebido (opcional)',
  googleMapsCoords: '-34.6037, -58.3816 · Caballito, CABA (ejemplo editable)',
};

const WA_MESSAGES = {
  header: 'Hola! Quiero consultar por Oficio Pro y el Pack Despegue ($70.000).',
  pack: 'Hola! Me interesa el Pack Despegue ($70.000 pago único: página web + Google Business Profile + 1.er mes de Oficio Pro). Mi oficio y zona son: ',
  pro: 'Hola! Quiero info para activar el Plan Pro de Oficio Pro ($30.000/mes).',
  business: 'Hola! Quiero consultar por el Plan Business de Oficio Pro ($70.000/mes hasta 3 técnicos).',
  footer: 'Hola! Te escribo desde la web de Oficio Pro para hacer una consulta.',
} as const;

/* ============================================================================
   CASOS REALES (editable y listo para sumar 1 o 2 colegas más sin tocar el layout)
   - Si un cliente pide anonimato, activá hideSensitiveDetails: true para ocultar
     captura, dominio exacto y localidad puntual (respetando el nombre acordado).
   - Para mostrar una captura real autorizada, cargá la ruta en screenshotUrl.
   ============================================================================ */
export interface CaseStudyItem {
  id: string;
  commercialName: string;
  trade: string;
  location: string;
  websiteLabel?: string;
  websiteHref?: string;
  mapsRating?: string;
  mapsReviewsCount?: number;
  screenshotUrl?: string;
  screenshotAlt?: string;
  hideSensitiveDetails?: boolean;
  beforeText: string;
  afterText: string;
  results: string[];
}

export const CASE_STUDIES: CaseStudyItem[] = [
  {
    id: 'servicios-electricos-ivan',
    commercialName: 'Servicios Eléctricos Iván',
    trade: 'Electricidad domiciliaria y comercial',
    location: 'San Martín, GBA',
    websiteLabel: 'servicioselectricosivan.com.ar',
    websiteHref: 'https://servicioselectricosivan.com.ar',
    mapsRating: '5.0',
    mapsReviewsCount: 8,
    screenshotUrl: '', // Placeholder: pegá aquí una captura autorizada (ej: '/casos/ivan-maps.png') si querés mostrar imagen real
    screenshotAlt: 'Ficha en Google Maps y página web de Servicios Eléctricos Iván',
    hideSensitiveDetails: false,
    beforeText:
      'Armaba presupuestos sueltos por mensaje al terminar el día y dependía casi solo del boca a boca para conseguir consultas nuevas.',
    afterText:
      'Hoy tiene presencia local en Google Maps, página web propia para compartir por WhatsApp y presupuestos prolijos en PDF con agenda desde el celular.',
    results: [
      'Ficha activa en Google Maps (5.0 ★, 8 reseñas) con botón directo al sitio web',
      'Página web propia en servicioselectricosivan.com.ar',
      'Conectado con Oficio Pro para cotizar en PDF y agendar visitas por WhatsApp',
    ],
  },
  /* Plantilla lista para sumar un 2.º o 3.º caso sin romper la grilla:
  {
    id: 'colega-higiene-seguridad',
    commercialName: 'Consultora HyS (nombre comercial acordado)',
    trade: 'Higiene y Seguridad Laboral',
    location: 'Zona Norte, GBA',
    websiteLabel: '',
    websiteHref: '',
    mapsRating: '5.0',
    mapsReviewsCount: 5,
    screenshotUrl: '',
    hideSensitiveDetails: true,
    beforeText: 'Enviaba cotizaciones en Word y perdía tiempo editando cada archivo a mano.',
    afterText: 'Centralizó sus presupuestos con razón social, CUIT del cliente y agenda ordenada.',
    results: [
      'Ficha de Google Business Profile ordenada por zona y rubro',
      'Página web de contacto para consorcios y pymes',
      'Presupuestos con razón social y descuentos desde WhatsApp',
    ],
  },
  */
];

type WaCtaKey = keyof typeof WA_MESSAGES;

function buildWhatsAppHref(key: WaCtaKey): string {
  const digits = LANDING_CONFIG.whatsappNumber.replace(/[^\d]/g, '');
  const phone = digits.length >= 8 ? digits : '5491100000000';
  return `https://wa.me/${phone}?text=${encodeURIComponent(WA_MESSAGES[key])}`;
}

function WhatsAppIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.5 0 .16 5.33.16 11.9c0 2.1.55 4.14 1.6 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.26c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.14 1.03 7.01 2.9a9.83 9.83 0 0 1 2.9 7.01c0 5.46-4.45 9.89-9.9 9.89Zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z" />
    </svg>
  );
}

interface DemoProfile {
  dur: string;
  transcript: string;
  issuer: string;
  issuerSub: string;
  number: string;
  client: string;
  doc: string;
  itemLabel: string;
  subtotal: string;
  discountLabel: string;
  discount: string;
  total: string;
  payment: string;
}

const DEMO_PROFILES: Record<'persona' | 'empresa', DemoProfile> = {
  persona: {
    dur: '0:14',
    transcript:
      '“Presupuesto para Juan Pérez en Caballito, DNI 32.450.118. Cambio de 4 térmicas y tablero principal, $180.000 de mano de obra, hacele $20.000 de descuento por pago en efectivo. Agendame la visita el martes a las 10.”',
    issuer: 'Martín Gómez · Electricidad',
    issuerSub: 'Matrícula profesional · CABA y GBA',
    number: '#0042',
    client: 'Juan Pérez',
    doc: 'DNI 32.450.118',
    itemLabel: 'Cambio de 4 térmicas + tablero principal',
    subtotal: '$180.000',
    discountLabel: 'Descuento fijo aplicado',
    discount: '- $20.000',
    total: '$160.000',
    payment: '50% al confirmar · Alias: MARTIN.ELEC.MP',
  },
  empresa: {
    dur: '0:18',
    transcript:
      '“Presupuesto para Consorcio Av. Rivadavia 4820, CUIT 30-71458290-9. Relevamiento anual de Higiene y Seguridad e informe de puesta a tierra, $350.000, aplicá 10% de descuento por abono. Agendá inspección el jueves a las 9.”',
    issuer: 'Seguridad Laboral Sur S.R.L.',
    issuerSub: 'Consultora en Higiene y Seguridad · CUIT 30-71900211-4',
    number: '#0118',
    client: 'Consorcio Av. Rivadavia 4820',
    doc: 'CUIT 30-71458290-9',
    itemLabel: 'Relevamiento HyS + informe puesta a tierra',
    subtotal: '$350.000',
    discountLabel: 'Descuento (10%)',
    discount: '- $35.000',
    total: '$315.000',
    payment: 'Transferencia a 10 días · Alias: SEGSUR.SRL.BANCO',
  },
};

const FAQ_ITEMS = [
  {
    q: '¿Cuánto tarda en aparecer mi perfil en Google y cómo funcionan las reseñas?',
    a: 'Google suele verificar y mostrar un perfil nuevo o actualizado en un plazo de entre algunos días y 2 a 4 semanas, según el método de validación que pida para tu rubro y zona. Nosotros dejamos la ficha completa y prolija, y te pasamos el link directo para pedirles reseñas reales a tus clientes después de cada trabajo: las reseñas constantes son lo que más ayuda a ganar visibilidad. No prometemos “primer puesto garantizado” porque el orden depende exclusivamente de Google.',
  },
  {
    q: '¿Necesito comprar un dominio .com.ar en NIC Argentina?',
    a: 'No es obligatorio para arrancar: podemos publicar tu página web en una dirección lista para compartir desde el día uno. Si preferís tu propio dominio .com.ar (por ejemplo tunombre.com.ar), te guiamos para registrarlo a tu nombre en NIC Argentina (con el arancel oficial anual de NIC) y lo vinculamos a tu web para que siempre seas el titular.',
  },
  {
    q: '¿Hay contrato o permanencia? ¿Qué pasa si al mes 2 no quiero seguir pagando?',
    a: 'Cero ataduras. Tu página web de contacto y tu perfil de Google Business Profile quedan para vos. En el mes 2 elegís si pasás al plan Free ($0, con 5 presupuestos web y 3 por WhatsApp por mes), seguís en Pro ($30.000/mes) o Business ($70.000/mes), o cancelás sin penalidades.',
  },
  {
    q: '¿Puedo usar mi nombre comercial o razón social en los presupuestos?',
    a: 'Sí. El encabezado es flexible: podés figurar como profesional independiente (persona física) o con el nombre de tu empresa / razón social, sumar el DNI o CUIT de tu cliente y aplicar descuentos fijos ($) o porcentuales (%) cuando lo necesites.',
  },
  {
    q: '¿Oficio Pro emite facturas oficiales de ARCA?',
    a: 'Todavía no. Hoy Oficio Pro genera presupuestos y comprobantes no fiscales en PDF. La facturación fiscal conectada con ARCA está planificada para Fase 2.',
  },
];

const AUDIO_BARS = [8, 16, 11, 20, 14, 9, 18, 22, 12, 15, 19, 10, 17, 13, 8, 15, 11, 18];

interface LandingPageProps {
  onGoToAuth: (mode: 'login' | 'register') => void;
  onOpenLegal: (tab: LegalDocumentTab) => void;
}

export function LandingPage({ onGoToAuth, onOpenLegal }: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoMode, setDemoMode] = useState<'persona' | 'empresa'>('persona');
  const [showMapPreview, setShowMapPreview] = useState(true);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  const demo = DEMO_PROFILES[demoMode];
  const hasRealMapEmbed =
    LANDING_CONFIG.googleMapsEmbedUrl.trim().startsWith('https://');

  function handleOpenSamplePdf() {
    const customUrl = LANDING_CONFIG.samplePdfUrl.trim();
    if (customUrl && customUrl !== '#ejemplo-pdf') {
      const a = document.createElement('a');
      a.href = customUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }
    setPdfModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* ================= TOP BAR ================= */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a
            href="#inicio"
            className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap font-display text-lg font-extrabold tracking-tight text-slate-900"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Hammer className="h-4 w-4" />
            </span>
            <span>OficioPro</span>
          </a>

          <nav
            className="hidden items-center gap-6 md:flex lg:gap-7"
            aria-label="Navegación principal"
          >
            <a
              href="#beneficios"
              className="whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              Beneficios
            </a>
            <a
              href="#pack-despegue"
              className="whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              Pack Despegue
            </a>
            <a
              href="#caso-real"
              className="whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              Caso real
            </a>
            <a
              href="#planes"
              className="whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              Planes
            </a>
            <a
              href="#preguntas"
              className="whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              Preguntas
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => onGoToAuth('login')}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-900 hover:bg-slate-50"
            >
              <LogIn className="h-4 w-4 shrink-0" />
              <span>Ingresar</span>
            </button>

            <a
              href={buildWhatsAppHref('header')}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 lg:inline-flex"
            >
              <WhatsAppIcon className="h-4 w-4 shrink-0" />
              <span>Hablar por WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 pb-5 pt-3 md:hidden">
            <nav className="flex flex-col" aria-label="Navegación móvil">
              {[
                { href: '#beneficios', label: 'Beneficios' },
                { href: '#pack-despegue', label: 'Pack Despegue ($70.000)' },
                { href: '#pagina-web', label: 'Qué incluye tu página web' },
                { href: '#caso-real', label: 'Caso real' },
                { href: '#planes', label: 'Planes' },
                { href: '#preguntas', label: 'Preguntas frecuentes' },
                { href: '#terminos', label: 'Alcance y condiciones' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="border-b border-slate-100 py-3 text-sm font-medium text-slate-800"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onGoToAuth('register');
                }}
                className="flex min-h-[44px] w-full items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900"
              >
                Crear cuenta gratis
              </button>
              <a
                href={buildWhatsAppHref('pack')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white"
              >
                <WhatsAppIcon className="h-4 w-4 shrink-0" />
                <span>Pedir Pack Despegue</span>
              </a>
            </div>
          </div>
        )}
      </header>

      <main id="inicio" className="scroll-mt-20">
        {/* ================= 1. HERO ================= */}
        <section className="bg-gradient-to-b from-slate-50 to-white pb-16 pt-10 sm:pb-20 sm:pt-14 lg:pb-24 lg:pt-16">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="lg:col-span-6 lg:pt-1">
              {/* Badge moderno del Pack Despegue */}
              <div
                className="mb-6 inline-flex max-w-full flex-col gap-1 rounded-2xl border border-emerald-200/90 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white px-4 py-2.5 shadow-xs sm:inline-flex"
                role="note"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold tracking-wide text-emerald-800 uppercase">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>Pack Despegue</span>
                  </span>
                  <span className="h-3.5 w-px bg-emerald-200" aria-hidden="true" />
                  <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700">
                    $70.000 ARS pago único
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-700">
                  Página web de contacto + Google Business Profile + 1.er mes de Oficio Pro
                </p>
              </div>

              <h1 className="font-display text-[clamp(2.15rem,4.2vw,3.4rem)] font-extrabold leading-[1.08] tracking-tight text-slate-900">
                Presupuestos prolijos por WhatsApp y tu oficio visible en Google.
              </h1>

              <p className="mt-5 max-w-[54ch] text-base leading-relaxed text-slate-600 sm:text-lg">
                Mandás un audio después de ver el trabajo y en segundos tenés un presupuesto en
                PDF listo para enviar. Pensado para electricistas, plomeros, gasistas, técnicos en
                refrigeración, Higiene y Seguridad, mantenimiento y consultores en Argentina.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <a
                  href={buildWhatsAppHref('pack')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 sm:text-base"
                >
                  <WhatsAppIcon className="h-4 w-4 shrink-0" />
                  <span>Quiero el Pack Despegue</span>
                </a>

                <button
                  type="button"
                  onClick={() => onGoToAuth('register')}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-900 transition-colors hover:border-slate-900 hover:bg-slate-50 sm:text-base"
                >
                  <span>Crear cuenta gratis</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200 pt-5 text-sm text-slate-500">
                <span>Sin permanencia</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <button
                  type="button"
                  onClick={handleOpenSamplePdf}
                  className="font-semibold text-emerald-700 underline underline-offset-4 hover:text-emerald-800"
                >
                  Ver ejemplo de PDF real
                </button>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onGoToAuth('login')}
                  className="font-medium text-slate-700 underline underline-offset-4 hover:text-slate-900"
                >
                  Ya tengo cuenta
                </button>
              </div>
            </div>

            {/* Interactive Audio -> PDF Preview */}
            <aside
              className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-xs lg:col-span-6"
              aria-label="Demostración interactiva de audio a PDF"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3.5 sm:px-5">
                <span className="text-xs font-bold tracking-wide text-slate-600 uppercase">
                  Así se arma tu presupuesto
                </span>
                <div
                  className="inline-flex overflow-hidden rounded-md border border-slate-300 bg-white"
                  role="group"
                  aria-label="Cambiar tipo de emisor"
                >
                  <button
                    type="button"
                    aria-pressed={demoMode === 'persona'}
                    onClick={() => setDemoMode('persona')}
                    className={`min-h-[34px] whitespace-nowrap px-3 text-xs font-semibold transition-colors ${
                      demoMode === 'persona'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Persona física
                  </button>
                  <button
                    type="button"
                    aria-pressed={demoMode === 'empresa'}
                    onClick={() => setDemoMode('empresa')}
                    className={`min-h-[34px] whitespace-nowrap px-3 text-xs font-semibold transition-colors ${
                      demoMode === 'empresa'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Empresa / SRL
                  </button>
                </div>
              </div>

              <div className="space-y-4 p-4 sm:p-5">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="mb-2 flex items-center justify-between text-xs font-bold text-emerald-950">
                    <span>Audio enviado por WhatsApp</span>
                    <span className="font-mono tabular-nums">{demo.dur}</span>
                  </div>
                  <div className="mb-2.5 flex items-center gap-2.5" aria-hidden="true">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white">
                      <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                    </span>
                    <div className="flex h-5 flex-1 items-center gap-1">
                      {AUDIO_BARS.map((h, i) => (
                        <span
                          key={i}
                          className="w-0.5 rounded-full bg-emerald-700/75"
                          style={{ height: `${h}px` }}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-800">{demo.transcript}</p>
                </div>

                <div className="rounded-xl border border-slate-300 bg-white p-4">
                  <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                    <div>
                      <div className="font-display text-sm font-extrabold text-slate-900">
                        {demo.issuer}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">{demo.issuerSub}</div>
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      <div>Presupuesto</div>
                      <strong className="font-mono text-sm text-slate-900">{demo.number}</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 py-2.5 text-xs text-slate-600">
                    <span>
                      Cliente: <strong className="text-slate-900">{demo.client}</strong>
                    </span>
                    <span className="font-mono tabular-nums text-slate-700">{demo.doc}</span>
                  </div>

                  <div className="space-y-1.5 border-b border-slate-200 py-2.5 text-xs">
                    <div className="flex justify-between gap-3 text-slate-800">
                      <span>{demo.itemLabel}</span>
                      <span className="font-mono tabular-nums">{demo.subtotal}</span>
                    </div>
                    <div className="flex justify-between gap-3 font-semibold text-emerald-700">
                      <span>{demo.discountLabel}</span>
                      <span className="font-mono tabular-nums">{demo.discount}</span>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between pt-2.5 font-display text-base font-extrabold text-slate-900">
                    <span>Total final</span>
                    <span className="font-mono tabular-nums">{demo.total}</span>
                  </div>

                  <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    <strong className="text-slate-900">Cobro y transferencia: </strong>
                    <span>{demo.payment}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500 sm:px-5">
                <span>Visita agendada en Google Calendar</span>
                <button
                  type="button"
                  onClick={handleOpenSamplePdf}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-emerald-700 underline underline-offset-4 hover:text-emerald-800"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span>Abrir PDF completo</span>
                </button>
              </div>
            </aside>
          </div>
        </section>

        {/* ================= 2. BENEFICIOS ================= */}
        <section
          id="beneficios"
          className="scroll-mt-20 border-t border-slate-200 bg-slate-50 py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Por qué cotizar mejor
              </p>
              <h2 className="mt-2 font-display text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold leading-tight tracking-tight text-slate-900">
                Respondés antes que la competencia y pasás un presupuesto que da confianza.
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-slate-600">
                Cuando el cliente pide precio, el que manda un documento claro primero suele cerrar
                el trabajo. Oficio Pro transforma lo que ya hacés por WhatsApp en un PDF prolijo sin
                perder la noche en la computadora.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-12">
              <article className="flex flex-col justify-between gap-5 rounded-xl border border-slate-200 bg-white p-7 md:col-span-7">
                <div>
                  <div className="font-mono text-xs font-semibold text-emerald-700">01</div>
                  <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                    De audio de WhatsApp a PDF prolijo en segundos
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                    Contás el trabajo como si le hablaras a un colega. El sistema ordena los ítems,
                    calcula subtotal, descuentos y total, y te devuelve un PDF A4 con tu encabezado
                    y tus datos de cobro destacados.
                  </p>
                </div>
                <ul className="grid grid-cols-1 gap-2.5 border-t border-slate-200 pt-4 text-sm text-slate-800 sm:grid-cols-2">
                  {[
                    'DNI o CUIT del cliente opcional',
                    'Descuento fijo ($) o porcentual (%)',
                    'Persona física o empresa / razón social',
                    'Alias y condiciones de pago bien visibles',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>

              <article className="rounded-xl border border-slate-200 bg-white p-7 md:col-span-5">
                <div className="font-mono text-xs font-semibold text-emerald-700">02</div>
                <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                  Agenda ordenada sin papelitos
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                  En el mismo mensaje podés pedir que agende la visita o el inicio de obra en tu
                  calendario. Menos olvidos, menos idas y vueltas por horarios y todos tus clientes
                  en un solo historial.
                </p>
              </article>

              <article className="rounded-xl border border-slate-200 bg-white p-7 md:col-span-5">
                <div className="font-mono text-xs font-semibold text-emerald-700">03</div>
                <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                  Ahorrás horas todas las semanas
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                  Terminás la visita, mandás un audio desde la camioneta o el colectivo y te
                  olvidás. No hace falta abrir Excel ni volver a redactar lo mismo a las diez de la
                  noche.
                </p>
              </article>

              <article className="rounded-xl border border-slate-200 bg-white p-7 md:col-span-7">
                <div className="font-mono text-xs font-semibold text-emerald-700">04</div>
                <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                  Imagen formal para particulares, consorcios y empresas
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                  Un presupuesto numerado, con detalle claro de mano de obra, materiales, validez y
                  condiciones de pago te diferencia de un mensaje suelto en chat y te abre la puerta
                  a clientes más grandes: administraciones, locales y pymes que exigen documentación
                  ordenada.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ================= 3. PACK DESPEGUE ================= */}
        <section
          id="pack-despegue"
          className="scroll-mt-20 border-t border-slate-200 bg-white py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Promoción lanzamiento
              </p>
              <h2 className="mt-2 font-display text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold leading-tight tracking-tight text-slate-900">
                Pack Despegue: salís a la cancha con todo armado por un único pago.
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-slate-600">
                En lugar de pagar por separado a un diseñador, a alguien que configure Google y a
                una herramienta de presupuestos, resolvés las tres cosas juntas y sin letra chica.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="flex flex-col justify-between gap-8 rounded-2xl bg-slate-900 p-7 text-slate-100 sm:p-9 lg:col-span-7">
                <div>
                  <p className="text-xs font-bold tracking-widest text-emerald-300 uppercase">
                    Pago único · Sin gastos ocultos
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-white">
                    Todo lo que incluye el Pack Despegue
                  </h3>
                  <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-white/15 pb-6">
                    <span className="font-display text-4xl font-extrabold tracking-tight tabular-nums text-white sm:text-5xl">
                      $70.000
                    </span>
                    <span className="text-sm text-slate-300">ARS · pago único inicial</span>
                  </div>

                  <ul className="mt-6 space-y-5">
                    <li className="flex items-start gap-3">
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                      <div>
                        <strong className="block text-base text-white">
                          1. Página web de contacto
                        </strong>
                        <span className="mt-0.5 block text-sm text-slate-300">
                          Tu página web profesional con tu logo, fotos o videos de trabajos, paleta
                          de colores elegida y botón directo a WhatsApp, adaptada al celular.
                        </span>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                      <div>
                        <strong className="block text-base text-white">
                          2. Alta u optimización de Google Business Profile
                        </strong>
                        <span className="mt-0.5 block text-sm text-slate-300">
                          Dejamos prolija tu ficha en Google Maps y buscador: rubros, zonas de
                          trabajo, horarios, descripción y link a tu página web.
                        </span>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                      <div>
                        <strong className="block text-base text-white">
                          3. Primer mes de Oficio Pro incluido
                        </strong>
                        <span className="mt-0.5 block text-sm text-slate-300">
                          Empezás a armar presupuestos en PDF desde WhatsApp y desde la web desde el
                          primer día, con acompañamiento inicial.
                        </span>
                      </div>
                    </li>
                  </ul>
                </div>

                <a
                  href={buildWhatsAppHref('pack')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-white px-5 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-200 sm:text-base"
                >
                  <WhatsAppIcon className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>Reservar Pack Despegue por WhatsApp</span>
                </a>
              </div>

              <div className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-300 bg-white p-7 sm:p-9 lg:col-span-5">
                <div>
                  <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                    Transparencia total
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-slate-900">
                    ¿Qué pasa a partir del mes 2?
                  </h3>

                  <ul className="mt-5 divide-y divide-slate-200 text-sm text-slate-600">
                    <li className="pb-4">
                      <strong className="text-slate-900">
                        Tu página web y tu Google Business Profile quedan para vos.
                      </strong>{' '}
                      No los perdés ni quedás atado a una suscripción mensual para mantener tu
                      presencia online.
                    </li>
                    <li className="py-4">
                      <strong className="text-slate-900">
                        La renovación de Oficio Pro es 100% opcional.
                      </strong>{' '}
                      Elegís según tu volumen mensual:
                      <div className="mt-2 space-y-1 font-mono text-xs text-slate-800">
                        <div>· Free $0 (5 presupuestos web / 3 WhatsApp)</div>
                        <div>· Pro $30.000/mes</div>
                        <div>· Business $70.000/mes (hasta 3 técnicos)</div>
                      </div>
                    </li>
                    <li className="pt-4">
                      <strong className="text-slate-900">Cambios o baja sin vueltas.</strong> Si un
                      mes bajás a Free o pausás, lo hacés sin penalidades.
                    </li>
                  </ul>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
                  <strong className="text-slate-900">Aclaración sobre facturación:</strong> Oficio
                  Pro emite presupuestos y comprobantes no fiscales en PDF. La{' '}
                  <strong className="text-slate-900">facturación fiscal con ARCA</strong> queda
                  prevista para <strong className="text-slate-900">Fase 2</strong>.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= 4. QUÉ INCLUYE TU PÁGINA WEB ================= */}
        <section
          id="pagina-web"
          className="scroll-mt-20 border-t border-slate-200 bg-slate-50 py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Tu página web de contacto
              </p>
              <h2 className="mt-2 font-display text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold leading-tight tracking-tight text-slate-900">
                Qué incluyen las páginas web que entregamos.
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-slate-600">
                Una página web directa, liviana en 4G y personalizada con la identidad de tu
                negocio para que el cliente entienda qué hacés y te escriba en dos toques.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <ol className="divide-y divide-slate-200 border-y border-slate-200 lg:col-span-6">
                {[
                  {
                    idx: '01',
                    title: 'Tu identidad y trabajos reales',
                    desc: 'Incluimos el logo de tu empresa, fotos o videos de trabajos realizados, elección de paleta de colores y 1 ronda de revisión antes de publicar.',
                  },
                  {
                    idx: '02',
                    title: 'Servicios y zonas de cobertura',
                    desc: 'Detalle claro de los trabajos que realizás, urgencias o abonos de mantenimiento y barrios o localidades donde atendés.',
                  },
                  {
                    idx: '03',
                    title: 'Quiénes somos y botón directo a WhatsApp',
                    desc: 'Tu presentación, matrícula si corresponde y botón visible con mensaje prearmado para que te escriban al instante.',
                  },
                  {
                    idx: '04',
                    title: 'Mapa de Google embebido (opcional)',
                    desc: 'Si tenés taller, local comercial u oficina con atención presencial, sumamos el mapa interactivo con tu ubicación exacta.',
                  },
                ].map((item) => (
                  <li key={item.idx} className="grid grid-cols-[40px_1fr] gap-3 py-5">
                    <span className="pt-0.5 font-mono text-sm font-semibold text-emerald-700">
                      {item.idx}
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">{item.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="overflow-hidden rounded-xl border border-slate-300 bg-white lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                  <strong className="text-sm font-bold text-slate-900">
                    Bloque opcional de ubicación
                  </strong>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={showMapPreview}
                      onChange={(e) => setShowMapPreview(e.target.checked)}
                      className="h-4 w-4 accent-emerald-700"
                    />
                    <span>Mostrar mapa (atención presencial)</span>
                  </label>
                </div>

                <div className="p-5">
                  {showMapPreview ? (
                    hasRealMapEmbed ? (
                      <div className="aspect-[16/10] w-full overflow-hidden rounded-lg border border-slate-200">
                        <iframe
                          src={LANDING_CONFIG.googleMapsEmbedUrl}
                          title={LANDING_CONFIG.googleMapsLabel}
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                          className="h-full w-full border-0"
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-[16/10] w-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 text-center">
                        <MapPin className="h-7 w-7 text-emerald-700" />
                        <div className="mt-2.5 font-display text-sm font-bold text-slate-900">
                          {LANDING_CONFIG.googleMapsLabel}
                        </div>
                        <div className="mt-1 font-mono text-xs text-emerald-700">
                          {LANDING_CONFIG.googleMapsCoords}
                        </div>
                        <p className="mt-2 max-w-[38ch] text-xs leading-relaxed text-slate-500">
                          Si atendés solo a domicilio, este bloque se quita y mostramos tus zonas de
                          cobertura. Si tenés local o taller, embebemos tu Google Maps real.
                        </p>
                      </div>
                    )
                  ) : (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
                      Modo servicio a domicilio: sin mapa embebido. Se muestran tus zonas de
                      cobertura (ej. CABA y GBA) y el botón directo a WhatsApp.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= 5. CASO REAL ================= */}
        <section
          id="caso-real"
          className="scroll-mt-20 border-t border-slate-200 bg-white py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Caso de éxito real
              </p>
              <h2 className="mt-2 font-display text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold leading-tight tracking-tight text-slate-900">
                Caso real: cómo arrancó un colega en la calle.
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-slate-600">
                Sin vueltas ni promesas irreales: así se ve un negocio de oficio cuando combina
                presencia local en Google, página web propia y presupuestos ordenados desde el
                celular.
              </p>
            </div>

            <div
              className={`mt-10 grid grid-cols-1 gap-6 ${
                CASE_STUDIES.length === 1
                  ? 'lg:grid-cols-12'
                  : CASE_STUDIES.length === 2
                    ? 'md:grid-cols-2'
                    : 'md:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {CASE_STUDIES.map((study) => {
                const isRedacted = Boolean(study.hideSensitiveDetails);
                const displayLocation = isRedacted
                  ? 'Argentina (ubicación reservada)'
                  : study.location;
                const displayWebsite = isRedacted ? '' : study.websiteLabel?.trim() || '';
                const showScreenshot = Boolean(study.screenshotUrl?.trim() && !isRedacted);

                return (
                  <article
                    key={study.id}
                    className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white ${
                      CASE_STUDIES.length === 1 ? 'lg:col-span-8' : ''
                    }`}
                  >
                    {/* Visual outcome showcase (real screenshot if provided, or clean non-sensitive card preview) */}
                    <div className="border-b border-slate-200 bg-slate-50 p-5 sm:p-6">
                      {showScreenshot ? (
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                          <img
                            src={study.screenshotUrl}
                            alt={study.screenshotAlt || study.commercialName}
                            loading="lazy"
                            className="aspect-[16/9] w-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          {/* Mini Google Maps Card */}
                          <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                                  <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                                  <span>Google Maps</span>
                                </div>
                                <div className="mt-1.5 truncate font-display text-sm font-extrabold text-slate-900">
                                  {study.commercialName}
                                </div>
                                <div className="text-xs text-slate-500">{displayLocation}</div>
                              </div>
                            </div>

                            {study.mapsRating && (
                              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                                <span className="font-mono font-bold tabular-nums text-slate-900">
                                  {study.mapsRating}
                                </span>
                                <span
                                  className="inline-flex items-center gap-0.5 text-amber-500"
                                  aria-label={`Calificación ${study.mapsRating} de 5 estrellas`}
                                >
                                  {[0, 1, 2, 3, 4].map((star) => (
                                    <Star
                                      key={star}
                                      className="h-3.5 w-3.5 fill-current"
                                      aria-hidden="true"
                                    />
                                  ))}
                                </span>
                                {typeof study.mapsReviewsCount === 'number' && (
                                  <span className="text-slate-500">
                                    ({study.mapsReviewsCount} reseñas)
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                              {displayWebsite && study.websiteHref ? (
                                <a
                                  href={study.websiteHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                                >
                                  <Globe className="h-3.5 w-3.5 shrink-0" />
                                  <span>Sitio web</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                                  <Globe className="h-3.5 w-3.5 shrink-0" />
                                  <span>Botón a sitio web</span>
                                </span>
                              )}
                              <span className="text-[11px] text-slate-500">Consultas directas</span>
                            </div>
                          </div>

                          {/* Mini Website + Oficio Pro Workflow Card */}
                          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4">
                            <div>
                              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                                <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                                <span>Página web + Oficio Pro</span>
                              </div>
                              <div className="mt-2 truncate rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-800">
                                {displayWebsite || 'sitio-web-propio.com.ar (reservado)'}
                              </div>
                            </div>

                            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
                              <div className="flex items-center gap-2">
                                <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                                <span>Presupuestos en PDF desde WhatsApp</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <CalendarCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                                <span>Visitas agendadas desde el celular</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Case narrative: Before / After + concrete results */}
                    <div className="flex flex-1 flex-col justify-between gap-6 p-6 sm:p-7">
                      <div>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <h3 className="font-display text-xl font-extrabold text-slate-900">
                              {study.commercialName}
                            </h3>
                            <p className="mt-0.5 text-sm text-slate-500">
                              {study.trade} · {displayLocation}
                            </p>
                          </div>
                          {displayWebsite && study.websiteHref && (
                            <a
                              href={study.websiteHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-xs font-semibold text-emerald-700 underline underline-offset-4 hover:text-emerald-800"
                            >
                              <span>{displayWebsite}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          )}
                        </div>

                        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                            <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                              Antes
                            </div>
                            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                              {study.beforeText}
                            </p>
                          </div>
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4">
                            <div className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                              Después
                            </div>
                            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                              {study.afterText}
                            </p>
                          </div>
                        </div>
                      </div>

                      <ul className="space-y-2 border-t border-slate-200 pt-4 text-sm text-slate-800">
                        {study.results.map((result) => (
                          <li key={result} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                            <span>
                              {isRedacted && study.websiteLabel
                                ? result.replace(study.websiteLabel, 'su dominio propio')
                                : result}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                );
              })}

              {/* Companion extensible slot shown cleanly while there is 1 featured case */}
              {CASE_STUDIES.length === 1 && (
                <aside className="flex flex-col justify-between gap-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-6 sm:p-7 lg:col-span-4">
                  <div>
                    <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                      Próximos casos
                    </p>
                    <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                      Más oficios y consultores sumándose
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      Estamos documentando nuevos casos de colegas de{' '}
                      <strong className="text-slate-900">Higiene y Seguridad</strong>,
                      refrigeración, plomería y mantenimiento que ya ordenan sus presupuestos y
                      presencia local.
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      Cada negocio se publica solo con autorización previa y respetando el nombre
                      comercial acordado.
                    </p>
                  </div>

                  <div className="space-y-3 border-t border-slate-200 pt-5">
                    <p className="text-xs font-medium text-slate-500">
                      ¿Querés ver cómo quedaría tu rubro?
                    </p>
                    <a
                      href={buildWhatsAppHref('pack')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                    >
                      <WhatsAppIcon className="h-4 w-4 shrink-0 text-emerald-400" />
                      <span>Consultar para mi rubro</span>
                    </a>
                  </div>
                </aside>
              )}
            </div>

            <p className="mt-5 text-xs leading-relaxed text-slate-500">
              Los tiempos y posiciones en Google varían según zona, rubro, competencia y reseñas
              reales; no garantizamos un puesto fijo.
            </p>
          </div>
        </section>

        {/* ================= 6. PLANES ================= */}
        <section
          id="planes"
          className="scroll-mt-20 border-t border-slate-200 bg-slate-50 py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Planes de Oficio Pro
              </p>
              <h2 className="mt-2 font-display text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold leading-tight tracking-tight text-slate-900">
                Elegís el plan según cuántos presupuestos mandás por mes.
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-slate-600">
                Podés arrancar con el Pack Despegue (primer mes incluido) o crear tu cuenta directo
                en Oficio Pro. Precios claros en pesos argentinos, sin permanencia.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Free */}
              <article className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-7">
                <div>
                  <div className="text-xs font-bold tracking-wider text-emerald-700 uppercase">
                    Para probar
                  </div>
                  <h3 className="mt-1 font-display text-xl font-bold text-slate-900">Free</h3>
                  <div className="mt-3 flex items-baseline gap-1.5 border-b border-slate-200 pb-4">
                    <strong className="font-display text-3xl font-extrabold tabular-nums text-slate-900">
                      $0
                    </strong>
                    <span className="text-sm text-slate-500">/ mes</span>
                  </div>
                  <p className="mt-4 text-sm text-slate-600">
                    Ideal para probar la plataforma o mantener tu cuenta activa en meses tranquilos.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm text-slate-800">
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>
                        Hasta <strong>5 presupuestos web</strong> por mes
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>
                        Hasta <strong>3 presupuestos por WhatsApp</strong> por mes
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>PDF A4 con DNI/CUIT, descuentos y alias</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onGoToAuth('register')}
                  className="flex min-h-[44px] w-full items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition-colors hover:border-slate-900 hover:bg-slate-50"
                >
                  Empezar gratis ahora
                </button>
              </article>

              {/* Pro */}
              <article className="flex flex-col justify-between gap-6 rounded-xl border-2 border-emerald-700 bg-white p-7">
                <div>
                  <div className="text-xs font-bold tracking-wider text-emerald-700 uppercase">
                    Más elegido
                  </div>
                  <h3 className="mt-1 font-display text-xl font-bold text-slate-900">Pro</h3>
                  <div className="mt-3 flex items-baseline gap-1.5 border-b border-slate-200 pb-4">
                    <strong className="font-display text-3xl font-extrabold tabular-nums text-slate-900">
                      $30.000
                    </strong>
                    <span className="text-sm text-slate-500">ARS / mes</span>
                  </div>
                  <p className="mt-4 text-sm text-slate-600">
                    Para el profesional independiente que cotiza todas las semanas y quiere
                    velocidad.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm text-slate-800">
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>Presupuestos por WhatsApp (audio y texto) + panel web</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>PDF personalizado (persona física o razón social)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>Agenda de visitas, catálogo y control de señas</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>1.er mes incluido con Pack Despegue</span>
                    </li>
                  </ul>
                </div>

                <a
                  href={buildWhatsAppHref('pro')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] w-full items-center justify-center whitespace-nowrap rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
                >
                  Quiero el Plan Pro
                </a>
              </article>

              {/* Business */}
              <article className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-7">
                <div>
                  <div className="text-xs font-bold tracking-wider text-emerald-700 uppercase">
                    Equipos y cuadrillas
                  </div>
                  <h3 className="mt-1 font-display text-xl font-bold text-slate-900">Business</h3>
                  <div className="mt-3 flex items-baseline gap-1.5 border-b border-slate-200 pb-4">
                    <strong className="font-display text-3xl font-extrabold tabular-nums text-slate-900">
                      $70.000
                    </strong>
                    <span className="text-sm text-slate-500">ARS / mes</span>
                  </div>
                  <p className="mt-4 text-sm text-slate-600">
                    Para estudios, contratistas y servicios técnicos con varios técnicos en calle.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm text-slate-800">
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>
                        <strong>Hasta 3 técnicos</strong> bajo la misma empresa
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>Encabezado corporativo / razón social unificado</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <span>Soporte prioritario y puesta en marcha asistida</span>
                    </li>
                  </ul>
                </div>

                <a
                  href={buildWhatsAppHref('business')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] w-full items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition-colors hover:border-slate-900 hover:bg-slate-50"
                >
                  Consultar por Business
                </a>
              </article>
            </div>

            <p className="mt-5 text-xs text-slate-500">
              Todos los planes emiten presupuestos y comprobantes no fiscales. La facturación fiscal
              con ARCA queda prevista para Fase 2.
            </p>
          </div>
        </section>

        {/* ================= 7. PREGUNTAS FRECUENTES ================= */}
        <section
          id="preguntas"
          className="scroll-mt-20 border-t border-slate-200 bg-white py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Preguntas frecuentes
              </p>
              <h2 className="mt-2 font-display text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold leading-tight tracking-tight text-slate-900">
                Lo que nos preguntan antes de arrancar.
              </h2>
            </div>

            <div className="mt-8 max-w-3xl divide-y divide-slate-200 border-y border-slate-200">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="flex min-h-[56px] w-full items-center justify-between gap-4 py-4 text-left font-display text-base font-bold text-slate-900 transition-colors hover:text-emerald-700"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${
                          isOpen ? 'rotate-180 text-emerald-700' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="pb-5 pr-6 text-sm leading-relaxed text-slate-600 sm:text-base">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================= 8. ALCANCE Y CONDICIONES DE USO ================= */}
        <section
          id="terminos"
          className="scroll-mt-20 border-t border-slate-200 bg-slate-50 py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Reglas claras
              </p>
              <h2 className="mt-2 font-display text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold leading-tight tracking-tight text-slate-900">
                Alcance del servicio y condiciones de uso.
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Te contamos con claridad qué incluye tu página web, cómo funciona el asistente por
                WhatsApp y qué tener en cuenta antes de contratar.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Qué incluye tu página web y Google Business Profile
                </h3>
                <ul className="mt-3 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-slate-600">
                  <li>
                    <strong className="text-slate-900">Personalización incluida:</strong> logo de tu
                    empresa, fotos o videos de trabajos realizados, información básica del negocio
                    (servicios, zonas y contacto), elección de paleta de colores y{' '}
                    <strong className="text-slate-900">1 ronda de revisión</strong> antes de
                    publicar.
                  </li>
                  <li>
                    <strong className="text-slate-900">Alcance informativo y de contacto:</strong>{' '}
                    no es un desarrollo a medida ni una tienda online (e-commerce complejo) con
                    carrito o pasarelas de pago propias.
                  </li>
                  <li>
                    <strong className="text-slate-900">Presencia en Google:</strong> dejamos tu
                    ficha prolija y optimizada, sin prometer un puesto fijo en los resultados, ya
                    que depende de Google, la competencia local y tus reseñas. Si querés dominio
                    propio <strong className="text-slate-900">.com.ar</strong>, el trámite en NIC
                    Argentina se registra a tu nombre.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Condiciones de uso del asistente por WhatsApp
                </h3>
                <ul className="mt-3 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-slate-600">
                  <li>
                    <strong className="text-slate-900">
                      Uso razonable y posibles demoras en horarios pico:
                    </strong>{' '}
                    el servicio funciona según los cupos de tu plan y puede demorar unos segundos
                    extra cuando hay mucha demanda simultánea para mantener estabilidad.
                  </li>
                  <li>
                    <strong className="text-slate-900">Dependencia de servicios externos:</strong>{' '}
                    no podemos garantizar disponibilidad 24/7 ininterrumpida ante caídas o cambios de
                    plataformas externas como Meta (WhatsApp), Google o, en Fase 2, ARCA.
                  </li>
                  <li>
                    <strong className="text-slate-900">Revisión humana obligatoria:</strong> antes
                    de enviar un presupuesto al cliente o emitir comprobantes/facturas, revisá
                    siempre los montos, descuentos, ítems y datos del cliente (DNI/CUIT).
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setTermsModalOpen(true)}
                className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition-colors hover:border-slate-900 hover:bg-slate-50"
              >
                Leer términos y condiciones completos
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="whitespace-nowrap text-sm font-semibold text-slate-600 underline underline-offset-4 hover:text-slate-900"
              >
                Ver Política de Privacidad
              </button>
            </div>
          </div>
        </section>

        {/* ================= FINAL CTA ================= */}
        <section className="border-t border-slate-800 bg-slate-900 py-14 text-white sm:py-16">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-7 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                ¿Arrancamos con tu Pack Despegue o probás Oficio Pro hoy?
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-base">
                Escribinos por WhatsApp con tu oficio y zona, o creá tu cuenta gratis en 1 minuto
                para cargar tu primer presupuesto.
              </p>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <a
                href={buildWhatsAppHref('pack')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-500"
              >
                <WhatsAppIcon className="h-4 w-4 shrink-0" />
                <span>Escribir por WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => onGoToAuth('login')}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-white/25 bg-white/5 px-5 text-sm font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/10"
              >
                <LogIn className="h-4 w-4 shrink-0" />
                <span>Ingresar a mi panel</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="border-t border-slate-200 bg-white py-9 text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div>
            <strong className="font-display text-sm text-slate-900">OficioPro</strong>
            <span> · Presupuestos por WhatsApp y presencia digital para oficios en Argentina.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#pack-despegue" className="whitespace-nowrap hover:text-slate-900">
              Pack Despegue
            </a>
            <a href="#planes" className="whitespace-nowrap hover:text-slate-900">
              Planes
            </a>
            <button
              type="button"
              onClick={() => onGoToAuth('login')}
              className="whitespace-nowrap font-medium text-slate-700 hover:text-slate-900"
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => setTermsModalOpen(true)}
              className="whitespace-nowrap hover:text-slate-900 hover:underline"
            >
              Términos y condiciones
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="whitespace-nowrap hover:text-slate-900 hover:underline"
            >
              Privacidad
            </button>
            <a
              href={buildWhatsAppHref('footer')}
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap hover:text-slate-900"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </footer>

      {/* ================= MODAL: TÉRMINOS COMPLETOS ================= */}
      {termsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="landing-terms-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTermsModalOpen(false);
          }}
        >
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <h3 id="landing-terms-title" className="font-display text-lg font-bold text-slate-900">
                Términos y condiciones — Oficio Pro y Pack Despegue
              </h3>
              <button
                type="button"
                onClick={() => setTermsModalOpen(false)}
                aria-label="Cerrar ventana"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-slate-600">
              <div>
                <h4 className="font-display text-base font-bold text-slate-900">
                  1. Alcance del Pack Despegue y de tu página web
                </h4>
                <p className="mt-1.5">
                  El Pack Despegue ($70.000 ARS pago único) incluye el armado y publicación de una
                  página web informativa y de contacto (Servicios, Quiénes somos, Contacto, botón a
                  WhatsApp y mapa de Google embebido opcional), la asistencia de alta u optimización
                  de Google Business Profile y el primer mes del servicio Oficio Pro.
                </p>
                <p className="mt-1.5">
                  La personalización incluye: incorporación del logo de la empresa, fotos o videos
                  de trabajos realizados, información básica del negocio, elección de paleta de
                  colores y 1 ronda de revisión previa a la publicación. No incluye desarrollo a
                  medida, tiendas online (e-commerce complejo), carritos ni sistemas de reservas.
                </p>
              </div>

              <div>
                <h4 className="font-display text-base font-bold text-slate-900">
                  2. Google Business Profile y dominios .com.ar
                </h4>
                <p className="mt-1.5">
                  La validación de Google Business Profile depende de los controles vigentes de
                  Google y la titularidad de la ficha pertenece siempre al cliente. No se garantiza
                  posicionamiento ni un volumen mínimo de consultas. Si el cliente opta por dominio
                  .com.ar, el arancel oficial anual ante NIC Argentina se registra a su nombre.
                </p>
              </div>

              <div>
                <h4 className="font-display text-base font-bold text-slate-900">
                  3. Condiciones de uso del asistente por WhatsApp
                </h4>
                <ul className="mt-1.5 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong className="text-slate-900">
                      Uso razonable y posibles demoras en horarios pico:
                    </strong>{' '}
                    el uso del asistente se rige por los cupos del plan contratado y puede presentar
                    demoras breves en horarios de alta demanda para cuidar la estabilidad del
                    servicio.
                  </li>
                  <li>
                    <strong className="text-slate-900">Disponibilidad y plataformas externas:</strong>{' '}
                    no se garantiza disponibilidad 24/7 ininterrumpida ante cortes, mantenimientos o
                    cambios en servicios externos (Meta/WhatsApp, Google o, en Fase 2, ARCA).
                  </li>
                  <li>
                    <strong className="text-slate-900">Revisión humana obligatoria:</strong> los
                    textos y cálculos provenientes de audios o mensajes pueden contener errores de
                    interpretación. Es responsabilidad exclusiva del usuario verificar montos,
                    descuentos, ítems y datos del cliente (DNI/CUIT) antes de enviar un presupuesto
                    o emitir comprobantes/facturas.
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-display text-base font-bold text-slate-900">
                  4. Renovación opcional y facturación fiscal
                </h4>
                <p className="mt-1.5">
                  Al finalizar el primer mes del Pack Despegue, el cliente conserva su página web y
                  su Google Business Profile sin obligación de renovar. Oficio Pro genera hoy
                  presupuestos no fiscales; la facturación fiscal ARCA queda prevista para Fase 2.
                </p>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setTermsModalOpen(false)}
                className="min-h-[40px] whitespace-nowrap rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: EJEMPLO PDF INTEGRADO ================= */}
      {pdfModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="landing-pdf-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPdfModalOpen(false);
          }}
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <h3 id="landing-pdf-title" className="font-display text-lg font-bold text-slate-900">
                Ejemplo de presupuesto PDF generado con Oficio Pro
              </h3>
              <button
                type="button"
                onClick={() => setPdfModalOpen(false)}
                aria-label="Cerrar ejemplo"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-6">
              <div className="rounded-lg border border-slate-300 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="font-display text-base font-extrabold text-slate-900">
                      Martín Gómez · Instalaciones Eléctricas
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      Matrícula profesional · Caballito, CABA · Tel: 11-5555-0192
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <div>PRESUPUESTO</div>
                    <strong className="block font-mono text-sm text-slate-900">N.º 0042</strong>
                    <div>Validez: 7 días</div>
                  </div>
                </div>

                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200 py-3 text-xs text-slate-600">
                  <span>
                    Cliente: <strong className="text-slate-900">Juan Pérez</strong> · Caballito
                  </span>
                  <span className="font-mono text-slate-800">DNI 32.450.118</span>
                </div>

                <table className="my-3 w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                      <th className="py-2 font-semibold">Detalle del trabajo</th>
                      <th className="py-2 text-right font-semibold">Importe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-800">
                        Recambio de 4 llaves térmicas bipolares + revisión de disyuntor
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">$140.000</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 text-slate-800">
                        Prolijado de tablero principal e identificación de circuitos
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">$40.000</td>
                    </tr>
                    <tr className="font-semibold text-emerald-700">
                      <td className="py-2.5 pr-3">Descuento por pago en efectivo</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">- $20.000</td>
                    </tr>
                  </tbody>
                </table>

                <div className="flex items-baseline justify-between border-t border-slate-200 pt-3 font-display text-lg font-extrabold text-slate-900">
                  <span>Total final (ARS)</span>
                  <span className="font-mono tabular-nums">$160.000</span>
                </div>

                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs leading-relaxed text-emerald-950">
                  <strong>Condiciones de pago y cobro:</strong> 50% al confirmar fecha de trabajo,
                  50% al finalizar.
                  <br />
                  <strong>Alias transferencia:</strong>{' '}
                  <span className="font-mono font-semibold">MARTIN.ELEC.MP</span>
                </div>

                <p className="mt-3 text-[11px] text-slate-400">
                  Documento no válido como factura fiscal. Presupuesto generado con Oficio Pro.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button
                type="button"
                onClick={() => {
                  setPdfModalOpen(false);
                  onGoToAuth('register');
                }}
                className="min-h-[40px] whitespace-nowrap rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Crear mi cuenta gratis
              </button>
              <button
                type="button"
                onClick={() => setPdfModalOpen(false)}
                className="min-h-[40px] whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
