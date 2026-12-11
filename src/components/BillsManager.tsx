import { useMemo, useState } from 'react';
import { AlertTriangle, BellRing, CheckCircle2, Repeat } from 'lucide-react';
import { toast } from 'sonner';
import { useFleet, type Bill } from '@/context/FleetContext';
import { COOP_TAX, RECUR_LABEL, addDays, daysBetween } from '@/lib/fleet';
import { brl, fmtDate, parseMoney, today } from '@/lib/format';
import { AddButton, Badge, Field, FormShell, PersonSelect, RowActions, TableShell, VehicleSelect, useCrud } from './common';
import { CategorySelect } from './ExpenseManager';

const blank = () => ({ description: '', category: COOP_TAX, vehicle_id: '', person_id: '', amount: '', due_date: today(), recurrence: 'monthly' as Bill['recurrence'] });

/** Atalhos para os vencimentos mais comuns do transporte complementar. */
const PRESETS: { label: string; category: string; recurrence: Bill['recurrence'] }[] = [
  { label: 'Taxa da cooperativa', category: COOP_TAX, recurrence: 'monthly' },
  { label: 'Parcela do financiamento', category: 'Financiamento/Parcela', recurrence: 'monthly' },
  { label: 'Seguro', category: 'Seguro', recurrence: 'yearly' },
  { label: 'IPVA', category: 'IPVA', recurrence: 'yearly' },
  { label: 'Licenciamento', category: 'Licenciamento', recurrence: 'yearly' },
  { label: 'Vistoria ARCE/DETRAN', category: 'Vistoria (ARCE/DETRAN)', recurrence: 'yearly' },
  { label: 'Salário do motorista', category: 'Motorista', recurrence: 'monthly' },
  { label: 'Rastreador', category: 'Rastreador/Monitoramento', recurrence: 'monthly' },
];

export function dueText(d: string) {
  const n = daysBetween(today(), d);
  if (n < 0) return { text: `venceu há ${-n} dia${n === -1 ? '' : 's'}`, tone: 'red' as const };
  if (n === 0) return { text: 'vence hoje', tone: 'red' as const };
  if (n <= 7) return { text: `vence em ${n} dia${n === 1 ? '' : 's'}`, tone: 'yellow' as const };
  return { text: `em ${n} dias`, tone: 'gray' as const };
}

export function BillsManager() {
  const { bills, plate, save, remove, payBill } = useFleet();
  const c = useCrud(blank);
  const f = c.form;
  const [tab, setTab] = useState<'open' | 'paid'>('open');
  const [paying, setPaying] = useState<Bill | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = f.amount ? parseMoney(f.amount) : 0;
    if (!Number.isFinite(amount) || amount < 0) return toast.error('Informe um valor válido.');
    c.run(() => save('bills', {
      description: f.description.trim(), category: f.category, vehicle_id: f.vehicle_id || null, person_id: f.person_id || null,
      amount, due_date: f.due_date, recurrence: f.recurrence,
    }, c.editingId));
  };

  const edit = (b: Bill) => c.start({
    description: b.description, category: b.category, vehicle_id: b.vehicle_id ?? '', person_id: b.person_id ?? '',
    amount: b.amount ? String(b.amount).replace('.', ',') : '', due_date: b.due_date, recurrence: b.recurrence,
  }, b.id);

  const open = bills.filter((b) => !b.paid_at);
  const paid = useMemo(() => bills.filter((b) => b.paid_at).sort((a, b) => (b.paid_at! > a.paid_at! ? 1 : -1)), [bills]);
  const t = today();
  const sum = (l: Bill[]) => l.reduce((s, b) => s + b.amount, 0);
  const overdue = open.filter((b) => b.due_date < t), week = open.filter((b) => b.due_date >= t && b.due_date <= addDays(t, 7));
  const month = open.filter((b) => b.due_date >= t && b.due_date <= addDays(t, 30));
  const list = tab === 'open' ? open : paid;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat icon={AlertTriangle} tone="from-red-600 to-red-700" label="Vencidas" count={overdue.length} value={sum(overdue)} />
        <Stat icon={BellRing} tone="from-amber-500 to-orange-600" label="Próximos 7 dias" count={week.length} value={sum(week)} />
        <Stat icon={Repeat} tone="from-slate-600 to-slate-700" label="Próximos 30 dias" count={month.length} value={sum(month)} />
      </div>

      {!c.open && (
        <AddButton onClick={() => c.start()} label="Nova conta / lembrete" color="bg-amber-600 hover:bg-amber-700">
          <div className="flex rounded-lg bg-white/10 p-1 text-sm">
            {(['open', 'paid'] as const).map((k) => (
              <button key={k} onClick={() => setTab(k)} className={`rounded-md px-3 py-1.5 font-medium ${tab === k ? 'bg-white text-slate-900' : 'text-white'}`}>
                {k === 'open' ? `Em aberto (${open.length})` : `Pagas (${paid.length})`}
              </button>
            ))}
          </div>
        </AddButton>
      )}

      {c.open && (
        <FormShell title={c.editingId ? 'Editar conta' : 'Nova conta a pagar'} onSubmit={submit} onCancel={c.reset} saving={c.saving} color="bg-amber-600 hover:bg-amber-700"
          footer={!c.editingId && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-gray-500">Atalhos</p>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button type="button" key={p.label} onClick={() => c.set({ description: p.label, category: p.category, recurrence: p.recurrence })}
                    className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:border-amber-500 hover:bg-amber-50">{p.label}</button>
                ))}
              </div>
            </div>
          )}>
          <Field label="Descrição"><input className="field" value={f.description} placeholder="Ex.: Parcela da Sprinter" onChange={(e) => c.set({ description: e.target.value })} required /></Field>
          <Field label="Categoria"><CategorySelect value={f.category} onChange={(v) => c.set({ category: v })} /></Field>
          <Field label="Vencimento"><input className="field" type="date" value={f.due_date} onChange={(e) => c.set({ due_date: e.target.value })} required /></Field>
          <Field label="Valor (R$)"><input className="field" inputMode="decimal" value={f.amount} placeholder="0,00" onChange={(e) => c.set({ amount: e.target.value })} /></Field>
          <Field label="Veículo"><VehicleSelect value={f.vehicle_id} onChange={(v) => c.set({ vehicle_id: v })} allowGeneral /></Field>
          <Field label="Repetir">
            <select className="field" value={f.recurrence} onChange={(e) => c.set({ recurrence: e.target.value as Bill['recurrence'] })}>
              {Object.entries(RECUR_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          {['Motorista', 'Cobrador'].includes(f.category) && (
            <Field label="Pagar a"><PersonSelect value={f.person_id} onChange={(v) => c.set({ person_id: v })} empty="Selecione" /></Field>
          )}
        </FormShell>
      )}

      {paying && <PayDialog bill={paying} onClose={() => setPaying(null)} onPay={async (d, a) => { if (await payBill(paying, d, a)) setPaying(null); }} />}

      <TableShell head={tab === 'open' ? ['Vencimento', 'Conta', 'Veículo', 'Valor', '', ''] : ['Paga em', 'Conta', 'Veículo', 'Valor', '', '']}
        isEmpty={list.length === 0} empty={tab === 'open' ? 'Nenhuma conta em aberto. Cadastre IPVA, seguro, parcelas e taxas para ser avisado.' : 'Nenhuma conta paga ainda.'}>
        {list.map((b) => {
          const d = dueText(b.due_date);
          return (
            <tr key={b.id} className="hover:bg-gray-50">
              <td className="whitespace-nowrap px-4 py-3">
                <p className="text-gray-900">{fmtDate(b.paid_at ?? b.due_date)}</p>
                {!b.paid_at && <Badge tone={d.tone}>{d.text}</Badge>}
              </td>
              <td className="px-4 py-3">
                <p className="font-medium text-gray-900">{b.description}</p>
                <p className="text-xs text-gray-500">{b.category}{b.recurrence !== 'none' && ` · ${RECUR_LABEL[b.recurrence].toLowerCase()}`}</p>
              </td>
              <td className="px-4 py-3 text-gray-600">{plate(b.vehicle_id)}</td>
              <td className="whitespace-nowrap px-4 py-3 font-semibold text-gray-900">{b.amount ? brl(b.amount) : '—'}</td>
              <td className="px-4 py-3">
                {!b.paid_at ? (
                  <button onClick={() => setPaying(b)} className="flex items-center gap-1 whitespace-nowrap rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Marcar paga
                  </button>
                ) : <Badge tone="green">Lançada nas despesas</Badge>}
              </td>
              <td className="px-4 py-3">
                <RowActions name={b.description} onEdit={() => edit(b)} onDelete={() => confirm(`Excluir "${b.description}"?${b.paid_at ? '\nA despesa lançada continua.' : ''}`) && remove('bills', b.id)} />
              </td>
            </tr>
          );
        })}
      </TableShell>
    </div>
  );
}

function Stat({ icon: Icon, tone, label, count, value }: { icon: typeof AlertTriangle; tone: string; label: string; count: number; value: number }) {
  return (
    <div className={`rounded-xl bg-gradient-to-br ${tone} p-4 text-white shadow-lg`}>
      <p className="flex items-center gap-2 text-sm opacity-90"><Icon className="h-4 w-4" />{label}</p>
      <p className="mt-1 text-2xl font-bold">{brl(value)}</p>
      <p className="text-xs opacity-80">{count} conta(s)</p>
    </div>
  );
}

function PayDialog({ bill, onClose, onPay }: { bill: Bill; onClose: () => void; onPay: (date: string, amount: number) => Promise<void> }) {
  const [date, setDate] = useState(today());
  const [amount, setAmount] = useState(bill.amount ? String(bill.amount).replace('.', ',') : '');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const a = parseMoney(amount);
    if (!Number.isFinite(a) || a <= 0) return toast.error('Informe o valor pago.');
    setBusy(true); await onPay(date, a); setBusy(false);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
        <div>
          <h3 className="text-lg font-bold text-gray-900">Pagar "{bill.description}"</h3>
          <p className="text-sm text-gray-500">Vira uma despesa{bill.recurrence !== 'none' ? ' e a próxima conta é agendada automaticamente' : ''}.</p>
        </div>
        <Field label="Data do pagamento"><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
        <Field label="Valor pago (R$)"><input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus required /></Field>
        <div className="flex gap-3">
          <button disabled={busy} className="flex-1 rounded-lg bg-green-600 py-2.5 font-semibold text-white hover:bg-green-700 disabled:opacity-60">Confirmar pagamento</button>
          <button type="button" onClick={onClose} className="rounded-lg bg-gray-200 px-4 py-2.5 font-medium text-gray-800">Cancelar</button>
        </div>
      </form>
    </div>
  );
}
