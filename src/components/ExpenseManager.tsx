import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useFleet, type Expense } from '@/context/FleetContext';
import { EXPENSE_CATEGORIES, EXPENSE_GROUPS, FUEL, inPeriod, makePeriod } from '@/lib/fleet';
import { brl, fmtDate, parseMoney, today } from '@/lib/format';
import { AddButton, Field, FormShell, PeriodBar, PersonSelect, RowActions, TableShell, VehicleSelect, useCrud } from './common';

const blank = () => ({ date: today(), vehicle_id: '', person_id: '', category: FUEL, description: '', amount: '', liters: '', odometer: '' });
const PEOPLE_CATS = ['Motorista', 'Cobrador', 'Encargos/INSS'];

export function CategorySelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      {EXPENSE_GROUPS.map((g) => (
        <optgroup key={g.group} label={g.group}>{g.items.map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>
      ))}
      {!EXPENSE_CATEGORIES.includes(value) && <option value={value}>{value}</option>}
    </select>
  );
}

export function ExpenseManager() {
  const { vehicles, expenses, plate, person, save, remove } = useFleet();
  const c = useCrud(blank);
  const f = c.form;
  const [period, setPeriod] = useState(makePeriod('month'));
  const [vf, setVf] = useState('all');
  const [cf, setCf] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseMoney(f.amount);
    if (!Number.isFinite(amount) || amount <= 0) return toast.error('Informe um valor maior que zero.');
    const liters = f.liters ? parseMoney(f.liters) : null;
    c.run(() => save('expenses', {
      date: f.date, vehicle_id: f.vehicle_id || null, person_id: f.person_id || null, category: f.category,
      description: f.description.trim(), amount,
      liters: f.category === FUEL && liters && Number.isFinite(liters) ? liters : null,
      odometer: f.odometer ? Number(f.odometer) : null,
    }, c.editingId));
  };

  const edit = (x: Expense) => c.start({
    date: x.date, vehicle_id: x.vehicle_id ?? '', person_id: x.person_id ?? '', category: x.category, description: x.description,
    amount: String(x.amount).replace('.', ','), liters: x.liters != null ? String(x.liters).replace('.', ',') : '', odometer: x.odometer != null ? String(x.odometer) : '',
  }, x.id);

  const list = useMemo(() => expenses.filter((x) =>
    inPeriod(x.date, period) && (vf === 'all' || (vf === 'general' ? !x.vehicle_id : x.vehicle_id === vf)) && (!cf || x.category === cf),
  ), [expenses, period, vf, cf]);
  const total = list.reduce((s, x) => s + x.amount, 0);

  const amt = parseMoney(f.amount), lit = parseMoney(f.liters);
  const perLiter = f.category === FUEL && Number.isFinite(amt) && Number.isFinite(lit) && lit > 0 ? amt / lit : null;

  return (
    <div className="space-y-6">
      {!c.open && (
        <AddButton onClick={() => c.start({ ...blank(), ...(vehicles.length === 1 ? { vehicle_id: vehicles[0].id } : {}) })} label="Lançar despesa" color="bg-red-600 hover:bg-red-700">
          <p className="text-sm text-blue-100">Contas com vencimento (IPVA, parcela, seguro) ficam melhor em <strong className="text-white">Contas</strong>.</p>
        </AddButton>
      )}

      {c.open && (
        <FormShell title={c.editingId ? 'Editar despesa' : 'Nova despesa'} onSubmit={submit} onCancel={c.reset} saving={c.saving} color="bg-red-600 hover:bg-red-700">
          <Field label="Data"><input className="field" type="date" value={f.date} onChange={(e) => c.set({ date: e.target.value })} required /></Field>
          <Field label="Veículo"><VehicleSelect value={f.vehicle_id} onChange={(v) => c.set({ vehicle_id: v })} allowGeneral /></Field>
          <Field label="Categoria"><CategorySelect value={f.category} onChange={(v) => c.set({ category: v })} /></Field>
          <Field label="Valor (R$)"><input className="field" inputMode="decimal" value={f.amount} placeholder="0,00" onChange={(e) => c.set({ amount: e.target.value })} required /></Field>
          {PEOPLE_CATS.includes(f.category) && (
            <Field label="Pago a"><PersonSelect value={f.person_id} onChange={(v) => c.set({ person_id: v })} empty="Selecione" /></Field>
          )}
          {f.category === FUEL && (
            <Field label={<>Litros (opcional){perLiter && <span className="ml-2 font-normal text-gray-500">{brl(perLiter)}/litro</span>}</>}>
              <input className="field" inputMode="decimal" value={f.liters} placeholder="0" onChange={(e) => c.set({ liters: e.target.value })} />
            </Field>
          )}
          {(f.category === FUEL || /Manutenção|Óleo|óleo|Revisão|Pneus|Peças/.test(f.category)) && (
            <Field label="Km do veículo (opcional)"><input className="field" type="number" min={0} value={f.odometer} onChange={(e) => c.set({ odometer: e.target.value })} /></Field>
          )}
          <Field label="Descrição" wide><input className="field" value={f.description} placeholder="Ex.: Posto São José, troca de pastilha" onChange={(e) => c.set({ description: e.target.value })} /></Field>
        </FormShell>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <PeriodBar value={period} onChange={setPeriod} dark />
        <select className="field !w-auto !py-1.5" value={vf} onChange={(e) => setVf(e.target.value)} aria-label="Filtrar veículo">
          <option value="all">Todos os veículos</option>
          <option value="general">Só despesas gerais</option>
          {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}
        </select>
        <select className="field !w-auto !py-1.5" value={cf} onChange={(e) => setCf(e.target.value)} aria-label="Filtrar categoria">
          <option value="">Todas as categorias</option>
          {EXPENSE_CATEGORIES.map((x) => <option key={x}>{x}</option>)}
        </select>
        <p className="text-sm text-blue-100">{list.length} despesa(s) · <strong className="text-white">{brl(total)}</strong></p>
      </div>

      <TableShell head={['Data', 'Veículo', 'Categoria', 'Descrição', 'Valor', '']} isEmpty={list.length === 0} empty="Nenhuma despesa nesse período.">
        {list.map((x) => (
          <tr key={x.id} className="hover:bg-gray-50">
            <td className="whitespace-nowrap px-4 py-3 text-gray-900">{fmtDate(x.date)}</td>
            <td className="px-4 py-3 font-medium text-gray-900">{plate(x.vehicle_id)}</td>
            <td className="whitespace-nowrap px-4 py-3 text-gray-600">{x.category}</td>
            <td className="px-4 py-3 text-gray-600">
              {x.description || '—'}
              <p className="text-xs text-gray-400">{[x.person_id && person(x.person_id), x.liters && `${x.liters.toLocaleString('pt-BR')} L`, x.odometer && `${x.odometer.toLocaleString('pt-BR')} km`].filter(Boolean).join(' · ')}</p>
            </td>
            <td className="whitespace-nowrap px-4 py-3 font-semibold text-red-600">{brl(x.amount)}</td>
            <td className="px-4 py-3"><RowActions name={`despesa de ${fmtDate(x.date)}`} onEdit={() => edit(x)} onDelete={() => confirm('Excluir esta despesa?') && remove('expenses', x.id)} /></td>
          </tr>
        ))}
      </TableShell>
    </div>
  );
}
