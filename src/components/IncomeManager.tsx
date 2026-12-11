import { useMemo, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useFleet, type Income } from '@/context/FleetContext';
import { inPeriod, makePeriod } from '@/lib/fleet';
import { brl, fmtDate, parseMoney, today } from '@/lib/format';
import { AddButton, Badge, Field, FormShell, LineSelect, NeedVehicle, PeriodBar, PersonSelect, RowActions, TableShell, VehicleSelect, money, useCrud } from './common';

const blank = () => ({ date: today(), vehicle_id: '', line_id: '', driver_id: '', collector_id: '', route: '', trips: '1', passengers: '', amount: '', description: '' });

export function IncomeManager() {
  const { vehicles, team, incomes, lines, plate, person, lineName, save, remove } = useFleet();
  const c = useCrud(blank);
  const f = c.form;
  const [period, setPeriod] = useState(makePeriod('month'));
  const [vf, setVf] = useState('');

  const pickVehicle = (id: string) => {
    const v = vehicles.find((x) => x.id === id);
    const regular = (role: string) => team.find((p) => p.active && p.vehicle_id === id && p.role === role)?.id ?? '';
    c.set({ vehicle_id: id, route: f.route || v?.route || '', driver_id: f.driver_id || regular('motorista'), collector_id: f.collector_id || regular('cobrador') });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseMoney(f.amount);
    if (!Number.isFinite(amount) || amount <= 0) return toast.error('Informe um valor maior que zero.');
    if (Number(f.trips) < 1) return toast.error('Informe pelo menos 1 viagem.');
    c.run(() => save('incomes', {
      date: f.date, vehicle_id: f.vehicle_id, line_id: f.line_id || null, driver_id: f.driver_id || null, collector_id: f.collector_id || null,
      route: f.route.trim(), trips: Number(f.trips), passengers: f.passengers ? Number(f.passengers) : null,
      amount, description: f.description.trim(),
    }, c.editingId));
  };

  const edit = (x: Income) => c.start({
    date: x.date, vehicle_id: x.vehicle_id, line_id: x.line_id ?? '', driver_id: x.driver_id ?? '', collector_id: x.collector_id ?? '', route: x.route,
    trips: String(x.trips), passengers: x.passengers != null ? String(x.passengers) : '', amount: String(x.amount).replace('.', ','), description: x.description,
  }, x.id);

  const list = useMemo(() => incomes.filter((x) => inPeriod(x.date, period) && (!vf || x.vehicle_id === vf)), [incomes, period, vf]);
  const total = list.reduce((s, x) => s + x.amount, 0);
  const trips = list.reduce((s, x) => s + x.trips, 0);

  if (vehicles.length === 0) return <NeedVehicle />;

  return (
    <div className="space-y-6">
      {!c.open && (
        <AddButton onClick={() => c.start({ ...blank(), ...(vehicles.length === 1 ? { vehicle_id: vehicles[0].id, route: vehicles[0].route } : {}) })} label="Lançamento avulso">
          <CalendarCheck className="h-4 w-4 text-slate-400" /> O dia a dia entra sozinho pelo fechamento na aba <strong>Hoje</strong>. Use o avulso para frete extra ou ajuste.
        </AddButton>
      )}

      {c.open && (
        <FormShell title={c.editingId ? 'Editar arrecadação' : 'Nova arrecadação'} onSubmit={submit} onCancel={c.reset} saving={c.saving}>
          <Field label="Data"><input className="field" type="date" value={f.date} onChange={(e) => c.set({ date: e.target.value })} required /></Field>
          <Field label="Veículo"><VehicleSelect value={f.vehicle_id} onChange={pickVehicle} required /></Field>
          <Field label="Motorista"><PersonSelect value={f.driver_id} onChange={(v) => c.set({ driver_id: v })} roles={['motorista', 'outro']} empty="Não informar" /></Field>
          <Field label="Cobrador"><PersonSelect value={f.collector_id} onChange={(v) => c.set({ collector_id: v })} roles={['cobrador', 'outro']} empty="Sem cobrador" /></Field>
          {lines.length > 0
            ? <Field label="Linha"><LineSelect value={f.line_id} onChange={(v) => c.set({ line_id: v, route: lines.find((l) => l.id === v)?.name ?? f.route })} empty="Sem linha (frete/extra)" /></Field>
            : <Field label="Trajeto"><input className="field" value={f.route} placeholder="Ex.: Iguatu × Quixelô" onChange={(e) => c.set({ route: e.target.value })} /></Field>}
          <Field label="Valor arrecadado (R$)"><input className="field" inputMode="decimal" value={f.amount} placeholder="0,00" onChange={(e) => c.set({ amount: e.target.value })} required /></Field>
          <Field label="Viagens"><input className="field" type="number" min={1} value={f.trips} onChange={(e) => c.set({ trips: e.target.value })} required /></Field>
          <Field label="Passageiros (opcional)"><input className="field" type="number" min={0} value={f.passengers} onChange={(e) => c.set({ passengers: e.target.value })} /></Field>
          <Field label="Observação (opcional)" wide><input className="field" value={f.description} placeholder="Ex.: dia de feira, frete extra" onChange={(e) => c.set({ description: e.target.value })} /></Field>
        </FormShell>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <PeriodBar value={period} onChange={setPeriod} />
        <select className="field !w-auto !py-1.5" value={vf} onChange={(e) => setVf(e.target.value)} aria-label="Filtrar veículo">
          <option value="">Todos os veículos</option>
          {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}
        </select>
        <p className="text-sm text-slate-600">{list.length} lançamento(s) · {trips} viagem(ns) · <strong className={money.in}>{brl(total)}</strong></p>
      </div>

      <TableShell head={['Data', 'Veículo', 'Motorista / cobrador', 'Linha', 'Viagens', 'Valor', '']} isEmpty={list.length === 0} empty="Nenhuma arrecadação nesse período.">
        {list.map((x) => (
          <tr key={x.id} className="hover:bg-slate-50">
            <td className="whitespace-nowrap px-4 py-3 text-slate-900">{fmtDate(x.date)}</td>
            <td className="px-4 py-3 font-medium text-slate-900">{plate(x.vehicle_id)}</td>
            <td className="px-4 py-3 text-slate-600">{[x.driver_id && person(x.driver_id), x.collector_id && person(x.collector_id)].filter(Boolean).join(' / ') || '—'}</td>
            <td className="px-4 py-3 text-slate-600">{x.line_id ? lineName(x.line_id) : x.route || '—'}{x.closing_id && <span className="ml-1.5"><Badge>Fechamento</Badge></span>}{x.description && <p className="text-xs text-slate-400">{x.description}</p>}</td>
            <td className="px-4 py-3 text-slate-600">{x.trips}{x.passengers ? <span className="text-xs text-slate-400"> · {x.passengers} pass.</span> : null}</td>
            <td className="whitespace-nowrap px-4 py-3 font-semibold text-emerald-700">{brl(x.amount)}</td>
            <td className="px-4 py-3"><RowActions name={`arrecadação de ${fmtDate(x.date)}`} onEdit={() => edit(x)} onDelete={() => confirm('Excluir esta arrecadação?') && remove('incomes', x.id)} /></td>
          </tr>
        ))}
      </TableShell>
    </div>
  );
}

