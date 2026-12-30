import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CreditCard,
  FileText,
  Hammer,
  LogOut,
  Menu,
  Package,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { BudgetForm } from './components/BudgetForm';
import { BudgetSummary } from './components/BudgetSummary';
import { BudgetsView } from './components/BudgetsView';
import { CatalogView } from './components/CatalogView';
import { LandingPage } from './components/LandingPage';
import { LegalModal, type LegalDocumentTab } from './components/LegalModal';
import { MaterialsView } from './components/MaterialsView';
import { NumbersView } from './components/NumbersView';
import { PlansModal } from './components/PlansModal';
import { SettingsView } from './components/SettingsView';
import { ToastBanner, type ToastMessage, type ToastVariant } from './components/ToastBanner';
import { ApiError, api, setAuthToken } from './lib/api';
import {
  type AuthUser,
  type Budget,
  type BudgetFormValues,
  type BudgetStatus,
  type CatalogItem,
  type MaterialItem,
  PLAN_DEFINITIONS,
  type Profile,
} from './types/budget';

type NavTab = 'presupuestos' | 'catalogo' | 'materiales' | 'numeros' | 'ajustes';
type BudgetSubView = 'list' | 'create' | 'edit' | 'summary';

type PublicView = 'landing' | 'auth';

function resolvePathToState(pathname: string): {
  publicView: PublicView;
  authMode: 'login' | 'register';
  tab: NavTab;
} {
  if (pathname.startsWith('/register')) {
    return { publicView: 'auth', authMode: 'register', tab: 'presupuestos' };
  }
  if (pathname.startsWith('/login')) {
    return { publicView: 'auth', authMode: 'login', tab: 'presupuestos' };
  }
  if (pathname.startsWith('/presupuestos')) {
    return { publicView: 'auth', authMode: 'login', tab: 'presupuestos' };
  }
  if (pathname.startsWith('/catalogo')) {
    return { publicView: 'auth', authMode: 'login', tab: 'catalogo' };
  }
  if (pathname.startsWith('/materiales')) {
    return { publicView: 'auth', authMode: 'login', tab: 'materiales' };
  }
  if (pathname.startsWith('/numeros')) {
    return { publicView: 'auth', authMode: 'login', tab: 'numeros' };
  }
  if (pathname.startsWith('/ajustes')) {
    return { publicView: 'auth', authMode: 'login', tab: 'ajustes' };
  }
  return { publicView: 'landing', authMode: 'login', tab: 'presupuestos' };
}

export default function App() {
  const initial = resolvePathToState(window.location.pathname);

  const [bootLoading, setBootLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [publicView, setPublicView] = useState<PublicView>(initial.publicView);
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initial.authMode);

  const [activeTab, setActiveTab] = useState<NavTab>(initial.tab);
  const [budgetSubView, setBudgetSubView] = useState<BudgetSubView>('list');
  const [selectedBudgetId, setSelectedBudgetId] = useState<string | null>(null);

  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [savingBudget, setSavingBudget] = useState(false);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalDocumentTab | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (
      variant: ToastVariant,
      text: string,
      action?: { label: string; onClick: () => void }
    ) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [
        ...prev,
        {
          id,
          variant,
          text,
          actionLabel: action?.label,
          onAction: action?.onClick,
        },
      ]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigatePath = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [budgetsRes, catalogRes] = await Promise.all([
        api.listBudgets(),
        api.listCatalog(),
      ]);
      setBudgets(budgetsRes.budgets);
      setCatalog(catalogRes.items);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        setProfile(null);
      } else {
        notify('error', 'No pudimos cargar tus datos del servidor.');
      }
    } finally {
      setDataLoading(false);
    }
  }, [notify]);

  const verifyReturnedSubscription = useCallback(
    async (preapprovalId: string) => {
      try {
        const verify = await api.verifyBillingSubscription(preapprovalId);
        const refreshed = await api.me();
        setUser(refreshed.user);
        setProfile(refreshed.profile);
        if (verify.activated) {
          notify(
            'success',
            `¡Suscripción activada! Ya tenés activo el ${PLAN_DEFINITIONS[refreshed.profile.plan_tier].name}.`
          );
        } else {
          notify(
            'info',
            `Estado de tu suscripción en Mercado Pago: "${verify.status}". Si acabás de pagar, podés volver a verificar desde Planes.`
          );
        }
      } catch (err) {
        notify(
          'error',
          err instanceof ApiError
            ? err.message
            : 'No pudimos verificar tu retorno de Mercado Pago.'
        );
      } finally {
        const cleanUrl = window.location.pathname || '/';
        window.history.replaceState({}, '', cleanUrl);
      }
    },
    [notify]
  );

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const res = await api.me();
        if (cancelled) return;
        setUser(res.user);
        setProfile(res.profile);
        await loadWorkspaceData();
        const params = new URLSearchParams(window.location.search);
        const preapprovalId = params.get('preapproval_id')?.trim();
        if (preapprovalId && !cancelled) {
          await verifyReturnedSubscription(preapprovalId);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          setProfile(null);
        }
      } finally {
        if (!cancelled) setBootLoading(false);
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [loadWorkspaceData, verifyReturnedSubscription]);

  useEffect(() => {
    function handlePopState() {
      const resolved = resolvePathToState(window.location.pathname);
      setPublicView(resolved.publicView);
      setAuthMode(resolved.authMode);
      setActiveTab(resolved.tab);
      setBudgetSubView('list');
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  async function handleAuthenticated(data: { user: AuthUser; profile: Profile }) {
    const params = new URLSearchParams(window.location.search);
    const preapprovalId = params.get('preapproval_id')?.trim();
    setUser(data.user);
    setProfile(data.profile);
    setActiveTab('presupuestos');
    setBudgetSubView('list');
    if (!preapprovalId) {
      navigatePath('/presupuestos');
    }
    await loadWorkspaceData();
    if (preapprovalId) {
      await verifyReturnedSubscription(preapprovalId);
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignore network error on logout
    }
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setBudgets([]);
    setCatalog([]);
    setMobileMenuOpen(false);
    setPublicView('landing');
    navigatePath('/');
    notify('info', 'Cerraste sesión.');
  }

  function handleSelectTab(tab: NavTab) {
    setActiveTab(tab);
    if (tab === 'presupuestos') {
      setBudgetSubView('list');
    }
    setMobileMenuOpen(false);
    navigatePath(`/${tab}`);
  }

  function handleStartNewBudget() {
    if (profile) {
      const def = PLAN_DEFINITIONS[profile.plan_tier];
      const currentMonth = new Date().toISOString().slice(0, 7);
      const countThisMonth = budgets.filter(
        (b) => b.created_at.slice(0, 7) === currentMonth
      ).length;
      if (def.monthlyBudgetLimit !== null && countThisMonth >= def.monthlyBudgetLimit) {
        notify('info', 'Alcanzaste los 5 presupuestos mensuales del Plan Gratis.', {
          label: 'Ver planes Pro y Negocio',
          onClick: () => setPlansModalOpen(true),
        });
        setPlansModalOpen(true);
        return;
      }
    }
    setSelectedBudgetId(null);
    setActiveTab('presupuestos');
    setBudgetSubView('create');
    setMobileMenuOpen(false);
    navigatePath('/presupuestos');
  }

  async function handleSaveBudget(values: BudgetFormValues) {
    setSavingBudget(true);
    try {
      if (budgetSubView === 'edit' && selectedBudgetId) {
        const res = await api.updateBudget(selectedBudgetId, values);
        setBudgets((prev) => prev.map((b) => (b.id === res.budget.id ? res.budget : b)));
        setSelectedBudgetId(res.budget.id);
        setBudgetSubView('summary');
        notify('success', `Presupuesto ${res.budget.budget_number} actualizado.`);
      } else {
        const res = await api.createBudget(values);
        setBudgets((prev) => [res.budget, ...prev]);
        setSelectedBudgetId(res.budget.id);
        setBudgetSubView('summary');
        notify('success', `Presupuesto ${res.budget.budget_number} guardado.`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PLAN_LIMIT_REACHED') {
        notify('error', err.message, {
          label: 'Ampliar plan',
          onClick: () => setPlansModalOpen(true),
        });
        setPlansModalOpen(true);
      } else {
        notify(
          'error',
          err instanceof ApiError ? err.message : 'No pudimos guardar el presupuesto.'
        );
      }
    } finally {
      setSavingBudget(false);
    }
  }

  async function handleDeleteBudget(id: string) {
    try {
      await api.deleteBudget(id);
      setBudgets((prev) => prev.filter((b) => b.id !== id));
      if (selectedBudgetId === id) {
        setSelectedBudgetId(null);
        setBudgetSubView('list');
      }
      notify('success', 'Presupuesto eliminado.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Error al eliminar.');
    }
  }

  async function handleDuplicateBudget(source: Budget) {
    try {
      const res = await api.duplicateBudget(source.id);
      setBudgets((prev) => [res.budget, ...prev]);
      setSelectedBudgetId(res.budget.id);
      setBudgetSubView('summary');
      notify('success', `Duplicado como ${res.budget.budget_number}.`);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PLAN_LIMIT_REACHED') {
        notify('info', err.message);
        setPlansModalOpen(true);
      } else {
        notify('error', err instanceof ApiError ? err.message : 'No se pudo duplicar.');
      }
    }
  }

  async function handleStatusChange(budgetId: string, status: BudgetStatus) {
    try {
      const res = await api.quickPatchBudget(budgetId, { status });
      setBudgets((prev) => prev.map((b) => (b.id === budgetId ? res.budget : b)));
      notify('success', 'Estado actualizado.');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PLAN_LIMIT_REACHED') {
        notify('info', err.message, {
          label: 'Ver planes',
          onClick: () => setPlansModalOpen(true),
        });
        setPlansModalOpen(true);
      } else {
        notify('error', err instanceof ApiError ? err.message : 'No se pudo actualizar.');
      }
    }
  }

  async function handleToggleAdvancePaid(budget: Budget) {
    try {
      const res = await api.quickPatchBudget(budget.id, {
        anticipo_cobrado: !budget.anticipo_cobrado,
      });
      setBudgets((prev) => prev.map((b) => (b.id === budget.id ? res.budget : b)));
      notify(
        'success',
        res.budget.anticipo_cobrado ? 'Seña marcada como cobrada.' : 'Seña marcada como pendiente.'
      );
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'No se pudo actualizar la seña.');
    }
  }

  async function handleSaveBudgetMaterials(budgetId: string, materials: MaterialItem[]) {
    try {
      const res = await api.quickPatchBudget(budgetId, { materials });
      setBudgets((prev) => prev.map((b) => (b.id === budgetId ? res.budget : b)));
      notify('success', 'Materiales guardados en el presupuesto.');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PLAN_LIMIT_REACHED') {
        notify('error', err.message);
        setPlansModalOpen(true);
      } else {
        notify('error', err instanceof ApiError ? err.message : 'Error al guardar materiales.');
      }
    }
  }

  async function handleCreateCatalogItem(item: {
    title: string;
    description: string;
    unit: string;
    suggested_price: number;
    category: string;
  }) {
    try {
      const res = await api.createCatalogItem(item);
      setCatalog((prev) => [...prev, res.item]);
      notify('success', 'Trabajo agregado al catálogo.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Error al guardar en catálogo.');
    }
  }

  async function handleUpdateCatalogItem(
    id: string,
    item: {
      title: string;
      description: string;
      unit: string;
      suggested_price: number;
      category: string;
    }
  ) {
    try {
      const res = await api.updateCatalogItem(id, item);
      setCatalog((prev) => prev.map((c) => (c.id === id ? res.item : c)));
      notify('success', 'Trabajo recurrente actualizado.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Error al actualizar.');
    }
  }

  async function handleDeleteCatalogItem(id: string) {
    try {
      await api.deleteCatalogItem(id);
      setCatalog((prev) => prev.filter((c) => c.id !== id));
      notify('success', 'Trabajo eliminado del catálogo.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Error al eliminar.');
    }
  }

  async function handleSaveProfile(patch: Partial<Profile>) {
    try {
      const res = await api.updateProfile(patch);
      setProfile(res.profile);
      notify('success', 'Ajustes del emisor guardados.');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PLAN_LIMIT_REACHED') {
        notify('error', err.message);
        setPlansModalOpen(true);
      } else {
        notify('error', err instanceof ApiError ? err.message : 'Error al guardar ajustes.');
      }
    }
  }

  if (bootLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-emerald-700" />
          <p className="text-sm font-medium text-slate-600">Cargando tu espacio de trabajo...</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <>
        {publicView === 'landing' ? (
          <LandingPage
            onGoToAuth={(m) => {
              setAuthMode(m);
              setPublicView('auth');
              navigatePath(m === 'register' ? '/register' : '/login');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenLegal={(tab) => setLegalModalTab(tab)}
          />
        ) : (
          <AuthScreen
            mode={authMode}
            onSwitchMode={(m) => {
              setAuthMode(m);
              navigatePath(m === 'register' ? '/register' : '/login');
            }}
            onAuthenticated={handleAuthenticated}
            onNotify={notify}
            onOpenLegal={(tab) => setLegalModalTab(tab)}
            onBackToLanding={() => {
              setPublicView('landing');
              navigatePath('/');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
        <LegalModal
          open={legalModalTab !== null}
          initialTab={legalModalTab ?? 'terms'}
          onClose={() => setLegalModalTab(null)}
        />
        <ToastBanner toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const activeBudget = budgets.find((b) => b.id === selectedBudgetId) || null;
  const planDef = PLAN_DEFINITIONS[profile.plan_tier];

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'presupuestos', label: 'Presupuestos', icon: FileText },
    { id: 'catalogo', label: 'Trabajos recurrentes', icon: BookOpen },
    { id: 'materiales', label: 'Lista de materiales', icon: Package },
    { id: 'numeros', label: 'Números y cobros', icon: BarChart3 },
    { id: 'ajustes', label: 'Ajustes', icon: Settings },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900 lg:flex">
      <aside className="hidden w-[264px] shrink-0 flex-col justify-between border-r border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:flex">
        <div>
          <div className="flex items-center gap-2.5 border-b border-slate-200 px-5 py-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <Hammer className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              OficioPro
            </span>
          </div>

          <div className="p-4">
            <button
              type="button"
              onClick={handleStartNewBudget}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo presupuesto</span>
            </button>
          </div>

          <nav className="space-y-1 px-3" aria-label="Navegación principal">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-200 p-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="truncate text-sm font-semibold text-slate-900">
              {profile.business_name || profile.full_name || user.full_name}
            </div>
            <div className="truncate text-xs text-slate-500">{user.email}</div>
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
              <span className="text-xs font-semibold text-emerald-800">{planDef.name}</span>
              <button
                type="button"
                onClick={() => setPlansModalOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-900"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>Planes</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-2.5 flex min-h-[40px] w-full items-center gap-2 rounded-lg px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Abrir menú"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-base font-bold text-slate-900">OficioPro</span>
        </div>

        <button
          type="button"
          onClick={handleStartNewBudget}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo</span>
        </button>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[82vw] flex-col justify-between bg-white p-4">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
                    <Hammer className="h-4 w-4" />
                  </div>
                  <span className="font-display text-lg font-bold text-slate-900">OficioPro</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Cerrar menú"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="mt-4 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-sm font-medium ${
                        isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-slate-200 pt-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="truncate text-sm font-semibold text-slate-900">
                  {profile.business_name || profile.full_name}
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-800">{planDef.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setPlansModalOpen(true);
                    }}
                    className="text-xs font-semibold text-slate-700 underline"
                  >
                    Cambiar plan
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 flex min-h-[42px] w-full items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-[264px]">
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          {activeTab === 'presupuestos' && (
            <>
              {(budgetSubView === 'list' || (budgetSubView === 'summary' && !activeBudget)) && (
                <BudgetsView
                  budgets={budgets}
                  profile={profile}
                  loading={dataLoading}
                  onNewBudget={handleStartNewBudget}
                  onViewBudget={(b) => {
                    setSelectedBudgetId(b.id);
                    setBudgetSubView('summary');
                  }}
                  onEditBudget={(b) => {
                    setSelectedBudgetId(b.id);
                    setBudgetSubView('edit');
                  }}
                  onDuplicateBudget={handleDuplicateBudget}
                  onDeleteBudget={handleDeleteBudget}
                  onOpenPlans={() => setPlansModalOpen(true)}
                />
              )}

              {(budgetSubView === 'create' || budgetSubView === 'edit') && (
                <BudgetForm
                  initialBudget={budgetSubView === 'edit' ? activeBudget : null}
                  profile={profile}
                  catalog={catalog}
                  saving={savingBudget}
                  onSave={handleSaveBudget}
                  onCancel={() =>
                    setBudgetSubView(budgetSubView === 'edit' && activeBudget ? 'summary' : 'list')
                  }
                  onQuickAddCatalog={async (item) => {
                    await handleCreateCatalogItem({
                      ...item,
                      category: profile.trade_specialty || 'General',
                    });
                  }}
                  onOpenPlans={() => setPlansModalOpen(true)}
                />
              )}

              {budgetSubView === 'summary' && activeBudget && (
                <BudgetSummary
                  budget={activeBudget}
                  profile={profile}
                  onBack={() => setBudgetSubView('list')}
                  onEdit={() => setBudgetSubView('edit')}
                  onDuplicate={handleDuplicateBudget}
                  onStatusChange={handleStatusChange}
                  onToggleAdvancePaid={handleToggleAdvancePaid}
                  onNotify={(v, t) => notify(v, t)}
                  onOpenPlans={() => setPlansModalOpen(true)}
                />
              )}
            </>
          )}

          {activeTab === 'catalogo' && (
            <CatalogView
              catalog={catalog}
              profile={profile}
              loading={dataLoading}
              onCreate={handleCreateCatalogItem}
              onUpdate={handleUpdateCatalogItem}
              onDelete={handleDeleteCatalogItem}
              onOpenPlans={() => setPlansModalOpen(true)}
            />
          )}

          {activeTab === 'materiales' && (
            <MaterialsView
              budgets={budgets}
              profile={profile}
              onSaveBudgetMaterials={handleSaveBudgetMaterials}
              onNotify={(v, t) => notify(v, t)}
              onOpenPlans={() => setPlansModalOpen(true)}
            />
          )}

          {activeTab === 'numeros' && (
            <NumbersView
              budgets={budgets}
              profile={profile}
              onToggleAdvancePaid={handleToggleAdvancePaid}
              onOpenPlans={() => setPlansModalOpen(true)}
              onNotify={(v, t) => notify(v, t)}
            />
          )}

          {activeTab === 'ajustes' && (
            <SettingsView
              profile={profile}
              onSaveProfile={handleSaveProfile}
              onOpenPlans={() => setPlansModalOpen(true)}
              onNotify={(v, t) => notify(v, t)}
            />
          )}
        </div>

        <footer className="mt-auto border-t border-slate-200 bg-white/80">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
            <span>
              © {new Date().getFullYear()} OficioPro · Gestión de presupuestos y catálogo para
              oficios
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setLegalModalTab('terms')}
                className="font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900"
              >
                Términos y Condiciones
              </button>
              <button
                type="button"
                onClick={() => setLegalModalTab('privacy')}
                className="font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900"
              >
                Política de Privacidad
              </button>
            </div>
          </div>
        </footer>
      </main>

      <PlansModal
        open={plansModalOpen}
        profile={profile}
        userEmail={user.email}
        onClose={() => setPlansModalOpen(false)}
        onUpdated={(updated) => setProfile(updated)}
        onNotify={(v, t) => notify(v, t)}
        onOpenLegal={(tab) => setLegalModalTab(tab)}
      />

      <LegalModal
        open={legalModalTab !== null}
        initialTab={legalModalTab ?? 'terms'}
        onClose={() => setLegalModalTab(null)}
      />

      <ToastBanner toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
