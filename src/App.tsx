import { useEffect, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { ArrowLeftRight, BellRing, CalendarCheck, LayoutDashboard, LogOut, Route, Shield, Trophy, Truck, UserCircle, UserCog } from 'lucide-react';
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
import { Spinner, SubTabs } from '@/components/common';
import { LinesManager } from '@/components/LinesManager';
import { TodayFlow } from '@/components/TodayFlow';

const TABS = [
  { id: 'today', label: 'Hoje', icon: CalendarCheck },
  { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
  { id: 'lines', label: 'Linhas', icon: Route },
  { id: 'entries', label: 'Lançamentos', icon: ArrowLeftRight },
  { id: 'bills', label: 'Contas', icon: BellRing },
  { id: 'fleet', label: 'Frota', icon: Truck },
  { id: 'performance', label: 'Desempenho', icon: Trophy },
] as const;
type TabId = (typeof TABS)[number]['id'];

function Entries() {
  const { incomes, expenses } = useFleet();
  const [t, setT] = useState<'in' | 'out'>('in');
  return <div className="space-y-5"><SubTabs value={t} onChange={setT} items={[['in', 'Arrecadação', incomes.length], ['out', 'Despesas', expenses.length]]} />{t === 'in' ? <IncomeManager /> : <ExpenseManager />}</div>;
}
function Fleet() {
  const { vehicles, team } = useFleet();
  const [t, setT] = useState<'v' | 't'>('v');
  return <div className="space-y-5"><SubTabs value={t} onChange={setT} items={[['v', 'Veículos', vehicles.length], ['t', 'Equipe', team.length]]} />{t === 'v' ? <VehicleManager /> : <TeamManager />}</div>;
}
function Performance() {
  const [t, setT] = useState<'r' | 'd'>('r');
  return <div className="space-y-5"><SubTabs value={t} onChange={setT} items={[['r', 'Ranking'], ['d', 'Dicas para lucrar mais']]} />{t === 'r' ? <RankingView /> : <TipsView />}</div>;
}

const TITLES: Record<TabId, [string, string]> = {
  today: ['Rotina do dia', 'Saída dos carros, viagens e acerto com o motorista, em ordem.'],
  dashboard: ['Painel', 'Quanto a frota arrecadou, gastou e lucrou no período.'],
  lines: ['Linhas e horários', 'Trajetos, tarifas, escala de saídas e o resultado de cada linha.'],
  entries: ['Lançamentos', 'Tudo que entrou e saiu, inclusive o que veio dos fechamentos do dia.'],
  bills: ['Contas a pagar', 'Lembretes de vencimento: taxa da cooperativa, parcelas, seguro, IPVA.'],
  fleet: ['Frota', 'Veículos e equipe.'],
  performance: ['Desempenho', 'Comparativo entre carros e motoristas.'],
};

function FleetTabs() {
  const { loading, alerts } = useFleet();
  const [tab, setTab] = useState<TabId>('today');
  const go = (t: string) => { setTab(t as TabId); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const due = alerts.overdue.length + alerts.soon.length;
  const view = {
    today: <TodayFlow />, dashboard: <Dashboard go={go} />, lines: <LinesManager />, entries: <Entries />,
    bills: <BillsManager />, fleet: <Fleet />, performance: <Performance />,
  }[tab];
  return (
    <>
      <nav className="sticky top-0 z-20 border-b border-slate-200 bg-white" aria-label="Seções">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-2 md:px-4">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}
              className={`relative flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
                tab === id ? 'border-blue-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
              <Icon className="h-4 w-4" />{label}
              {id === 'bills' && due > 0 && (
                <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white ${alerts.overdue.length ? 'bg-rose-600' : 'bg-amber-500'}`}>{due}</span>
              )}
            </button>
          ))}
        </div>
      </nav>
      <main className="mx-auto max-w-7xl px-3 py-5 md:px-4 md:py-6">
        <div className="mb-5">
          <h2 className="text-xl font-bold text-slate-900 md:text-2xl">{TITLES[tab][0]}</h2>
          <p className="text-sm text-slate-500">{TITLES[tab][1]}</p>
        </div>
        {loading ? <Spinner /> : view}
      </main>
    </>
  );
}

function UserMenu({ profile, onLogout }: { profile: Profile; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const admin = profile.role === 'admin';
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm text-white hover:bg-white/10">
        {admin ? <Shield className="h-5 w-5" /> : <UserCircle className="h-5 w-5" />}
        <span className="hidden font-medium sm:inline">{profile.name.split(' ')[0]}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-2 w-64 rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="border-b border-slate-200 p-4">
              <p className="font-semibold text-slate-800">{profile.name}</p>
              <p className="text-sm text-slate-600">{profile.email}</p>
              {(profile.cooperative || profile.city) && <p className="text-xs text-slate-500">{[profile.cooperative, profile.city].filter(Boolean).join(' · ')}</p>}
              {admin ? <span className="mt-2 inline-block rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">Administrador</span> : (
                <p className="mt-1 text-xs text-slate-500">
                  {PLAN_LABEL[profile.plan]}{profile.access_until ? ` · até ${fmtDate(profile.access_until)}` : ''}
                </p>
              )}
            </div>
            <button onClick={() => { setOpen(false); setEditing(true); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-slate-700 hover:bg-slate-50">
              <UserCog className="h-4 w-4" /> Meus dados
            </button>
            <button onClick={() => confirm('Sair da conta?') && onLogout()} className="flex w-full items-center gap-2 px-4 py-3 text-left text-rose-700 hover:bg-rose-50">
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
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
        <h2 className="text-xl font-bold text-slate-900">Criar nova senha</h2>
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

  if (loading) return <div className="min-h-screen bg-slate-100"><Spinner /></div>;
  if (recovery && session) return <NewPassword onDone={() => setRecovery(false)} />;
  if (!session) return <AuthPage trialDays={settings?.trial_days ?? 7} />;
  if (!profile) return <div className="min-h-screen bg-slate-100"><Spinner label="Preparando sua conta…" /></div>;

  const admin = profile.role === 'admin';
  const state = accessState(profile);
  if (!admin && (state === 'blocked' || state === 'inactive')) return <BlockedScreen profile={profile} settings={settings} onLogout={signOut} />;

  const showAdmin = admin && adminView === 'admin';
  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-3 md:px-4">
          <Logo sub />
          <div className="flex items-center gap-2">
            {admin && (
              <div className="flex rounded-lg border border-white/15 p-0.5 text-sm">
                {(['admin', 'app'] as const).map((v) => (
                  <button key={v} onClick={() => setAdminView(v)} className={`rounded-md px-3 py-1.5 font-medium ${adminView === v ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'}`}>
                    {v === 'admin' ? 'Admin' : 'Minha frota'}
                  </button>
                ))}
              </div>
            )}
            <UserMenu profile={profile} onLogout={signOut} />
          </div>
        </div>
      </header>

      {!admin && <div className="mx-auto max-w-7xl px-3 pt-4 md:px-4"><PlanBanner profile={profile} settings={settings} /></div>}

      {showAdmin
        ? <main className="mx-auto max-w-7xl px-3 py-5 md:px-4 md:py-6"><AdminPanel /></main>
        : <FleetProvider userId={profile.id}><FleetTabs /></FleetProvider>}

      <footer className="pb-6 text-center text-xs text-slate-500">
        FROTEX · <a href="/termos" className="underline">Termos</a> · <a href="/privacidade" className="underline">Privacidade</a>
      </footer>
    </div>
  );
}

function DemoShell({ trialDays, logged }: { trialDays: number; logged: boolean }) {
  return (
    <div className="min-h-screen bg-slate-100">
      <div className="bg-blue-600 px-4 py-2 text-center text-sm text-white">
        Demonstração com dados de exemplo — pode mexer à vontade, nada fica salvo.{' '}
        <a href="/" className="ml-1 inline-block rounded-md bg-white px-3 py-1 font-semibold text-blue-700 hover:bg-blue-50">
          {logged ? 'Voltar para minha frota' : `Criar conta grátis (${trialDays} dias)`}
        </a>
      </div>
      <header className="bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-3 md:px-4">
          <Logo sub />
          <div className="text-right text-sm text-slate-300">
            <p className="font-semibold text-white">Transportes Exemplo</p>
            <p className="text-xs">Coopervans Centro-Sul · Iguatu</p>
          </div>
        </div>
      </header>
      <FleetProvider userId="demo" demo><FleetTabs /></FleetProvider>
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
