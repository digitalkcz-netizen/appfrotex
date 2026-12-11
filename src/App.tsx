import { useEffect, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { BellRing, LayoutDashboard, Lightbulb, LogOut, Shield, Trophy, TrendingDown, TrendingUp, Truck, UserCircle, UserCog, Users } from 'lucide-react';
import { AuthProvider, useAuth, type Profile } from '@/context/AuthContext';
import { FleetProvider, useFleet } from '@/context/FleetContext';
import { supabase } from '@/lib/supabase';
import { accessState, loadSettings, PLAN_LABEL, type Settings } from '@/lib/billing';
import { fmtDate } from '@/lib/format';
import { AuthPage } from '@/components/AuthPage';
import { AdminPanel } from '@/components/AdminPanel';
import { Dashboard } from '@/components/Dashboard';
import { VehicleManager } from '@/components/VehicleManager';
import { ExpenseManager } from '@/components/ExpenseManager';
import { IncomeManager } from '@/components/IncomeManager';
import { RankingView } from '@/components/RankingView';
import { TipsView } from '@/components/TipsView';
import { TeamManager } from '@/components/TeamManager';
import { BillsManager } from '@/components/BillsManager';
import { ProfileDialog } from '@/components/ProfileDialog';
import { BlockedScreen, PlanBanner } from '@/components/Subscription';
import { LegalPage } from '@/components/Legal';
import { Logo } from '@/components/Logo';
import { Spinner } from '@/components/common';

const TABS = [
  { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
  { id: 'income', label: 'Arrecadação', icon: TrendingUp },
  { id: 'expenses', label: 'Despesas', icon: TrendingDown },
  { id: 'bills', label: 'Contas', icon: BellRing },
  { id: 'vehicles', label: 'Veículos', icon: Truck },
  { id: 'team', label: 'Equipe', icon: Users },
  { id: 'ranking', label: 'Ranking', icon: Trophy },
  { id: 'tips', label: 'Dicas', icon: Lightbulb },
] as const;
type TabId = (typeof TABS)[number]['id'];

function FleetTabs() {
  const { loading, alerts } = useFleet();
  const [tab, setTab] = useState<TabId>('dashboard');
  const go = (t: string) => { setTab(t as TabId); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const due = alerts.overdue.length + alerts.soon.length;
  const view = {
    dashboard: <Dashboard go={go} />, income: <IncomeManager />, expenses: <ExpenseManager />, bills: <BillsManager />,
    vehicles: <VehicleManager />, team: <TeamManager />, ranking: <RankingView />, tips: <TipsView />,
  }[tab];
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 shadow-2xl backdrop-blur-lg">
      <nav className="grid grid-cols-4 gap-1.5 p-2 md:grid-cols-8 md:gap-2 md:p-3" aria-label="Seções">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-lg px-1 py-2.5 text-[11px] font-medium transition-colors sm:text-sm lg:flex-row lg:gap-2 ${
              tab === id ? 'bg-white text-blue-700 shadow' : 'text-blue-100 hover:bg-white/10'}`}>
            <Icon className="h-4 w-4" />{label}
            {id === 'bills' && due > 0 && (
              <span className={`absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${alerts.overdue.length ? 'bg-red-500' : 'bg-amber-500'}`}>{due}</span>
            )}
          </button>
        ))}
      </nav>
      <div className="p-3 md:p-6">{loading ? <Spinner /> : view}</div>
    </div>
  );
}

function UserMenu({ profile, onLogout }: { profile: Profile; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const admin = profile.role === 'admin';
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-white hover:bg-white/20">
        {admin ? <Shield className="h-5 w-5" /> : <UserCircle className="h-5 w-5" />}
        <span className="hidden font-medium sm:inline">{profile.name.split(' ')[0]}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-2 w-64 rounded-lg border border-gray-200 bg-white shadow-xl">
            <div className="border-b border-gray-200 p-4">
              <p className="font-semibold text-gray-800">{profile.name}</p>
              <p className="text-sm text-gray-600">{profile.email}</p>
              {(profile.cooperative || profile.city) && <p className="text-xs text-gray-500">{[profile.cooperative, profile.city].filter(Boolean).join(' · ')}</p>}
              {admin ? <span className="mt-2 inline-block rounded bg-purple-100 px-2 py-1 text-xs font-medium text-purple-800">Administrador</span> : (
                <p className="mt-1 text-xs text-gray-500">
                  {PLAN_LABEL[profile.plan]}{profile.access_until ? ` · até ${fmtDate(profile.access_until)}` : ''}
                </p>
              )}
            </div>
            <button onClick={() => { setOpen(false); setEditing(true); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-gray-700 hover:bg-gray-50">
              <UserCog className="h-4 w-4" /> Meus dados
            </button>
            <button onClick={() => confirm('Sair da conta?') && onLogout()} className="flex w-full items-center gap-2 px-4 py-3 text-left text-red-600 hover:bg-red-50">
              <LogOut className="h-4 w-4" /> Sair da conta
            </button>
          </div>
        </>
      )}
      {editing && <ProfileDialog profile={profile} onClose={() => setEditing(false)} />}
    </div>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 6) return toast.error('A senha precisa ter pelo menos 6 caracteres.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return toast.error('Não foi possível trocar a senha. Peça um novo link.');
    toast.success('Senha alterada!');
    onDone();
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
        <h2 className="text-xl font-bold text-gray-900">Criar nova senha</h2>
        <input className="field" type="password" autoComplete="new-password" placeholder="Mínimo 6 caracteres" value={pw} onChange={(e) => setPw(e.target.value)} required />
        <button disabled={busy} className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50">Salvar nova senha</button>
      </form>
    </div>
  );
}

function Shell() {
  const { session, profile, loading, signOut, refreshProfile } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [adminView, setAdminView] = useState<'admin' | 'app'>('admin');

  useEffect(() => { loadSettings().then(setSettings); }, [session?.user.id]);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((e) => { if (e === 'PASSWORD_RECOVERY') setRecovery(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  // Volta do pagamento: o webhook pode levar alguns segundos para liberar o acesso.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!profile || !url.searchParams.has('pago')) return;
    url.searchParams.delete('pago');
    window.history.replaceState(null, '', url.pathname + url.search);
    toast.success('Pagamento recebido! Liberando seu acesso…');
    let n = 0;
    const t = setInterval(() => { n++; refreshProfile(); if (n >= 6) clearInterval(t); }, 5000);
    return () => clearInterval(t);
  }, [profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === '/termos') return <LegalPage kind="termos" />;
  if (path === '/privacidade') return <LegalPage kind="privacidade" />;
  if (path === '/demo') return <DemoShell trialDays={settings?.trial_days ?? 7} logged={!!session} />;

  if (loading) return <div className="min-h-screen bg-slate-950"><Spinner /></div>;
  if (recovery && session) return <NewPassword onDone={() => setRecovery(false)} />;
  if (!session) return <AuthPage trialDays={settings?.trial_days ?? 7} />;
  if (!profile) return <div className="min-h-screen bg-slate-950"><Spinner label="Preparando sua conta…" /></div>;

  const admin = profile.role === 'admin';
  const state = accessState(profile);
  if (!admin && (state === 'blocked' || state === 'inactive')) return <BlockedScreen profile={profile} settings={settings} onLogout={signOut} />;

  const showAdmin = admin && adminView === 'admin';
  return (
    <div className={`min-h-screen bg-gradient-to-br ${showAdmin ? 'from-slate-950 via-purple-950 to-slate-900' : 'from-slate-950 via-blue-950 to-slate-900'}`}>
      <div className="mx-auto max-w-7xl px-3 py-5 md:px-4 md:py-6">
        <header className="mb-5 flex items-center justify-between gap-3">
          <Logo sub />
          <div className="flex items-center gap-2">
            {admin && (
              <div className="flex rounded-lg bg-white/10 p-1 text-sm">
                {(['admin', 'app'] as const).map((v) => (
                  <button key={v} onClick={() => setAdminView(v)} className={`rounded-md px-3 py-1.5 font-medium ${adminView === v ? 'bg-white text-slate-900' : 'text-white'}`}>
                    {v === 'admin' ? 'Admin' : 'Minha frota'}
                  </button>
                ))}
              </div>
            )}
            <UserMenu profile={profile} onLogout={signOut} />
          </div>
        </header>

        {!admin && <PlanBanner profile={profile} settings={settings} />}

        {showAdmin ? <AdminPanel /> : <FleetProvider userId={profile.id}><FleetTabs /></FleetProvider>}

        <footer className="mt-6 text-center text-xs text-blue-200/60">
          FROTEX · <a href="/termos" className="underline">Termos</a> · <a href="/privacidade" className="underline">Privacidade</a>
        </footer>
      </div>
    </div>
  );
}

function DemoShell({ trialDays, logged }: { trialDays: number; logged: boolean }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900">
      <div className="sticky top-0 z-30 bg-amber-400 px-4 py-2.5 text-center text-sm font-medium text-amber-950 shadow">
        Demonstração com dados de exemplo — pode mexer à vontade, nada fica salvo.{' '}
        <a href="/" className="ml-1 inline-block rounded-md bg-amber-950 px-3 py-1 font-semibold text-white hover:bg-amber-900">
          {logged ? 'Voltar para minha frota' : `Criar conta grátis (${trialDays} dias)`}
        </a>
      </div>
      <div className="mx-auto max-w-7xl px-3 py-5 md:px-4 md:py-6">
        <header className="mb-5 flex items-center justify-between gap-3">
          <Logo sub />
          <div className="text-right text-sm text-blue-100">
            <p className="font-semibold text-white">Transportes Exemplo</p>
            <p className="text-xs">Coopervans Centro-Sul · Iguatu</p>
          </div>
        </header>
        <FleetProvider userId="demo" demo><FleetTabs /></FleetProvider>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
      <Toaster position="top-center" richColors />
    </AuthProvider>
  );
}
