import { useState, type ReactNode } from 'react';
import { Edit2, Loader2, Plus, Save, Trash2, X, type LucideIcon } from 'lucide-react';
import { useFleet } from '@/context/FleetContext';
import { makePeriod, type Period, type PeriodKey } from '@/lib/fleet';

/*
 * Padrão visual do FROTEX
 * - Fundo cinza claro, cartões brancos com borda fina.
 * - Uma cor de ação só: azul (btn.primary). Ações secundárias em branco com borda.
 * - Verde e vermelho só para dinheiro (entrada/saída) e para situação (ok/atrasado). Âmbar só para "atenção".
 */
export const btn = {
  primary: 'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60',
  secondary: 'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60',
  ghost: 'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100',
  danger: 'inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-50',
};
export const card = 'rounded-xl border border-slate-200 bg-white shadow-sm';
export const money = { in: 'text-emerald-700', out: 'text-rose-700' };

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-16 text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> {label}</div>;
}

/** Número de destaque. `tone` só pinta o valor (entrada, saída) — o cartão é sempre branco. */
export function Stat({ label, value, hint, icon: Icon, tone }: { label: string; value: ReactNode; hint?: ReactNode; icon?: LucideIcon; tone?: 'in' | 'out' | 'neg' }) {
  const c = tone === 'in' ? money.in : tone === 'out' || tone === 'neg' ? money.out : 'text-slate-900';
  return (
    <div className={`${card} p-4`}>
      <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">{Icon && <Icon className="h-3.5 w-3.5" />}{label}</p>
      <p className={`mt-1 text-xl font-bold md:text-2xl ${c}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Section({ title, icon: Icon, actions, children, flush }: { title?: ReactNode; icon?: LucideIcon; actions?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className={card}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 md:px-5">
          <h3 className="flex items-center gap-2 font-semibold text-slate-800">{Icon && <Icon className="h-4 w-4 text-slate-500" />}{title}</h3>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? '' : 'p-4 md:p-5'}>{children}</div>
    </section>
  );
}

export function Field({ label, children, wide, hint }: { label: ReactNode; children: ReactNode; wide?: boolean; hint?: ReactNode }) {
  return (
    <label className={`block ${wide ? 'md:col-span-2' : ''}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function FormShell({ title, onSubmit, onCancel, saving, children, footer, submitLabel = 'Salvar' }: {
  title: string; onSubmit: (e: React.FormEvent) => void; onCancel: () => void; saving: boolean; children: ReactNode; footer?: ReactNode; submitLabel?: string; color?: string;
}) {
  return (
    <form onSubmit={onSubmit} className={`${card} p-4 md:p-6`}>
      <h3 className="mb-4 text-lg font-semibold text-slate-900">{title}</h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{children}</div>
      {footer}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className={btn.primary}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {submitLabel}
        </button>
        <button type="button" onClick={onCancel} className={btn.secondary}><X className="h-4 w-4" /> Cancelar</button>
      </div>
    </form>
  );
}

export function TableShell({ head, children, empty, isEmpty }: { head: string[]; children: ReactNode; empty: ReactNode; isEmpty: boolean }) {
  return (
    <div className={`${card} overflow-hidden`}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>{head.map((h, i) => <th key={h + i} className="whitespace-nowrap px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isEmpty ? <tr><td colSpan={head.length} className="px-4 py-10 text-center text-slate-500">{empty}</td></tr> : children}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function NeedVehicle() {
  return <Notice>Cadastre um veículo em <strong>Frota</strong> antes de começar.</Notice>;
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' | 'danger' }) {
  const c = { info: 'border-blue-200 bg-blue-50 text-blue-900', warn: 'border-amber-200 bg-amber-50 text-amber-900', danger: 'border-rose-200 bg-rose-50 text-rose-900' }[tone];
  return <div className={`rounded-lg border p-3 text-sm ${c}`}>{children}</div>;
}

/** Estado padrão de um formulário de cadastro/edição. */
export function useCrud<F>(blank: () => F) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [form, setForm] = useState<F>(blank);
  const [saving, setSaving] = useState(false);
  const reset = () => { setForm(blank()); setOpen(false); setEditingId(undefined); };
  return {
    open, editingId, form, saving, reset,
    set: (patch: Partial<F>) => setForm((f) => ({ ...f, ...patch })),
    start: (f?: F, id?: string) => { setForm(f ?? blank()); setEditingId(id); setOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' }); },
    run: async (fn: () => Promise<boolean>) => { setSaving(true); const ok = await fn(); setSaving(false); if (ok) reset(); },
  };
}

/** Barra de ações no topo de uma lista: filtros/infos à esquerda, botão principal à direita. */
export function AddButton({ onClick, label, children }: { onClick: () => void; label: string; color?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">{children}</div>
      <button onClick={onClick} className={btn.primary}><Plus className="h-4 w-4" /> {label}</button>
    </div>
  );
}

export function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex gap-1">
      <button onClick={onEdit} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900" title="Editar" aria-label={`Editar ${name}`}><Edit2 className="h-4 w-4" /></button>
      <button onClick={onDelete} className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700" title="Excluir" aria-label={`Excluir ${name}`}><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

type Tone = 'neutral' | 'ok' | 'warn' | 'danger' | 'info';
export const Badge = ({ tone = 'neutral', children }: { tone?: Tone | 'green' | 'yellow' | 'gray' | 'red' | 'blue' | 'purple'; children: ReactNode }) => {
  const map: Record<string, string> = {
    neutral: 'bg-slate-100 text-slate-700', gray: 'bg-slate-100 text-slate-700', purple: 'bg-slate-100 text-slate-700',
    ok: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', green: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    warn: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200', yellow: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    danger: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200', red: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
    info: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200', blue: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
  };
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${map[tone]}`}>{children}</span>;
};

/** Abas internas de uma seção (ex.: Arrecadação | Despesas). */
export function SubTabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string, number?][] }) {
  return (
    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
      {items.map(([k, l, count]) => (
        <button key={k} type="button" onClick={() => onChange(k)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${value === k ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
          {l}{count != null && <span className={`ml-1.5 text-xs ${value === k ? 'text-slate-300' : 'text-slate-400'}`}>{count}</span>}
        </button>
      ))}
    </div>
  );
}

export function VehicleSelect({ value, onChange, allowGeneral, required }: { value: string; onChange: (v: string) => void; allowGeneral?: boolean; required?: boolean }) {
  const { vehicles } = useFleet();
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)} required={required}>
      <option value="">{allowGeneral ? 'Geral (sem veículo)' : 'Selecione o veículo'}</option>
      {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate} — {v.model}</option>)}
    </select>
  );
}

export function LineSelect({ value, onChange, required, empty = 'Selecione a linha' }: { value: string; onChange: (v: string) => void; required?: boolean; empty?: string }) {
  const { lines } = useFleet();
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)} required={required}>
      <option value="">{empty}</option>
      {lines.filter((l) => l.active || l.id === value).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
    </select>
  );
}

export function PersonSelect({ value, onChange, roles, empty = 'Ninguém' }: { value: string; onChange: (v: string) => void; roles?: string[]; empty?: string }) {
  const { team } = useFleet();
  const list = team.filter((p) => (p.active || p.id === value) && (!roles || roles.includes(p.role)));
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{empty}</option>
      {list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}

const PERIODS: [PeriodKey, string][] = [['today', 'Hoje'], ['week', 'Semana'], ['month', 'Mês'], ['last30', '30 dias'], ['year', 'Ano'], ['custom', 'Período']];

export function PeriodBar({ value, onChange }: { value: Period; onChange: (p: Period) => void; dark?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
        {PERIODS.map(([k, l]) => (
          <button key={k} type="button" onClick={() => onChange(makePeriod(k, value.from, value.to))}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${value.key === k ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{l}</button>
        ))}
      </div>
      {value.key === 'custom' && (
        <div className="flex items-center gap-2">
          <input type="date" className="field !w-auto !py-1.5" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} aria-label="De" />
          <span className="text-slate-500">até</span>
          <input type="date" className="field !w-auto !py-1.5" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} aria-label="Até" />
        </div>
      )}
    </div>
  );
}

export function Plus2() { return <Plus className="h-4 w-4" />; }
