import { useMemo, useState } from 'react';
import { Ban, Bus, CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Plus, RotateCcw, Undo2, Wand2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useFleet, type Trip, type Vehicle } from '@/context/FleetContext';
import { FUEL, addDays } from '@/lib/fleet';
import { brl, parseMoney, today } from '@/lib/format';
import { WEEKDAYS, hhmm } from '@/lib/lines';
import { Badge, Field, LineSelect, Notice, PersonSelect, Section, VehicleSelect, btn, card, money } from './common';
import { CategorySelect } from './ExpenseManager';

type Step = 'saida' | 'viagens' | 'acerto';
const toNum = (s: string) => { const n = parseMoney(s); return Number.isFinite(n) ? n : 0; };
const dec = (n: number) => (n ? String(Math.round(n * 100) / 100).replace('.', ',') : '');

export function TodayFlow() {
  const { trips, closings, vehicles, schedules, planDay } = useFleet();
  const [date, setDate] = useState(today());
  const [step, setStep] = useState<Step>('saida');
  const [busy, setBusy] = useState(false);

  const dayTrips = useMemo(() => trips.filter((t) => t.date === date).sort((a, b) => (a.departure ?? '').localeCompare(b.departure ?? '')), [trips, date]);
  const closed = new Set(closings.filter((c) => c.date === date).map((c) => c.vehicle_id));
  const open = dayTrips.filter((t) => !closed.has(t.vehicle_id));
  const pending = open.filter((t) => t.status === 'planned').length;
  const running = [...new Set(dayTrips.map((t) => t.vehicle_id))];
  const toClose = running.filter((v) => !closed.has(v));
  const wd = new Date(date + 'T12:00:00').getDay();
  const scheduled = schedules.filter((s) => s.active && s.weekdays.includes(wd)).length;

  const plan = async () => {
    setBusy(true);
    const n = await planDay(date);
    setBusy(false);
    if (n) { toast.success(`${n} viagem(ns) montada(s) pela escala.`); } else toast.info('Nada novo para montar: as viagens da escala já estão no dia ou os carros já foram fechados.');
  };

  const steps: { id: Step; n: number; label: string; info: string; done: boolean }[] = [
    { id: 'saida', n: 1, label: 'Saída dos carros', info: dayTrips.length ? `${running.length} carro(s) · ${dayTrips.length} viagem(ns)` : 'Montar o dia', done: dayTrips.length > 0 },
    { id: 'viagens', n: 2, label: 'Viagens', info: dayTrips.length ? (pending ? `${pending} a confirmar` : 'Tudo confirmado') : '—', done: dayTrips.length > 0 && pending === 0 },
    { id: 'acerto', n: 3, label: 'Acerto e fechamento', info: running.length ? `${closed.size} de ${running.length} fechado(s)` : '—', done: running.length > 0 && toClose.length === 0 },
  ];

  return (
    <div className="space-y-5">
      {/* Data */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={() => setDate(addDays(date, -1))} className={btn.ghost} aria-label="Dia anterior"><ChevronLeft className="h-4 w-4" /></button>
          <label className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-slate-500" />
            <input type="date" className="field !w-auto !py-1.5" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Dia" />
          </label>
          <button onClick={() => setDate(addDays(date, 1))} className={btn.ghost} aria-label="Próximo dia"><ChevronRight className="h-4 w-4" /></button>
          <span className="text-sm text-slate-600">{WEEKDAYS[wd]}{date === today() ? ' · hoje' : ''}</span>
          {date !== today() && <button onClick={() => setDate(today())} className="text-sm font-medium text-blue-700 hover:underline">Voltar para hoje</button>}
        </div>
      </div>

      {/* Etapas */}
      <ol className="grid grid-cols-3 gap-2">
        {steps.map((s) => (
          <li key={s.id}>
            <button onClick={() => setStep(s.id)} aria-current={step === s.id ? 'step' : undefined}
              className={`flex h-full w-full flex-col items-start gap-2 rounded-xl border p-2.5 text-left sm:flex-row sm:items-center sm:gap-3 sm:p-3 transition-colors ${step === s.id ? 'border-blue-600 bg-white ring-1 ring-blue-600' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${s.done ? 'bg-emerald-600 text-white' : step === s.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {s.done ? <Check className="h-4 w-4" /> : s.n}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold leading-tight text-slate-900 sm:text-sm">{s.label}</span>
                <span className="block truncate text-xs text-slate-500">{s.info}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      {vehicles.length === 0 ? <Notice>Cadastre seus carros em <strong>Frota</strong> e suas linhas em <strong>Linhas</strong> para montar o dia.</Notice> : (
        <>
          {step === 'saida' && <Saida date={date} trips={dayTrips} closed={closed} scheduled={scheduled} plan={plan} busy={busy} next={() => setStep('viagens')} />}
          {step === 'viagens' && <Viagens trips={dayTrips} closed={closed} next={() => setStep('acerto')} back={() => setStep('saida')} />}
          {step === 'acerto' && <Acerto date={date} trips={dayTrips} closed={closed} />}
        </>
      )}
    </div>
  );
}

// ===================== 1. Saída =====================
function Saida({ date, trips, closed, scheduled, plan, busy, next }: { date: string; trips: Trip[]; closed: Set<string>; scheduled: number; plan: () => void; busy: boolean; next: () => void }) {
  const { vehicles, plate, person, lineName, bulkUpdate, remove } = useFleet();
  const [adding, setAdding] = useState(false);
  const byVehicle = [...new Set(trips.map((t) => t.vehicle_id))];

  const swap = async (from: Vehicle['id'], patch: Partial<Trip>, what: string) => {
    const ids = trips.filter((t) => t.vehicle_id === from && t.status === 'planned').map((t) => t.id);
    if (!ids.length) return toast.info('Não há viagens pendentes desse carro para trocar.');
    if (await bulkUpdate('trips', ids, patch)) toast.success(`${what} trocado nas viagens pendentes.`);
  };

  return (
    <div className="space-y-4">
      <Section title="Montar o dia" icon={Wand2}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">
            {scheduled ? <>A escala tem <strong>{scheduled}</strong> saída(s) para {WEEKDAYS[new Date(date + 'T12:00:00').getDay()]}. Monte o dia e ajuste o que mudou (carro na oficina, motorista que faltou).</>
              : <>Nenhum horário na escala para esse dia. Cadastre horários em <strong>Linhas</strong> ou lance viagens avulsas.</>}
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setAdding(true)} className={btn.secondary}><Plus className="h-4 w-4" /> Viagem avulsa</button>
            {scheduled > 0 && <button onClick={plan} disabled={busy} className={btn.primary}><Wand2 className="h-4 w-4" /> Montar pela escala</button>}
          </div>
        </div>
      </Section>

      {adding && <TripForm date={date} onClose={() => setAdding(false)} />}

      {byVehicle.map((vid) => {
        const ts = trips.filter((t) => t.vehicle_id === vid);
        const isClosed = closed.has(vid);
        const v = vehicles.find((x) => x.id === vid);
        const first = ts[0];
        return (
          <section key={vid} className={card}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-3">
                <Bus className="h-5 w-5 text-slate-400" />
                <div>
                  <p className="font-semibold text-slate-900">{plate(vid)} <span className="font-normal text-slate-500">{v?.model}</span></p>
                  <p className="text-xs text-slate-500">Motorista: {person(first.driver_id)}{first.collector_id ? ` · Cobrador: ${person(first.collector_id)}` : ''}</p>
                </div>
                {isClosed && <Badge tone="ok">Fechado</Badge>}
                {v?.status === 'maintenance' && <Badge tone="warn">Em manutenção</Badge>}
              </div>
              {!isClosed && (
                <div className="flex flex-wrap gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-slate-500">Trocar carro
                    <select className="field !w-auto !py-1 text-sm" value="" onChange={(e) => e.target.value && swap(vid, { vehicle_id: e.target.value }, 'Carro')}>
                      <option value="">—</option>
                      {vehicles.filter((x) => x.id !== vid).map((x) => <option key={x.id} value={x.id}>{x.plate}</option>)}
                    </select>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-500">Trocar motorista
                    <div className="w-40"><PersonSelect value="" onChange={(p) => p && swap(vid, { driver_id: p }, 'Motorista')} roles={['motorista', 'outro']} empty="—" /></div>
                  </label>
                </div>
              )}
            </div>
            <ul className="divide-y divide-slate-100">
              {ts.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                  <span className="flex items-center gap-3">
                    <span className="w-12 font-semibold tabular-nums text-slate-900">{hhmm(t.departure)}</span>
                    <span className="text-slate-700">{lineName(t.line_id)} <span className="text-slate-400">· {t.direction}</span></span>
                  </span>
                  <span className="flex items-center gap-2">
                    <TripStatus t={t} />
                    {!isClosed && t.status === 'planned' && (
                      <button onClick={() => remove('trips', t.id, true)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Tirar do dia" aria-label="Tirar viagem do dia"><X className="h-4 w-4" /></button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {trips.length > 0 && <div className="flex justify-end"><button onClick={next} className={btn.primary}>Ir para as viagens <ChevronRight className="h-4 w-4" /></button></div>}
    </div>
  );
}

function TripStatus({ t }: { t: Trip }) {
  if (t.status === 'done') return <Badge tone="ok">Feita · {brl(t.amount)}</Badge>;
  if (t.status === 'canceled') return <Badge>Cancelada</Badge>;
  return <Badge tone="info">Prevista</Badge>;
}

function TripForm({ date, onClose }: { date: string; onClose: () => void }) {
  const { save, team, lines } = useFleet();
  const [f, setF] = useState({ vehicle_id: '', line_id: '', departure: '', direction: 'ida' as Trip['direction'], driver_id: '', collector_id: '' });
  const [saving, setSaving] = useState(false);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const pickVehicle = (v: string) => {
    const reg = (role: string) => team.find((p) => p.active && p.vehicle_id === v && p.role === role)?.id ?? '';
    set({ vehicle_id: v, driver_id: f.driver_id || reg('motorista'), collector_id: f.collector_id || reg('cobrador') });
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await save('trips', {
      date, vehicle_id: f.vehicle_id, line_id: f.line_id || null, departure: f.departure ? f.departure + ':00' : null, direction: f.direction,
      driver_id: f.driver_id || null, collector_id: f.collector_id || null, passengers: 0, amount: 0, status: 'planned', notes: '', schedule_id: null, closing_id: null,
    });
    setSaving(false);
    if (ok) onClose();
  };
  return (
    <form onSubmit={submit} className={`${card} grid grid-cols-1 gap-3 p-4 md:grid-cols-3`}>
      <h3 className="font-semibold text-slate-900 md:col-span-3">Viagem avulsa</h3>
      <Field label="Carro"><VehicleSelect value={f.vehicle_id} onChange={pickVehicle} required /></Field>
      <Field label="Linha">{lines.length ? <LineSelect value={f.line_id} onChange={(v) => set({ line_id: v })} empty="Sem linha (fretamento/extra)" /> : <p className="text-sm text-slate-500">Sem linhas cadastradas</p>}</Field>
      <Field label="Saída"><input type="time" className="field" value={f.departure} onChange={(e) => set({ departure: e.target.value })} /></Field>
      <Field label="Sentido"><select className="field" value={f.direction} onChange={(e) => set({ direction: e.target.value as Trip['direction'] })}><option value="ida">Ida</option><option value="volta">Volta</option></select></Field>
      <Field label="Motorista"><PersonSelect value={f.driver_id} onChange={(v) => set({ driver_id: v })} roles={['motorista', 'outro']} empty="A definir" /></Field>
      <Field label="Cobrador"><PersonSelect value={f.collector_id} onChange={(v) => set({ collector_id: v })} roles={['cobrador', 'outro']} empty="Sem cobrador" /></Field>
      <div className="flex gap-2 md:col-span-3">
        <button disabled={saving} className={btn.primary}>Adicionar ao dia</button>
        <button type="button" onClick={onClose} className={btn.secondary}>Cancelar</button>
      </div>
    </form>
  );
}

// ===================== 2. Viagens =====================
function Viagens({ trips, closed, next, back }: { trips: Trip[]; closed: Set<string>; next: () => void; back: () => void }) {
  const { lines, plate, lineName } = useFleet();
  const [edit, setEdit] = useState<Record<string, { p: string; v: string }>>({});
  const fare = (t: Trip) => lines.find((l) => l.id === t.line_id)?.fare ?? 0;
  const done = trips.filter((t) => t.status === 'done');
  const total = done.reduce((s, t) => s + t.amount, 0);
  const pax = done.reduce((s, t) => s + t.passengers, 0);

  if (!trips.length) return <div className={`${card} p-8 text-center text-slate-500`}>Nenhuma viagem no dia. Monte o dia na etapa 1. <button onClick={back} className="ml-1 font-medium text-blue-700 hover:underline">Voltar</button></div>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className={`${card} p-3`}><p className="text-xs text-slate-500">Feitas</p><p className="text-lg font-bold text-slate-900">{done.length} / {trips.filter((t) => t.status !== 'canceled').length}</p></div>
        <div className={`${card} p-3`}><p className="text-xs text-slate-500">Passageiros</p><p className="text-lg font-bold text-slate-900">{pax}</p></div>
        <div className={`${card} p-3`}><p className="text-xs text-slate-500">Arrecadado</p><p className={`text-lg font-bold ${money.in}`}>{brl(total)}</p></div>
      </div>
      <p className="text-sm text-slate-600">Informe os passageiros de cada viagem. O valor é calculado pela tarifa da linha; corrija se a arrecadação foi diferente.</p>
      <div className={`${card} divide-y divide-slate-100`}>
        {trips.map((t) => (
          <TripRow key={t.id} t={t} locked={closed.has(t.vehicle_id)} fare={fare(t)} label={`${plate(t.vehicle_id)} · ${lineName(t.line_id)}`}
            draft={edit[t.id]} setDraft={(d) => setEdit((e) => ({ ...e, [t.id]: d }))} />
        ))}
      </div>
      <div className="flex justify-between">
        <button onClick={back} className={btn.secondary}><ChevronLeft className="h-4 w-4" /> Saída</button>
        <button onClick={next} className={btn.primary}>Ir para o acerto <ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

function TripRow({ t, locked, fare, label, draft, setDraft }: { t: Trip; locked: boolean; fare: number; label: string; draft?: { p: string; v: string }; setDraft: (d: { p: string; v: string }) => void }) {
  const { save } = useFleet();
  const d = draft ?? { p: t.passengers ? String(t.passengers) : '', v: t.amount ? dec(t.amount) : '' };
  const auto = (p: string) => { const n = Number(p) || 0; setDraft({ p, v: fare && n ? dec(n * fare) : d.v }); };
  const mark = async (status: Trip['status']) => {
    const passengers = Number(d.p) || 0;
    const amount = status === 'done' ? toNum(d.v) : 0;
    if (status === 'done' && !amount && !passengers) return toast.error('Informe os passageiros ou o valor da viagem.');
    await save('trips', { status, passengers: status === 'done' ? passengers : 0, amount }, t.id, true);
  };
  return (
    <div className={`flex flex-wrap items-center gap-3 px-4 py-3 ${t.status === 'canceled' ? 'opacity-60' : ''}`}>
      <div className="min-w-48 flex-1">
        <p className="text-sm font-medium text-slate-900"><span className="mr-2 tabular-nums">{hhmm(t.departure)}</span>{label}</p>
        <p className="text-xs text-slate-500">{t.direction === 'ida' ? 'Ida' : 'Volta'}{fare ? ` · tarifa ${brl(fare)}` : ''}</p>
      </div>
      {locked ? <TripStatus t={t} /> : t.status === 'planned' ? (
        <div className="flex flex-wrap items-center gap-2">
          <input className="field !w-24 !py-1.5" inputMode="numeric" placeholder="Pass." value={d.p} onChange={(e) => auto(e.target.value.replace(/\D/g, ''))} aria-label="Passageiros" />
          <input className="field !w-28 !py-1.5" inputMode="decimal" placeholder="R$" value={d.v} onChange={(e) => setDraft({ ...d, v: e.target.value })} aria-label="Valor arrecadado" />
          <button onClick={() => mark('done')} className={`${btn.primary} !py-1.5`}><CheckCircle2 className="h-4 w-4" /> Feita</button>
          <button onClick={() => mark('canceled')} className={`${btn.ghost} !py-1.5`} title="Não saiu"><Ban className="h-4 w-4" /> Não saiu</button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <TripStatus t={t} />
          {t.status === 'done' && <span className="text-xs text-slate-500">{t.passengers} pass.</span>}
          <button onClick={() => save('trips', { status: 'planned' }, t.id, true)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Corrigir" aria-label="Corrigir viagem"><RotateCcw className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  );
}

// ===================== 3. Acerto =====================
function Acerto({ date, trips, closed }: { date: string; trips: Trip[]; closed: Set<string> }) {
  const { closings, plate, person, remove } = useFleet();
  const vids = [...new Set(trips.map((t) => t.vehicle_id))];
  const open = vids.filter((v) => !closed.has(v));
  const dayClosings = closings.filter((c) => c.date === date);
  const tot = dayClosings.reduce((a, c) => ({ gross: a.gross + c.gross, out: a.out + c.expenses + c.crew_pay, net: a.net + c.net }), { gross: 0, out: 0, net: 0 });

  return (
    <div className="space-y-4">
      {open.length === 0 && vids.length > 0 && <Notice>Todos os carros do dia estão fechados. A arrecadação e as despesas já entraram nos lançamentos.</Notice>}
      {vids.length === 0 && <div className={`${card} p-8 text-center text-slate-500`}>Nenhum carro rodou nesse dia.</div>}
      {open.map((v) => <CloseCard key={v} date={date} vehicleId={v} trips={trips.filter((t) => t.vehicle_id === v)} />)}

      {dayClosings.length > 0 && (
        <Section title="Carros fechados" icon={ClipboardCheck} flush>
          <ul className="divide-y divide-slate-100">
            {dayClosings.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <span><strong className="text-slate-900">{plate(c.vehicle_id)}</strong> <span className="text-slate-500">· {person(c.driver_id)}</span></span>
                <span className="flex flex-wrap items-center gap-4 tabular-nums">
                  <span className={money.in}>{brl(c.gross)}</span>
                  <span className={money.out}>− {brl(c.expenses + c.crew_pay)}</span>
                  <span className="font-semibold text-slate-900">= {brl(c.net)}</span>
                  <button onClick={() => confirm(`Desfazer o fechamento de ${plate(c.vehicle_id)}?\nA arrecadação e as despesas lançadas por ele serão apagadas e o carro volta a ficar aberto.`) && remove('closings', c.id)}
                    className={`${btn.ghost} !py-1`}><Undo2 className="h-4 w-4" /> Desfazer</button>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-end gap-4 border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm tabular-nums">
            <span>Bruto <strong className={money.in}>{brl(tot.gross)}</strong></span>
            <span>Saídas <strong className={money.out}>{brl(tot.out)}</strong></span>
            <span>Líquido do dia <strong className="text-slate-900">{brl(tot.net)}</strong></span>
          </div>
        </Section>
      )}
    </div>
  );
}

function payFor(pay_type: string | undefined, pay_value: number | undefined, gross: number) {
  if (!pay_type || !pay_value) return 0;
  if (pay_type === 'diaria') return pay_value;
  if (pay_type === 'percentual') return Math.round(gross * pay_value) / 100;
  return 0;
}

function CloseCard({ date, vehicleId, trips }: { date: string; vehicleId: string; trips: Trip[] }) {
  const { team, plate, closeDay } = useFleet();
  const done = trips.filter((t) => t.status === 'done');
  const planned = trips.filter((t) => t.status === 'planned').length;
  const gross = done.reduce((s, t) => s + t.amount, 0);
  const first = done[0] ?? trips[0];
  const [driver, setDriver] = useState(first?.driver_id ?? '');
  const [collector, setCollector] = useState(first?.collector_id ?? '');
  const drv = team.find((p) => p.id === driver);
  const col = team.find((p) => p.id === collector);
  const [dPay, setDPay] = useState<string | null>(null);
  const [cPay, setCPay] = useState<string | null>(null);
  const [fuel, setFuel] = useState({ amount: '', liters: '' });
  const [extras, setExtras] = useState<{ category: string; description: string; amount: string }[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const dVal = dPay ?? dec(payFor(drv?.pay_type, drv?.pay_value, gross));
  const cVal = cPay ?? dec(payFor(col?.pay_type, col?.pay_value, gross));
  const out = toNum(dVal) + toNum(cVal) + toNum(fuel.amount) + extras.reduce((s, e) => s + toNum(e.amount), 0);
  const net = gross - out;

  const submit = async () => {
    if (planned && !confirm(`${planned} viagem(ns) ainda estão como "prevista" e ficarão de fora deste fechamento. Fechar mesmo assim?`)) return;
    const list = [
      ...(toNum(fuel.amount) ? [{ category: FUEL, description: 'Abastecimento do dia', amount: toNum(fuel.amount), liters: fuel.liters ? Number(fuel.liters.replace(',', '.')) : null }] : []),
      ...extras.filter((e) => toNum(e.amount) > 0).map((e) => ({ category: e.category, description: e.description, amount: toNum(e.amount), liters: null })),
    ];
    setSaving(true);
    await closeDay({ date, vehicle_id: vehicleId, driver_id: driver || null, collector_id: collector || null, driver_pay: toNum(dVal), collector_pay: toNum(cVal), extras: list, notes });
    setSaving(false);
  };

  const payHint = (p?: { pay_type: string; pay_value: number }) =>
    !p ? undefined : p.pay_type === 'percentual' ? `${p.pay_value}% do bruto` : p.pay_type === 'mensal' ? 'Salário mensal (não entra no dia)' : p.pay_type === 'diaria' ? 'Diária cadastrada' : undefined;

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <p className="font-semibold text-slate-900">{plate(vehicleId)} <span className="font-normal text-slate-500">· {done.length} viagem(ns) feita(s){planned ? ` · ${planned} pendente(s)` : ''}</span></p>
        <p className="text-sm">Bruto <strong className={money.in}>{brl(gross)}</strong></p>
      </div>
      <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Equipe</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Motorista"><PersonSelect value={driver} onChange={(v) => { setDriver(v); setDPay(null); }} roles={['motorista', 'outro']} empty="Sem motorista" /></Field>
            <Field label="Pagamento (R$)" hint={payHint(drv)}><input className="field" inputMode="decimal" value={dVal} placeholder="0,00" onChange={(e) => setDPay(e.target.value)} /></Field>
            <Field label="Cobrador"><PersonSelect value={collector} onChange={(v) => { setCollector(v); setCPay(null); }} roles={['cobrador', 'outro']} empty="Sem cobrador" /></Field>
            <Field label="Pagamento (R$)" hint={payHint(col)}><input className="field" inputMode="decimal" value={cVal} placeholder="0,00" onChange={(e) => setCPay(e.target.value)} disabled={!collector} /></Field>
          </div>
        </div>
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Gastos do dia</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Combustível (R$)"><input className="field" inputMode="decimal" value={fuel.amount} placeholder="0,00" onChange={(e) => setFuel({ ...fuel, amount: e.target.value })} /></Field>
            <Field label="Litros"><input className="field" inputMode="decimal" value={fuel.liters} placeholder="Opcional" onChange={(e) => setFuel({ ...fuel, liters: e.target.value })} /></Field>
          </div>
          {extras.map((x, i) => (
            <div key={i} className="flex gap-2">
              <div className="flex-1"><CategorySelect value={x.category} onChange={(c) => setExtras(extras.map((e, j) => (j === i ? { ...e, category: c } : e)))} /></div>
              <input className="field !w-28" inputMode="decimal" placeholder="R$" value={x.amount} onChange={(e) => setExtras(extras.map((y, j) => (j === i ? { ...y, amount: e.target.value } : y)))} aria-label="Valor" />
              <button type="button" onClick={() => setExtras(extras.filter((_, j) => j !== i))} className={btn.ghost} aria-label="Remover gasto"><X className="h-4 w-4" /></button>
            </div>
          ))}
          <button type="button" onClick={() => setExtras([...extras, { category: 'Pedágio', description: '', amount: '' }])} className="text-sm font-medium text-blue-700 hover:underline">+ Outro gasto (pedágio, lavagem, taxa…)</button>
        </div>
        <div className="md:col-span-2"><Field label="Observação"><input className="field" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" /></Field></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3">
        <p className="flex flex-wrap gap-4 text-sm tabular-nums">
          <span>Bruto <strong className={money.in}>{brl(gross)}</strong></span>
          <span>Saídas <strong className={money.out}>{brl(out)}</strong></span>
          <span>Líquido <strong className={net < 0 ? money.out : 'text-slate-900'}>{brl(net)}</strong></span>
        </p>
        <button onClick={submit} disabled={saving || (!done.length && !out)} className={btn.primary}><ClipboardCheck className="h-4 w-4" /> Fechar carro</button>
      </div>
    </section>
  );
}
