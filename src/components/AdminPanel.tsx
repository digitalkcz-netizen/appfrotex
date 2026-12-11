import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarPlus, CheckCircle, Clock, Edit2, Loader2, Power, Save, Search, Settings2, Trash2, Users, X, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { accessState, daysLeft, loadSettings, type Plan, type Settings } from '@/lib/billing';
import { brl, fmtDate } from '@/lib/format';
import type { Profile } from '@/context/AuthContext';
import { PlanBadge } from './Subscription';

type AdminUser = Profile & { vehicles: number; entries: number; last_activity: string | null };
type Filter = 'all' | 'trial' | 'active' | 'overdue' | 'blocked' | 'inactive';

const rpc = async (fn: string, args: Record<string, unknown>) => {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) { toast.error(error.message); throw error; }
  return data;
};

export function AdminPanel() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_users');
    if (error) toast.error('Não foi possível carregar os usuários.');
    setUsers((data as AdminUser[]) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const withState = users.map((u) => ({ ...u, state: accessState(u) }));
  const count = (s: Filter) => (s === 'all' ? withState.length : withState.filter((u) => u.state === s).length);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return withState
      .filter((u) => filter === 'all' || u.state === filter)
      .filter((u) => !t || u.name.toLowerCase().includes(t) || u.email.toLowerCase().includes(t) || (u.phone ?? '').includes(t) || (u.cooperative ?? '').toLowerCase().includes(t) || (u.city ?? '').toLowerCase().includes(t));
  }, [withState, filter, q]);

  const grant = async (u: AdminUser, days: number, plan: Plan) => {
    if (!confirm(`Adicionar ${days === 365 ? '1 ano' : `${days} dias`} de acesso para ${u.name}?`)) return;
    await rpc('admin_grant_access', { p_user: u.id, p_days: days, p_plan: plan });
    toast.success('Acesso liberado.');
    load();
  };
  const toggle = async (u: AdminUser) => {
    const next = u.status === 'active' ? 'inactive' : 'active';
    if (!confirm(next === 'inactive' ? `Desativar ${u.name}? Ele não vai conseguir usar o app.` : `Reativar ${u.name}?`)) return;
    await rpc('admin_set_status', { p_user: u.id, p_status: next });
    load();
  };
  const del = async (u: AdminUser) => {
    if (prompt(`Isso apaga a conta de ${u.name} e TODOS os veículos e lançamentos dele, sem volta.\n\nPara confirmar, digite EXCLUIR:`) !== 'EXCLUIR') return;
    await rpc('admin_delete_user', { p_user: u.id });
    toast.success('Conta excluída.');
    load();
  };

  const tiles: { id: Filter; label: string; icon: typeof Users }[] = [
    { id: 'all', label: 'Total', icon: Users },
    { id: 'trial', label: 'Em teste', icon: Clock },
    { id: 'active', label: 'Pagantes', icon: CheckCircle },
    { id: 'overdue', label: 'Vencidos', icon: Clock },
    { id: 'blocked', label: 'Bloqueados', icon: XCircle },
    { id: 'inactive', label: 'Desativados', icon: Power },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Cooperados</h2>
          <p className="text-sm text-slate-500">Contas, testes grátis e assinaturas do FROTEX</p>
        </div>
        <button onClick={() => setSettingsOpen(true)} className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          <Settings2 className="h-4 w-4" /> Preços e cobrança
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {tiles.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setFilter(id)} className={`rounded-xl border p-4 text-left transition-colors ${filter === id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'}`}>
            <Icon className="mb-2 h-4 w-4 opacity-70" />
            <p className="text-2xl font-bold">{count(id)}</p>
            <p className="text-sm opacity-90">{label}</p>
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h3 className="font-semibold text-slate-800">{shown.length} conta(s)</h3>
          <label className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="field w-64 pl-9" placeholder="Buscar nome, e-mail, cooperativa ou cidade" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr>{['Cooperado', 'Cadastro', 'Situação', 'Acesso até', 'Uso', 'Ações'].map((h) => (
                <th key={h} className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">{h}</th>
              ))}</tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr><td colSpan={6} className="py-10 text-center text-slate-500"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
              ) : shown.length === 0 ? (
                <tr><td colSpan={6} className="py-10 text-center text-slate-500">Nenhuma conta aqui.</td></tr>
              ) : shown.map((u) => {
                const left = daysLeft(u.access_until);
                return (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{u.name}</p>
                      <p className="text-slate-500">{u.email}</p>
                      {u.phone && <p className="text-xs text-slate-400">{u.phone}</p>}
                      {(u.cooperative || u.city) && <p className="text-xs text-slate-500">{[u.cooperative, u.city].filter(Boolean).join(' · ')}</p>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">{fmtDate(u.created_at)}</td>
                    <td className="px-4 py-3"><PlanBadge profile={u} /></td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {u.access_until ? (
                        <>
                          <p className="text-slate-900">{fmtDate(u.access_until)}</p>
                          {left !== null && <p className={`text-xs ${left <= 3 ? 'font-medium text-amber-700' : 'text-slate-500'}`}>
                            {left > 0 ? `${left} dia(s) restante(s)` : left === 0 ? 'vence hoje' : `venceu há ${-left} dia(s)`}</p>}
                        </>
                      ) : <span className="text-xs text-slate-400">—</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {u.vehicles} veículo(s) · {u.entries} lanç.<br />{u.last_activity ? `último: ${fmtDate(u.last_activity)}` : 'sem lançamentos'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button onClick={() => grant(u, 30, 'manual')} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50" title="Adicionar 30 dias">
                          <CalendarPlus className="mr-1 inline h-3 w-3" />30 dias</button>
                        <button onClick={() => grant(u, 365, 'manual')} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50" title="Adicionar 1 ano">
                          <CalendarPlus className="mr-1 inline h-3 w-3" />1 ano</button>
                        <button onClick={() => setEditing(u)} className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200" title="Editar" aria-label="Editar"><Edit2 className="h-3.5 w-3.5" /></button>
                        <button onClick={() => toggle(u)} className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200" title={u.status === 'active' ? 'Desativar' : 'Reativar'} aria-label="Ativar ou desativar"><Power className="h-3.5 w-3.5" /></button>
                        <button onClick={() => del(u)} className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700" title="Excluir" aria-label="Excluir"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {editing && <EditUser user={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button onClick={onClose} aria-label="Fechar" className="text-slate-500 hover:text-slate-800"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EditUser({ user, onClose, onSaved }: { user: AdminUser; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: user.name, phone: user.phone ?? '', plan: user.plan, until: user.access_until ? user.access_until.slice(0, 10) : '',
  });
  const [saving, setSaving] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await rpc('admin_update_user', {
        p_user: user.id, p_name: form.name.trim(), p_phone: form.phone.trim() || null, p_plan: form.plan,
        p_until: form.until ? new Date(form.until + 'T23:59:59').toISOString() : null,
      });
      toast.success('Conta atualizada.');
      onSaved();
    } catch { setSaving(false); }
  };
  return (
    <Modal title={`Editar ${user.email}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Nome</span>
          <input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
        <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">WhatsApp</span>
          <input className="field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Plano</span>
          <select className="field" value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value as Plan })}>
            <option value="trial">Teste grátis</option><option value="mensal">Mensal</option><option value="anual">Anual</option><option value="manual">Liberado pelo admin</option>
          </select></label>
        <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Acesso até</span>
          <input className="field" type="date" value={form.until} onChange={(e) => setForm({ ...form, until: e.target.value })} /></label>
        <p className="text-xs text-slate-500">O e-mail de login não pode ser trocado por aqui.</p>
        <button disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar
        </button>
      </form>
    </Modal>
  );
}

function SettingsModal({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState<Settings | null>(null);
  const [form, setForm] = useState({ monthly: '', yearly: '', trial: '', wa: '', on: false });
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    loadSettings().then((x) => {
      if (!x) return;
      setS(x);
      setForm({ monthly: String(x.price_monthly_cents / 100), yearly: String(x.price_yearly_cents / 100), trial: String(x.trial_days), wa: x.support_whatsapp ?? '', on: x.billing_on });
    });
  }, []);
  const cents = (v: string) => Math.round(Number(v.replace(',', '.')) * 100);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = cents(form.monthly), y = cents(form.yearly), t = Number(form.trial);
    if (!(m > 0 && y > 0 && t >= 0)) { toast.error('Confira os valores.'); return; }
    setSaving(true);
    try {
      await rpc('admin_update_settings', { p_monthly: m, p_yearly: y, p_trial_days: t, p_billing_on: form.on, p_whatsapp: form.wa.trim() || null });
      toast.success('Configurações salvas.');
      onClose();
    } catch { setSaving(false); }
  };
  return (
    <Modal title="Preços e cobrança" onClose={onClose}>
      {!s ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Mensal (R$)</span>
              <input className="field" inputMode="decimal" value={form.monthly} onChange={(e) => setForm({ ...form, monthly: e.target.value })} /></label>
            <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Anual (R$)</span>
              <input className="field" inputMode="decimal" value={form.yearly} onChange={(e) => setForm({ ...form, yearly: e.target.value })} /></label>
          </div>
          <p className="text-xs text-slate-500">Mensal × 12 = {brl(cents(form.monthly) / 100 * 12)}. Desconto do anual: {
            cents(form.monthly) > 0 ? `${Math.round((1 - cents(form.yearly) / (cents(form.monthly) * 12)) * 100)}%` : '—'}</p>
          <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Dias de teste grátis (novas contas)</span>
            <input className="field" type="number" min={0} max={60} value={form.trial} onChange={(e) => setForm({ ...form, trial: e.target.value })} /></label>
          <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">WhatsApp do suporte (com DDD)</span>
            <input className="field" placeholder="5588999999999" value={form.wa} onChange={(e) => setForm({ ...form, wa: e.target.value })} /></label>
          <label className="flex items-start gap-3 rounded-lg bg-slate-50 p-3">
            <input type="checkbox" className="mt-1 h-4 w-4" checked={form.on} onChange={(e) => setForm({ ...form, on: e.target.checked })} />
            <span className="text-sm text-slate-700"><strong>Cobrança pela InfinitePay ligada.</strong> Desligada, o cooperado vê o botão de assinar pelo WhatsApp e você libera o acesso aqui no painel.</span>
          </label>
          <button disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar
          </button>
        </form>
      )}
    </Modal>
  );
}
