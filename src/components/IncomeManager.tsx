import { useMemo, useState } from 'react';
import { Loader2, Rows3 } from 'lucide-react';
import { toast } from 'sonner';
import { useFleet, type Income } from '@/context/FleetContext';
import { inPeriod, makePeriod } from '@/lib/fleet';
import { brl, fmtDate, parseMoney, today } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { AddButton, Field, FormShell, NeedVehicle, PeriodBar, PersonSelect, RowActions, TableShell, VehicleSelect, useCrud } from './common';

const blank = () => ({ date: today(), vehicle_id: '', driver_id: '', collector_id: '', route: '', trips: '1', passengers: '', amount: '', description: '' });

export function IncomeManager() {
  const { vehicles, team, incomes, plate, person, save, remove } = useFleet();
  const c = useCrud(blank);
  const f = c.form;
  const [period, setPeriod] = useState(makePeriod('month'));
  const [vf, setVf] = useState('');
  const [batch, setBatch] = useState(false);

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
      date: f.date, vehicle_id: f.vehicle_id, driver_id: f.driver_id || null, collector_id: f.collector_id || null,
      route: f.route.trim(), trips: Number(f.trips), passengers: f.passengers ? Number(f.passengers) : null,
      amount, description: f.description.trim(),
    }, c.editingId));
  };

  const edit = (x: Income) => c.start({
    date: x.date, vehicle_id: x.vehicle_id, driver_id: x.driver_id ?? '', collector_id: x.collector_id ?? '', route: x.route,
    trips: String(x.trips), passengers: x.passengers != null ? String(x.passengers) : '', amount: String(x.amount).replace('.', ','), description: x.description,
  }, x.id);

  const list = useMemo(() => incomes.filter((x) => inPeriod(x.date, period) && (!vf || x.vehicle_id === vf)), [incomes, period, vf]);
  const total = list.reduce((s, x) => s + x.amount, 0);
  const trips = list.reduce((s, x) => s + x.trips, 0);

  if (vehicles.length === 0) return <NeedVehicle />;

  return (
    <div className="space-y-6">
      {!c.open && !batch && (
        <AddButton onClick={() => c.start({ ...blank(), ...(vehicles.length === 1 ? { vehicle_id: vehicles[0].id, route: vehicles[0].route } : {}) })} label="Lançar arrecadação" color="bg-green-600 hover:bg-green-700">
          <button onClick={() => setBatch(true)} className="flex items-center gap-2 rounded-lg bg-white/10 px-4 py-3 text-sm font-medium text-white hover:bg-white/20">
            <Rows3 className="h-4 w-4" /> Fechamento do dia (todos os carros)
          </button>
        </AddButton>
      )}

      {batch && <DayClose onClose={() => setBatch(false)} />}

      {c.open && (
        <FormShell title={c.editingId ? 'Editar arrecadação' : 'Nova arrecadação'} onSubmit={submit} onCancel={c.reset} saving={c.saving} color="bg-green-600 hover:bg-green-700">
          <Field label="Data"><input className="field" type="date" value={f.date} onChange={(e) => c.set({ date: e.target.value })} required /></Field>
          <Field label="Veículo"><VehicleSelect value={f.vehicle_id} onChange={pickVehicle} required /></Field>
          <Field label="Motorista"><PersonSelect value={f.driver_id} onChange={(v) => c.set({ driver_id: v })} roles={['motorista', 'outro']} empty="Não informar" /></Field>
          <Field label="Cobrador"><PersonSelect value={f.collector_id} onChange={(v) => c.set({ collector_id: v })} roles={['cobrador', 'outro']} empty="Sem cobrador" /></Field>
          <Field label="Linha / trajeto"><input className="field" value={f.route} placeholder="Ex.: Iguatu × Quixelô" onChange={(e) => c.set({ route: e.target.value })} /></Field>
          <Field label="Valor arrecadado (R$)"><input className="field" inputMode="decimal" value={f.amount} placeholder="0,00" onChange={(e) => c.set({ amount: e.target.value })} required /></Field>
          <Field label="Viagens"><input className="field" type="number" min={1} value={f.trips} onChange={(e) => c.set({ trips: e.target.value })} required /></Field>
          <Field label="Passageiros (opcional)"><input className="field" type="number" min={0} value={f.passengers} onChange={(e) => c.set({ passengers: e.target.value })} /></Field>
          <Field label="Observação (opcional)" wide><input className="field" value={f.description} placeholder="Ex.: dia de feira, frete extra" onChange={(e) => c.set({ description: e.target.value })} /></Field>
        </FormShell>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <PeriodBar value={period} onChange={setPeriod} dark />
        <select className="field !w-auto !py-1.5" value={vf} onChange={(e) => setVf(e.target.value)} aria-label="Filtrar veículo">
          <option value="">Todos os veículos</option>
          {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}
        </select>
        <p className="text-sm text-blue-100">{list.length} lançamento(s) · {trips} viagem(ns) · <strong className="text-white">{brl(total)}</strong></p>
      </div>

      <TableShell head={['Data', 'Veículo', 'Motorista / cobrador', 'Linha', 'Viagens', 'Valor', '']} isEmpty={list.length === 0} empty="Nenhuma arrecadação nesse período.">
        {list.map((x) => (
          <tr key={x.id} className="hover:bg-gray-50">
            <td className="whitespace-nowrap px-4 py-3 text-gray-900">{fmtDate(x.date)}</td>
            <td className="px-4 py-3 font-medium text-gray-900">{plate(x.vehicle_id)}</td>
            <td className="px-4 py-3 text-gray-600">{[x.driver_id && person(x.driver_id), x.collector_id && person(x.collector_id)].filter(Boolean).join(' / ') || '—'}</td>
            <td className="px-4 py-3 text-gray-600">{x.route || '—'}{x.description && <p className="text-xs text-gray-400">{x.description}</p>}</td>
            <td className="px-4 py-3 text-gray-600">{x.trips}{x.passengers ? <span className="text-xs text-gray-400"> · {x.passengers} pass.</span> : null}</td>
            <td className="whitespace-nowrap px-4 py-3 font-semibold text-green-600">{brl(x.amount)}</td>
            <td className="px-4 py-3"><RowActions name={`arrecadação de ${fmtDate(x.date)}`} onEdit={() => edit(x)} onDelete={() => confirm('Excluir esta arrecadação?') && remove('incomes', x.id)} /></td>
          </tr>
        ))}
      </TableShell>
    </div>
  );
}

/** Fechamento do dia: lança a arrecadação de vários carros de uma vez. */
function DayClose({ onClose }: { onClose: () => void }) {
  const { vehicles, team, incomes, reload, demo, save } = useFleet();
  const [date, setDate] = useState(today());
  const active = vehicles.filter((v) => v.status === 'active');
  const regular = (vid: string, role: string) => team.find((p) => p.active && p.vehicle_id === vid && p.role === role)?.id ?? '';
  const [rows, setRows] = useState(() => Object.fromEntries(active.map((v) => [v.id, { amount: '', trips: '', driver_id: regular(v.id, 'motorista') }])));
  const [saving, setSaving] = useState(false);
  const set = (id: string, patch: Partial<(typeof rows)[string]>) => setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }));
  const already = new Set(incomes.filter((x) => x.date === date).map((x) => x.vehicle_id));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const items = active
      .map((v) => ({ v, r: rows[v.id], amount: parseMoney(rows[v.id].amount) }))
      .filter((x) => Number.isFinite(x.amount) && x.amount > 0);
    if (!items.length) return toast.error('Preencha o valor de pelo menos um carro.');
    setSaving(true);
    const rowsToSave = items.map(({ v, r, amount }) => ({
      date, vehicle_id: v.id, amount, trips: Math.max(1, Number(r.trips) || 1), route: v.route,
      driver_id: r.driver_id || null, collector_id: regular(v.id, 'cobrador') || null, description: '', passengers: null,
    }));
    if (demo) {
      for (const row of rowsToSave) await save('incomes', row, undefined, true);
    } else {
      const { error } = await supabase.from('incomes').insert(rowsToSave);
      if (error) { setSaving(false); return toast.error(/row-level/i.test(error.message) ? 'Seu acesso está vencido. Renove para continuar lançando.' : 'Não foi possível salvar.'); }
    }
    setSaving(false);
    toast.success(`${items.length} carro(s) lançados em ${fmtDate(date)}.`);
    await reload();
    onClose();
  };

  const total = active.reduce((s, v) => { const n = parseMoney(rows[v.id]?.amount ?? ''); return s + (Number.isFinite(n) ? n : 0); }, 0);

  return (
    <form onSubmit={submit} className="rounded-xl bg-white p-5 shadow-lg md:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-xl font-semibold text-gray-800">Fechamento do dia</h3>
          <p className="text-sm text-gray-500">Digite o que cada carro arrecadou. Carros em branco são ignorados.</p>
        </div>
        <Field label="Data"><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
      </div>
      {active.length === 0 ? <p className="text-sm text-gray-500">Nenhum veículo com situação "Rodando".</p> : (
        <div className="space-y-2">
          {active.map((v) => (
            <div key={v.id} className="grid grid-cols-2 items-center gap-2 rounded-lg border border-gray-200 p-3 md:grid-cols-[1.2fr_1.5fr_0.6fr_1fr]">
              <div className="col-span-2 md:col-span-1">
                <p className="font-semibold text-gray-900">{v.plate}</p>
                <p className="text-xs text-gray-500">{v.route || v.model}{already.has(v.id) && <span className="ml-1 text-amber-600">· já tem lançamento nesse dia</span>}</p>
              </div>
              <div className="col-span-2 md:col-span-1"><PersonSelect value={rows[v.id].driver_id} onChange={(d) => set(v.id, { driver_id: d })} roles={['motorista', 'outro']} empty="Motorista" /></div>
              <input className="field" type="number" min={1} placeholder="Viagens" aria-label={`Viagens ${v.plate}`} value={rows[v.id].trips} onChange={(e) => set(v.id, { trips: e.target.value })} />
              <input className="field" inputMode="decimal" placeholder="R$ 0,00" aria-label={`Valor ${v.plate}`} value={rows[v.id].amount} onChange={(e) => set(v.id, { amount: e.target.value })} />
            </div>
          ))}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button disabled={saving} className="flex items-center gap-2 rounded-lg bg-green-600 px-6 py-2.5 font-medium text-white hover:bg-green-700 disabled:opacity-60">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar fechamento
        </button>
        <button type="button" onClick={onClose} className="rounded-lg bg-gray-200 px-6 py-2.5 font-medium text-gray-800 hover:bg-gray-300">Cancelar</button>
        <span className="ml-auto text-sm text-gray-600">Total do dia: <strong className="text-green-600">{brl(total)}</strong></span>
      </div>
    </form>
  );
}
