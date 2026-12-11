import { useMemo, useState } from 'react';
import { ArrowRight, Clock, MapPin, Plus, Route, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useFleet, type Line, type Schedule } from '@/context/FleetContext';
import { SERVICE_LABEL, makePeriod } from '@/lib/fleet';
import { brl, parseMoney } from '@/lib/format';
import { WEEKDAYS, daysText, hhmm, lineStats } from '@/lib/lines';
import { AddButton, Badge, Field, FormShell, PeriodBar, PersonSelect, RowActions, SubTabs, TableShell, VehicleSelect, btn, card, money, useCrud } from './common';

export function LinesManager() {
  const { lines, schedules } = useFleet();
  const [tab, setTab] = useState<'lines' | 'board' | 'result'>('lines');
  return (
    <div className="space-y-5">
      <SubTabs value={tab} onChange={setTab} items={[['lines', 'Linhas e horários', lines.length], ['board', 'Quadro de horários', schedules.filter((s) => s.active).length], ['result', 'Resultado por linha']]} />
      {tab === 'lines' && <LinesList />}
      {tab === 'board' && <Board />}
      {tab === 'result' && <LineResults />}
    </div>
  );
}

// ===================== Cadastro =====================
const blankLine = () => ({ name: '', origin: '', destination: '', distance_km: '', fare: '', program: 'vai_e_vem' as Line['program'], active: true, stops: [] as { name: string; fare: string }[] });

function LinesList() {
  const { lines, schedules, save, remove } = useFleet();
  const c = useCrud(blankLine);
  const f = c.form;
  const [openId, setOpenId] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const fare = f.fare ? parseMoney(f.fare) : 0;
    if (!Number.isFinite(fare) || fare < 0) return toast.error('Tarifa inválida.');
    const stops = f.stops.filter((s) => s.name.trim()).map((s) => ({ name: s.name.trim(), fare: Number.isFinite(parseMoney(s.fare)) ? parseMoney(s.fare) : 0 }));
    const name = f.name.trim() || [f.origin.trim(), f.destination.trim()].filter(Boolean).join(' × ');
    if (!name) return toast.error('Informe o nome ou a origem e o destino.');
    c.run(() => save('lines', {
      name, origin: f.origin.trim(), destination: f.destination.trim(), distance_km: f.distance_km ? Number(f.distance_km.replace(',', '.')) : null,
      fare, program: f.program, active: f.active, stops,
    }, c.editingId));
  };

  const edit = (l: Line) => c.start({
    name: l.name, origin: l.origin, destination: l.destination, distance_km: l.distance_km != null ? String(l.distance_km) : '',
    fare: l.fare ? String(l.fare).replace('.', ',') : '', program: l.program, active: l.active,
    stops: l.stops.map((s) => ({ name: s.name, fare: String(s.fare).replace('.', ',') })),
  }, l.id);

  const setStop = (i: number, patch: Partial<{ name: string; fare: string }>) => c.set({ stops: f.stops.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  return (
    <div className="space-y-4">
      {!c.open && (
        <AddButton onClick={() => c.start()} label="Nova linha">
          Cadastre o trajeto, as paradas com a tarifa de cada trecho e os horários de saída.
        </AddButton>
      )}

      {c.open && (
        <FormShell title={c.editingId ? 'Editar linha' : 'Nova linha'} onSubmit={submit} onCancel={c.reset} saving={c.saving}
          footer={
            <div className="mt-5 space-y-2">
              <p className="text-sm font-medium text-slate-700">Paradas no caminho <span className="font-normal text-slate-500">(tarifa da origem até a parada)</span></p>
              {f.stops.map((s, i) => (
                <div key={i} className="flex gap-2">
                  <input className="field" placeholder={`Parada ${i + 1}`} value={s.name} onChange={(e) => setStop(i, { name: e.target.value })} />
                  <input className="field !w-32" inputMode="decimal" placeholder="R$ 0,00" value={s.fare} onChange={(e) => setStop(i, { fare: e.target.value })} aria-label="Tarifa até a parada" />
                  <button type="button" onClick={() => c.set({ stops: f.stops.filter((_, j) => j !== i) })} className={btn.ghost} aria-label="Remover parada"><X className="h-4 w-4" /></button>
                </div>
              ))}
              <button type="button" onClick={() => c.set({ stops: [...f.stops, { name: '', fare: '' }] })} className={btn.secondary}><Plus className="h-4 w-4" /> Adicionar parada</button>
            </div>
          }>
          <Field label="Origem"><input className="field" value={f.origin} placeholder="Ex.: Iguatu" onChange={(e) => c.set({ origin: e.target.value })} required /></Field>
          <Field label="Destino"><input className="field" value={f.destination} placeholder="Ex.: Quixelô" onChange={(e) => c.set({ destination: e.target.value })} required /></Field>
          <Field label="Nome da linha" hint="Deixe em branco para usar “Origem × Destino”."><input className="field" value={f.name} onChange={(e) => c.set({ name: e.target.value })} /></Field>
          <Field label="Programa / serviço">
            <select className="field" value={f.program} onChange={(e) => c.set({ program: e.target.value as Line['program'] })}>
              {Object.entries(SERVICE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Tarifa do trajeto completo (R$)" hint="Usada para calcular o valor da viagem pelo nº de passageiros."><input className="field" inputMode="decimal" value={f.fare} placeholder="0,00" onChange={(e) => c.set({ fare: e.target.value })} /></Field>
          <Field label="Distância (km)"><input className="field" inputMode="decimal" value={f.distance_km} placeholder="Ex.: 28" onChange={(e) => c.set({ distance_km: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm text-slate-700 md:col-span-2"><input type="checkbox" className="h-4 w-4" checked={f.active} onChange={(e) => c.set({ active: e.target.checked })} /> Linha em operação</label>
        </FormShell>
      )}

      {lines.length === 0 && !c.open && (
        <div className={`${card} p-8 text-center text-slate-500`}>Nenhuma linha cadastrada. Comece pela linha que seus carros mais fazem.</div>
      )}

      {lines.map((l) => {
        const sc = schedules.filter((s) => s.line_id === l.id);
        const open = openId === l.id;
        return (
          <section key={l.id} className={`${card} ${l.active ? '' : 'opacity-70'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3 p-4 md:p-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-slate-900">{l.name}</h3>
                  <Badge tone={l.program === 'vai_e_vem' ? 'info' : 'neutral'}>{SERVICE_LABEL[l.program]}</Badge>
                  {!l.active && <Badge>Fora de operação</Badge>}
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-1 text-sm text-slate-600">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />{l.origin}
                  {l.stops.map((s) => <span key={s.name} className="flex items-center gap-1"><ArrowRight className="h-3 w-3 text-slate-400" />{s.name} <span className="text-slate-400">({brl(s.fare)})</span></span>)}
                  <ArrowRight className="h-3 w-3 text-slate-400" />{l.destination}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Tarifa {l.fare ? brl(l.fare) : '—'}{l.distance_km ? ` · ${l.distance_km} km` : ''} · {sc.filter((s) => s.active).length} horário(s)
                  {sc.length > 0 && ` · ${hhmm([...sc].sort((a, b) => a.departure.localeCompare(b.departure))[0].departure)} às ${hhmm([...sc].sort((a, b) => b.departure.localeCompare(a.departure))[0].departure)}`}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => setOpenId(open ? null : l.id)} className={btn.secondary}><Clock className="h-4 w-4" /> {open ? 'Fechar horários' : 'Horários e escala'}</button>
                <RowActions name={l.name} onEdit={() => edit(l)} onDelete={() => confirm(`Excluir a linha ${l.name}?\nOs horários dela também são apagados. As viagens já feitas ficam no histórico.`) && remove('lines', l.id)} />
              </div>
            </div>
            {open && <ScheduleEditor line={l} />}
          </section>
        );
      })}
    </div>
  );
}

// ===================== Horários / escala de uma linha =====================
const blankSch = () => ({ departure: '06:00', direction: 'ida' as Schedule['direction'], weekdays: [1, 2, 3, 4, 5, 6], vehicle_id: '', driver_id: '', collector_id: '', active: true });

function ScheduleEditor({ line }: { line: Line }) {
  const { schedules, team, plate, person, save, remove } = useFleet();
  const c = useCrud(blankSch);
  const f = c.form;
  const list = schedules.filter((s) => s.line_id === line.id).sort((a, b) => a.departure.localeCompare(b.departure));

  const pickVehicle = (v: string) => {
    const reg = (role: string) => team.find((p) => p.active && p.vehicle_id === v && p.role === role)?.id ?? '';
    c.set({ vehicle_id: v, driver_id: f.driver_id || reg('motorista'), collector_id: f.collector_id || reg('cobrador') });
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.weekdays.length) return toast.error('Escolha pelo menos um dia da semana.');
    c.run(() => save('schedules', {
      line_id: line.id, departure: f.departure.length === 5 ? f.departure + ':00' : f.departure, direction: f.direction, weekdays: [...f.weekdays].sort(),
      vehicle_id: f.vehicle_id || null, driver_id: f.driver_id || null, collector_id: f.collector_id || null, active: f.active,
    }, c.editingId));
  };
  const edit = (s: Schedule) => c.start({
    departure: hhmm(s.departure), direction: s.direction, weekdays: s.weekdays, vehicle_id: s.vehicle_id ?? '',
    driver_id: s.driver_id ?? '', collector_id: s.collector_id ?? '', active: s.active,
  }, s.id);
  const toggleDay = (d: number) => c.set({ weekdays: f.weekdays.includes(d) ? f.weekdays.filter((x) => x !== d) : [...f.weekdays, d] });

  return (
    <div className="border-t border-slate-100 bg-slate-50/60 p-4 md:p-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-700">Horários de saída</p>
        {!c.open && <button onClick={() => c.start({ ...blankSch(), direction: list.length % 2 ? 'volta' : 'ida' })} className={btn.primary}><Plus className="h-4 w-4" /> Novo horário</button>}
      </div>

      {c.open && (
        <form onSubmit={submit} className={`${card} mb-4 grid grid-cols-1 gap-3 p-4 md:grid-cols-3`}>
          <Field label="Saída"><input type="time" className="field" value={f.departure} onChange={(e) => c.set({ departure: e.target.value })} required /></Field>
          <Field label="Sentido">
            <select className="field" value={f.direction} onChange={(e) => c.set({ direction: e.target.value as Schedule['direction'] })}>
              <option value="ida">Ida ({line.origin} → {line.destination})</option>
              <option value="volta">Volta ({line.destination} → {line.origin})</option>
            </select>
          </Field>
          <Field label="Carro"><VehicleSelect value={f.vehicle_id} onChange={pickVehicle} /></Field>
          <Field label="Motorista"><PersonSelect value={f.driver_id} onChange={(v) => c.set({ driver_id: v })} roles={['motorista', 'outro']} empty="A definir" /></Field>
          <Field label="Cobrador"><PersonSelect value={f.collector_id} onChange={(v) => c.set({ collector_id: v })} roles={['cobrador', 'outro']} empty="Sem cobrador" /></Field>
          <div>
            <span className="mb-1 block text-sm font-medium text-slate-700">Dias</span>
            <div className="flex flex-wrap gap-1">
              {WEEKDAYS.map((w, d) => (
                <button key={w} type="button" onClick={() => toggleDay(d)} aria-pressed={f.weekdays.includes(d)}
                  className={`rounded-md px-2 py-1.5 text-xs font-medium ${f.weekdays.includes(d) ? 'bg-slate-900 text-white' : 'border border-slate-300 bg-white text-slate-600'}`}>{w}</button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 md:col-span-3">
            <button disabled={c.saving} className={btn.primary}>Salvar horário</button>
            <button type="button" onClick={c.reset} className={btn.secondary}>Cancelar</button>
          </div>
        </form>
      )}

      {list.length === 0 ? <p className="text-sm text-slate-500">Nenhum horário ainda. Cada horário vira uma viagem prevista no dia, na tela Hoje.</p> : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>{['Saída', 'Sentido', 'Dias', 'Carro', 'Motorista / cobrador', ''].map((h) => <th key={h} className="px-3 py-2 text-left font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((s) => (
                <tr key={s.id} className={s.active ? '' : 'opacity-50'}>
                  <td className="px-3 py-2 font-semibold tabular-nums text-slate-900">{hhmm(s.departure)}</td>
                  <td className="px-3 py-2 text-slate-600">{s.direction === 'ida' ? `Ida → ${line.destination}` : `Volta → ${line.origin}`}</td>
                  <td className="px-3 py-2 text-slate-600">{daysText(s.weekdays)}</td>
                  <td className="px-3 py-2">{s.vehicle_id ? <span className="font-medium text-slate-900">{plate(s.vehicle_id)}</span> : <Badge tone="warn">Sem carro</Badge>}</td>
                  <td className="px-3 py-2 text-slate-600">{[s.driver_id && person(s.driver_id), s.collector_id && person(s.collector_id)].filter(Boolean).join(' / ') || '—'}</td>
                  <td className="px-3 py-2"><RowActions name={`horário ${hhmm(s.departure)}`} onEdit={() => edit(s)} onDelete={() => confirm(`Excluir o horário das ${hhmm(s.departure)}?`) && remove('schedules', s.id)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ===================== Quadro geral (escala da semana) =====================
function Board() {
  const { schedules, lines, plate, person, vehicles } = useFleet();
  const [day, setDay] = useState(new Date().getDay());
  const [vf, setVf] = useState('');
  const list = schedules
    .filter((s) => s.active && s.weekdays.includes(day) && (!vf || s.vehicle_id === vf) && lines.find((l) => l.id === s.line_id)?.active)
    .sort((a, b) => a.departure.localeCompare(b.departure));
  const line = (id: string) => lines.find((l) => l.id === id);
  const noCar = list.filter((s) => !s.vehicle_id).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SubTabs value={String(day)} onChange={(v) => setDay(Number(v))} items={WEEKDAYS.map((w, d) => [String(d), w] as [string, string])} />
        <select className="field !w-auto !py-1.5" value={vf} onChange={(e) => setVf(e.target.value)} aria-label="Filtrar carro">
          <option value="">Todos os carros</option>
          {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}
        </select>
        <span className="text-sm text-slate-600">{list.length} saída(s){noCar > 0 && <> · <span className="text-amber-700">{noCar} sem carro definido</span></>}</span>
      </div>
      <TableShell head={['Saída', 'Linha', 'Sentido', 'Carro', 'Motorista', 'Cobrador']} isEmpty={list.length === 0} empty="Nenhuma saída nesse dia.">
        {list.map((s) => {
          const l = line(s.line_id);
          return (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="px-4 py-2.5 font-semibold tabular-nums text-slate-900">{hhmm(s.departure)}</td>
              <td className="px-4 py-2.5 text-slate-800">{l?.name}</td>
              <td className="px-4 py-2.5 text-slate-600">{s.direction === 'ida' ? `→ ${l?.destination}` : `→ ${l?.origin}`}</td>
              <td className="px-4 py-2.5">{s.vehicle_id ? plate(s.vehicle_id) : <Badge tone="warn">Sem carro</Badge>}</td>
              <td className="px-4 py-2.5 text-slate-600">{person(s.driver_id)}</td>
              <td className="px-4 py-2.5 text-slate-600">{person(s.collector_id)}</td>
            </tr>
          );
        })}
      </TableShell>
    </div>
  );
}

// ===================== Resultado por linha =====================
function LineResults() {
  const { lines, trips, incomes, expenses, vehicles } = useFleet();
  const [period, setPeriod] = useState(makePeriod('month'));
  const stats = useMemo(() => lineStats(lines, trips, incomes, expenses, vehicles, period).sort((a, b) => b.income - a.income), [lines, trips, incomes, expenses, vehicles, period]);
  const total = stats.reduce((s, x) => s + x.income, 0);

  return (
    <div className="space-y-4">
      <PeriodBar value={period} onChange={setPeriod} />
      <TableShell head={['Linha', 'Viagens', 'Passageiros', 'Ocupação', 'Arrecadação', 'Por viagem', 'Por km', 'Custo estimado', 'Lucro estimado']} isEmpty={stats.length === 0} empty="Sem viagens nesse período.">
        {stats.map((s) => (
          <tr key={s.id} className="hover:bg-slate-50">
            <td className="px-4 py-2.5">
              <p className="font-medium text-slate-900">{s.line?.name ?? 'Viagens avulsas'}</p>
              {total > 0 && <div className="mt-1 h-1 w-28 rounded-full bg-slate-100"><div className="h-1 rounded-full bg-blue-600" style={{ width: `${(s.income / total) * 100}%` }} /></div>}
            </td>
            <td className="px-4 py-2.5 tabular-nums text-slate-700">{s.trips}</td>
            <td className="px-4 py-2.5 tabular-nums text-slate-700">{s.passengers.toLocaleString('pt-BR')}</td>
            <td className="px-4 py-2.5 tabular-nums text-slate-700">{s.occupancy ? `${s.occupancy.toFixed(0)}%` : '—'}</td>
            <td className={`whitespace-nowrap px-4 py-2.5 font-medium tabular-nums ${money.in}`}>{brl(s.income)}</td>
            <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-700">{s.trips ? brl(s.perTrip) : '—'}</td>
            <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-700">{s.perKm ? brl(s.perKm) : '—'}</td>
            <td className={`whitespace-nowrap px-4 py-2.5 tabular-nums ${money.out}`}>{brl(s.cost)}</td>
            <td className={`whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums ${s.profit < 0 ? money.out : 'text-slate-900'}`}>{brl(s.profit)}</td>
          </tr>
        ))}
      </TableShell>
      <p className="flex items-start gap-2 text-xs text-slate-500"><Route className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Custo estimado: as despesas de cada carro no período são divididas entre as linhas pelos km que ele rodou em cada uma. Ocupação = passageiros ÷ lugares oferecidos.</p>
    </div>
  );
}

export { Trash2 };
