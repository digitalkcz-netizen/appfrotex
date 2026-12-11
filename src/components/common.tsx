import { useState, type ReactNode } from 'react';
import { Edit2, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { useFleet } from '@/context/FleetContext';
import { makePeriod, type Period, type PeriodKey } from '@/lib/fleet';

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-blue-100">
      <Loader2 className="h-5 w-5 animate-spin" /> {label}
    </div>
  );
}

export function GradientCard({ color, label, value, hint }: { color: string; label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className={`rounded-xl bg-gradient-to-br ${color} p-5 text-white shadow-lg`}>
      <p className="text-sm opacity-90">{label}</p>
      <p className="mt-1 text-2xl font-bold md:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs opacity-80">{hint}</p>}
    </div>
  );
}

export function Field({ label, children, wide }: { label: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? 'md:col-span-2' : ''}`}>
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}

export function FormShell({ title, onSubmit, onCancel, saving, color, children, footer }: {
  title: string; onSubmit: (e: React.FormEvent) => void; onCancel: () => void; saving: boolean; color: string; children: ReactNode; footer?: ReactNode;
}) {
  return (
    <form onSubmit={onSubmit} className="rounded-xl bg-white p-5 shadow-lg md:p-6">
      <h3 className="mb-4 text-xl font-semibold text-gray-800">{title}</h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{children}</div>
      {footer}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className={`flex items-center gap-2 rounded-lg px-6 py-2.5 font-medium text-white transition-colors disabled:opacity-60 ${color}`}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar
        </button>
        <button type="button" onClick={onCancel} className="flex items-center gap-2 rounded-lg bg-gray-200 px-6 py-2.5 font-medium text-gray-800 hover:bg-gray-300">
          <X className="h-4 w-4" /> Cancelar
        </button>
      </div>
    </form>
  );
}

export function TableShell({ head, children, empty, isEmpty }: { head: string[]; children: ReactNode; empty: string; isEmpty: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-lg">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              {head.map((h) => (
                <th key={h} className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {isEmpty ? (
              <tr><td colSpan={head.length} className="px-4 py-10 text-center text-gray-500">{empty}</td></tr>
            ) : children}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function NeedVehicle() {
  return (
    <div className="rounded-xl border-l-4 border-blue-500 bg-blue-50 p-4 text-sm text-blue-900">
      Cadastre um veículo em <strong>Veículos</strong> antes de lançar a arrecadação.
    </div>
  );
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

export function AddButton({ onClick, label, color = 'bg-blue-600 hover:bg-blue-700', children }: { onClick: () => void; label: string; color?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      <button onClick={onClick} className={`flex items-center gap-2 rounded-lg px-5 py-3 font-medium text-white shadow-lg ${color}`}>
        <Plus className="h-5 w-5" /> {label}
      </button>
    </div>
  );
}

export function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex gap-3">
      <button onClick={onEdit} className="text-blue-600 hover:text-blue-900" title="Editar" aria-label={`Editar ${name}`}><Edit2 className="h-4 w-4" /></button>
      <button onClick={onDelete} className="text-red-600 hover:text-red-900" title="Excluir" aria-label={`Excluir ${name}`}><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

export const Badge = ({ tone, children }: { tone: 'green' | 'yellow' | 'gray' | 'red' | 'blue' | 'purple'; children: ReactNode }) => {
  const c = { green: 'bg-green-100 text-green-800', yellow: 'bg-yellow-100 text-yellow-800', gray: 'bg-gray-100 text-gray-700', red: 'bg-red-100 text-red-800', blue: 'bg-blue-100 text-blue-800', purple: 'bg-purple-100 text-purple-800' }[tone];
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${c}`}>{children}</span>;
};

export function VehicleSelect({ value, onChange, allowGeneral, required }: { value: string; onChange: (v: string) => void; allowGeneral?: boolean; required?: boolean }) {
  const { vehicles } = useFleet();
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)} required={required}>
      {allowGeneral ? <option value="">Geral (sem veículo)</option> : <option value="">Selecione o veículo</option>}
      {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate} — {v.model}</option>)}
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

/** Seletor de período usado no painel e nas listas. */
export function PeriodBar({ value, onChange, dark }: { value: Period; onChange: (p: Period) => void; dark?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className={`flex flex-wrap rounded-lg p-1 ${dark ? 'bg-white/10' : 'bg-gray-100'}`}>
        {PERIODS.map(([k, l]) => (
          <button key={k} type="button" onClick={() => onChange(makePeriod(k, value.from, value.to))}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${value.key === k ? 'bg-white text-blue-700 shadow' : dark ? 'text-blue-100 hover:bg-white/10' : 'text-gray-600 hover:bg-white'}`}>
            {l}
          </button>
        ))}
      </div>
      {value.key === 'custom' && (
        <div className="flex items-center gap-2">
          <input type="date" className="field !w-auto !py-1.5" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} aria-label="De" />
          <span className={dark ? 'text-blue-100' : 'text-gray-500'}>até</span>
          <input type="date" className="field !w-auto !py-1.5" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} aria-label="Até" />
        </div>
      )}
    </div>
  );
}
