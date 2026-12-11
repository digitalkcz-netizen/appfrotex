import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { fmtDate, today } from '@/lib/format';
import { demoData } from '@/lib/demo';
import { OWNERSHIP_LABEL, PAY_LABEL, RECUR_LABEL, ROLE_LABEL, SERVICE_LABEL, STATUS_LABEL, addDays } from '@/lib/fleet';

export interface Vehicle {
  id: string; plate: string; model: string; year: number; capacity: number;
  status: keyof typeof STATUS_LABEL; km: number | null;
  ownership: keyof typeof OWNERSHIP_LABEL; service: keyof typeof SERVICE_LABEL; route: string; owner_name: string | null;
}
export interface Person {
  id: string; name: string; role: keyof typeof ROLE_LABEL; phone: string | null;
  pay_type: keyof typeof PAY_LABEL; pay_value: number; vehicle_id: string | null; active: boolean;
}
export interface Expense {
  id: string; vehicle_id: string | null; person_id: string | null; date: string; category: string;
  description: string; amount: number; liters: number | null; odometer: number | null; closing_id: string | null;
}
export interface Income {
  id: string; vehicle_id: string; driver_id: string | null; collector_id: string | null; line_id: string | null; closing_id: string | null;
  date: string; route: string; description: string; amount: number; trips: number; passengers: number | null;
}
export interface Bill {
  id: string; description: string; category: string; vehicle_id: string | null; person_id: string | null;
  amount: number; due_date: string; recurrence: keyof typeof RECUR_LABEL; paid_at: string | null; expense_id: string | null;
}
export interface Stop { name: string; fare: number }
export interface Line {
  id: string; name: string; origin: string; destination: string; stops: Stop[]; distance_km: number | null;
  fare: number; program: keyof typeof SERVICE_LABEL; active: boolean;
}
export interface Schedule {
  id: string; line_id: string; departure: string; direction: 'ida' | 'volta'; weekdays: number[];
  vehicle_id: string | null; driver_id: string | null; collector_id: string | null; active: boolean;
}
export interface Trip {
  id: string; date: string; line_id: string | null; schedule_id: string | null; vehicle_id: string;
  driver_id: string | null; collector_id: string | null; direction: 'ida' | 'volta'; departure: string | null;
  passengers: number; amount: number; status: 'planned' | 'done' | 'canceled'; notes: string; closing_id: string | null;
}
export interface Closing {
  id: string; date: string; vehicle_id: string; driver_id: string | null; gross: number; expenses: number; crew_pay: number; net: number; notes: string;
}
export interface CloseArgs {
  date: string; vehicle_id: string; driver_id: string | null; collector_id: string | null;
  driver_pay: number; collector_pay: number; extras: { category: string; description: string; amount: number; liters: number | null }[]; notes: string;
}

interface Rows { vehicles: Vehicle; team: Person; expenses: Expense; incomes: Income; bills: Bill; lines: Line; schedules: Schedule; trips: Trip; closings: Closing }
export type Table = keyof Rows;
type Data = { [K in Table]: Rows[K][] };

interface FleetCtx extends Data {
  loading: boolean;
  demo: boolean;
  alerts: { overdue: Bill[]; soon: Bill[] };
  plate: (id: string | null) => string;
  person: (id: string | null) => string;
  lineName: (id: string | null) => string;
  save: <T extends Table>(table: T, data: Partial<Rows[T]>, id?: string, quiet?: boolean) => Promise<boolean>;
  remove: (table: Table, id: string, quiet?: boolean) => Promise<boolean>;
  bulkUpdate: <T extends Table>(table: T, ids: string[], patch: Partial<Rows[T]>) => Promise<boolean>;
  payBill: (b: Bill, date: string, amount: number) => Promise<boolean>;
  planDay: (date: string) => Promise<number>;
  closeDay: (a: CloseArgs) => Promise<boolean>;
  exportToExcel: () => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<FleetCtx | null>(null);

const nums = <T,>(rows: unknown, keys: (keyof T)[]) =>
  ((rows as T[]) ?? []).map((r) => {
    const o = { ...r };
    keys.forEach((k) => { if (o[k] != null) (o[k] as unknown) = Number(o[k]); });
    return o;
  });

const friendly = (msg: string) =>
  /row-level security|permission denied/i.test(msg) ? 'Seu acesso está vencido. Renove a assinatura para continuar lançando.'
    : /vehicles_user_plate/i.test(msg) ? 'Você já tem um veículo com essa placa.'
      : /já foi|não encontrada/i.test(msg) ? msg.replace(/^.*?: /, '')
        : 'Não foi possível salvar. Verifique sua internet e tente de novo.';

const EMPTY: Data = { vehicles: [], team: [], expenses: [], incomes: [], bills: [], lines: [], schedules: [], trips: [], closings: [] };
const uid = () => `demo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const byDateDesc = <T extends { date: string }>(a: T[]) => [...a].sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
const SORT: Partial<Record<Table, (rows: never[]) => unknown[]>> = {
  expenses: byDateDesc as never, incomes: byDateDesc as never, closings: byDateDesc as never,
  bills: ((a: Bill[]) => [...a].sort((x, y) => (x.due_date > y.due_date ? 1 : -1))) as never,
  trips: ((a: Trip[]) => [...a].sort((x, y) => (x.date + (x.departure ?? '99') > y.date + (y.departure ?? '99') ? 1 : -1))) as never,
};

/** Mesmo cálculo do close_vehicle_day do banco, para a demonstração. */
export function closeLocal(d: Data, a: CloseArgs): Data {
  const cid = uid();
  const done = d.trips.filter((t) => t.vehicle_id === a.vehicle_id && t.date === a.date && t.status === 'done' && !t.closing_id);
  const gross = done.reduce((s, t) => s + t.amount, 0);
  const ex = a.extras.reduce((s, e) => s + e.amount, 0);
  const pay = a.driver_pay + a.collector_pay;
  const closing: Closing = { id: cid, date: a.date, vehicle_id: a.vehicle_id, driver_id: a.driver_id, gross, expenses: ex, crew_pay: pay, net: gross - ex - pay, notes: a.notes };
  const groups = new Map<string, Trip[]>();
  done.forEach((t) => groups.set(t.line_id ?? '', [...(groups.get(t.line_id ?? '') ?? []), t]));
  const incomes: Income[] = [...groups].map(([lid, ts]) => ({
    id: uid(), vehicle_id: a.vehicle_id, driver_id: a.driver_id, collector_id: a.collector_id, line_id: lid || null, closing_id: cid, date: a.date,
    route: d.lines.find((l) => l.id === lid)?.name ?? 'Avulsa', description: 'Fechamento do dia',
    amount: ts.reduce((s, t) => s + t.amount, 0), trips: ts.length, passengers: ts.reduce((s, t) => s + t.passengers, 0),
  })).filter((i) => i.amount > 0);
  const exp = (category: string, description: string, amount: number, person_id: string | null = null, liters: number | null = null): Expense =>
    ({ id: uid(), vehicle_id: a.vehicle_id, person_id, date: a.date, category, description, amount, liters, odometer: null, closing_id: cid });
  const expenses = [
    ...a.extras.filter((e) => e.amount > 0).map((e) => exp(e.category, e.description, e.amount, null, e.liters)),
    ...(a.driver_pay > 0 ? [exp('Motorista', 'Diária', a.driver_pay, a.driver_id)] : []),
    ...(a.collector_pay > 0 ? [exp('Cobrador', 'Diária', a.collector_pay, a.collector_id)] : []),
  ];
  return {
    ...d,
    closings: byDateDesc([closing, ...d.closings]),
    incomes: byDateDesc([...incomes, ...d.incomes]),
    expenses: byDateDesc([...expenses, ...d.expenses]),
    trips: d.trips.map((t) => (done.includes(t) ? { ...t, closing_id: cid } : t)),
  };
}

/** Viagens previstas pela escala para uma data (usado no banco via plan_day e na demonstração). */
export function planLocal(d: Data, date: string): Trip[] {
  const dow = new Date(date + 'T12:00:00').getDay();
  const closed = new Set(d.closings.filter((c) => c.date === date).map((c) => c.vehicle_id));
  const exists = new Set(d.trips.filter((t) => t.date === date && t.schedule_id).map((t) => t.schedule_id));
  return d.schedules
    .filter((s) => s.active && s.vehicle_id && s.weekdays.includes(dow) && !exists.has(s.id) && !closed.has(s.vehicle_id!) && d.lines.find((l) => l.id === s.line_id)?.active)
    .map((s) => ({ id: uid(), date, line_id: s.line_id, schedule_id: s.id, vehicle_id: s.vehicle_id!, driver_id: s.driver_id, collector_id: s.collector_id,
      direction: s.direction, departure: s.departure, passengers: 0, amount: 0, status: 'planned', notes: '', closing_id: null }));
}

export function FleetProvider({ userId, demo = false, children }: { userId: string; demo?: boolean; children: ReactNode }) {
  const [d, setD] = useState<Data>(EMPTY);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (demo) {
      setD((cur) => (cur.vehicles.length ? cur : demoData()));
      setLoading(false);
      return;
    }
    const since = addDays(today(), -400);
    const r = await Promise.all([
      supabase.from('vehicles').select('id,plate,model,year,capacity,status,km,ownership,service,route,owner_name').order('plate'),
      supabase.from('team').select('id,name,role,phone,pay_type,pay_value,vehicle_id,active').order('name'),
      supabase.from('expenses').select('id,vehicle_id,person_id,date,category,description,amount,liters,odometer,closing_id').order('date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('incomes').select('id,vehicle_id,driver_id,collector_id,line_id,closing_id,date,route,description,amount,trips,passengers').order('date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('bills').select('id,description,category,vehicle_id,person_id,amount,due_date,recurrence,paid_at,expense_id').order('due_date'),
      supabase.from('lines').select('id,name,origin,destination,stops,distance_km,fare,program,active').order('name'),
      supabase.from('schedules').select('id,line_id,departure,direction,weekdays,vehicle_id,driver_id,collector_id,active').order('departure'),
      supabase.from('trips').select('id,date,line_id,schedule_id,vehicle_id,driver_id,collector_id,direction,departure,passengers,amount,status,notes,closing_id').gte('date', since).order('date').order('departure'),
      supabase.from('closings').select('id,date,vehicle_id,driver_id,gross,expenses,crew_pay,net,notes').order('date', { ascending: false }),
    ]);
    if (r.some((x) => x.error)) toast.error('Não foi possível carregar seus dados.');
    setD({
      vehicles: nums<Vehicle>(r[0].data, ['km']),
      team: nums<Person>(r[1].data, ['pay_value']),
      expenses: nums<Expense>(r[2].data, ['amount', 'liters', 'odometer']),
      incomes: nums<Income>(r[3].data, ['amount', 'trips', 'passengers']),
      bills: nums<Bill>(r[4].data, ['amount']),
      lines: nums<Line>(r[5].data, ['distance_km', 'fare']).map((l) => ({ ...l, stops: (l.stops ?? []).map((s) => ({ name: s.name, fare: Number(s.fare) || 0 })) })),
      schedules: (r[6].data as Schedule[]) ?? [],
      trips: nums<Trip>(r[7].data, ['amount', 'passengers']),
      closings: nums<Closing>(r[8].data, ['gross', 'expenses', 'crew_pay', 'net']),
    });
    setLoading(false);
  }, [demo]);

  useEffect(() => { load(); }, [load, userId]);

  const alerts = useMemo(() => {
    const t = today(), lim = addDays(t, 7);
    const open = d.bills.filter((b) => !b.paid_at);
    return { overdue: open.filter((b) => b.due_date < t), soon: open.filter((b) => b.due_date >= t && b.due_date <= lim) };
  }, [d.bills]);

  const plate = (id: string | null) => (id ? d.vehicles.find((v) => v.id === id)?.plate ?? '—' : 'Geral');
  const person = (id: string | null) => (id ? d.team.find((p) => p.id === id)?.name ?? '—' : '—');
  const lineName = (id: string | null) => (id ? d.lines.find((l) => l.id === id)?.name ?? '—' : 'Avulsa');

  const local = <T extends Table>(table: T, f: (rows: Rows[T][]) => Rows[T][]) =>
    setD((cur) => {
      const rows = f(cur[table] as Rows[T][]);
      return { ...cur, [table]: SORT[table] ? SORT[table]!(rows as never[]) : rows };
    });

  const value: FleetCtx = {
    ...d, loading, demo, alerts, plate, person, lineName, reload: load,

    async save(table, data, id, quiet) {
      if (demo) {
        local(table, (rows) => (id ? rows.map((r) => (r.id === id ? { ...r, ...data } : r)) : [{ id: uid(), ...data } as Rows[typeof table], ...rows]));
        if (!quiet) toast.success('Salvo (demonstração: nada é gravado de verdade).');
        return true;
      }
      const payload = data as Record<string, unknown>;
      const { error } = id
        ? await supabase.from(table).update(payload).eq('id', id)
        : await supabase.from(table).insert({ ...payload, user_id: userId });
      if (error) { toast.error(friendly(error.message)); return false; }
      if (!quiet) toast.success(id ? 'Alterações salvas.' : 'Salvo.');
      await load();
      return true;
    },

    async bulkUpdate(table, ids, patch) {
      if (!ids.length) return true;
      if (demo) { local(table, (rows) => rows.map((r) => (ids.includes(r.id) ? { ...r, ...patch } : r))); return true; }
      const { error } = await supabase.from(table).update(patch as Record<string, unknown>).in('id', ids);
      if (error) { toast.error(friendly(error.message)); return false; }
      await load();
      return true;
    },

    async remove(table, id, quiet) {
      if (demo) {
        setD((cur) => {
          let next = { ...cur, [table]: (cur[table] as { id: string }[]).filter((r) => r.id !== id) } as Data;
          if (table === 'closings') next = { ...next, incomes: next.incomes.filter((x) => x.closing_id !== id), expenses: next.expenses.filter((x) => x.closing_id !== id), trips: next.trips.map((t) => (t.closing_id === id ? { ...t, closing_id: null } : t)) };
          return next;
        });
        if (!quiet) toast.success('Excluído (demonstração).');
        return true;
      }
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) { toast.error(friendly(error.message)); return false; }
      if (!quiet) toast.success('Excluído.');
      await load();
      return true;
    },

    async payBill(b, date, amount) {
      if (demo) {
        setD((cur) => {
          const eid = uid();
          const e: Expense = { id: eid, vehicle_id: b.vehicle_id, person_id: b.person_id, date, category: b.category, description: b.description, amount, liters: null, odometer: null, closing_id: null };
          const bills = cur.bills.map((r) => (r.id === b.id ? { ...r, paid_at: date, amount, expense_id: eid } : r));
          if (b.recurrence !== 'none') {
            const n = new Date(b.due_date + 'T12:00:00');
            if (b.recurrence === 'weekly') n.setDate(n.getDate() + 7); else if (b.recurrence === 'monthly') n.setMonth(n.getMonth() + 1); else n.setFullYear(n.getFullYear() + 1);
            bills.push({ ...b, id: uid(), due_date: n.toISOString().slice(0, 10), paid_at: null, expense_id: null });
          }
          return { ...cur, expenses: byDateDesc([e, ...cur.expenses]), bills: bills.sort((x, y) => (x.due_date > y.due_date ? 1 : -1)) };
        });
        toast.success('Conta paga (demonstração).');
        return true;
      }
      const { error } = await supabase.rpc('pay_bill', { p_bill: b.id, p_date: date, p_amount: amount });
      if (error) { toast.error(friendly(error.message)); return false; }
      toast.success(b.recurrence === 'none' ? 'Conta paga e lançada nas despesas.' : 'Conta paga. A próxima já foi agendada.');
      await load();
      return true;
    },

    async planDay(date) {
      if (demo) {
        const add = planLocal(d, date);
        local('trips', (rows) => [...rows, ...add]);
        return add.length;
      }
      const { data, error } = await supabase.rpc('plan_day', { p_date: date });
      if (error) { toast.error(friendly(error.message)); return 0; }
      await load();
      return Number(data) || 0;
    },

    async closeDay(a) {
      if (demo) {
        if (d.closings.some((c) => c.vehicle_id === a.vehicle_id && c.date === a.date)) { toast.error('Esse carro já foi fechado nesse dia.'); return false; }
        setD((cur) => closeLocal(cur, a));
        toast.success(`${plate(a.vehicle_id)} fechado (demonstração).`);
        return true;
      }
      const { error } = await supabase.rpc('close_vehicle_day', {
        p_date: a.date, p_vehicle: a.vehicle_id, p_driver: a.driver_id, p_collector: a.collector_id,
        p_driver_pay: a.driver_pay, p_collector_pay: a.collector_pay, p_extras: a.extras, p_notes: a.notes,
      });
      if (error) { toast.error(friendly(error.message)); return false; }
      toast.success(`${plate(a.vehicle_id)} fechado. Arrecadação e despesas lançadas.`);
      await load();
      return true;
    },

    async exportToExcel() {
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      const add = (name: string, rows: object[]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name);
      add('Veículos', d.vehicles.map((v) => ({
        Placa: v.plate, Modelo: v.model, Ano: v.year, Lugares: v.capacity, Situação: STATUS_LABEL[v.status],
        Tipo: OWNERSHIP_LABEL[v.ownership], Proprietário: v.owner_name ?? '', Serviço: SERVICE_LABEL[v.service], Km: v.km ?? '',
      })));
      add('Linhas', d.lines.map((l) => ({
        Linha: l.name, Origem: l.origin, Destino: l.destination, Paradas: l.stops.map((s) => `${s.name} (R$ ${s.fare})`).join(', '),
        'Distância (km)': l.distance_km ?? '', 'Tarifa (R$)': l.fare, Programa: SERVICE_LABEL[l.program], Ativa: l.active ? 'Sim' : 'Não',
      })));
      add('Viagens', d.trips.filter((t) => t.status !== 'planned').map((t) => ({
        Data: fmtDate(t.date), Saída: t.departure?.slice(0, 5) ?? '', Linha: lineName(t.line_id), Sentido: t.direction, Veículo: plate(t.vehicle_id),
        Motorista: person(t.driver_id), Passageiros: t.passengers, 'Valor (R$)': t.amount, Situação: t.status === 'done' ? 'Feita' : 'Cancelada',
      })));
      add('Fechamentos', d.closings.map((c) => ({
        Data: fmtDate(c.date), Veículo: plate(c.vehicle_id), Motorista: person(c.driver_id), Arrecadado: c.gross, 'Gastos do dia': c.expenses, Equipe: c.crew_pay, Líquido: c.net,
      })));
      add('Arrecadação', d.incomes.map((x) => ({
        Data: fmtDate(x.date), Veículo: plate(x.vehicle_id), Linha: x.line_id ? lineName(x.line_id) : x.route, Motorista: person(x.driver_id),
        Viagens: x.trips, Passageiros: x.passengers ?? '', 'Valor (R$)': x.amount,
      })));
      add('Despesas', d.expenses.map((x) => ({
        Data: fmtDate(x.date), Veículo: plate(x.vehicle_id), Categoria: x.category, Pessoa: x.person_id ? person(x.person_id) : '',
        Descrição: x.description, Litros: x.liters ?? '', Km: x.odometer ?? '', 'Valor (R$)': x.amount,
      })));
      add('Equipe', d.team.map((p) => ({ Nome: p.name, Função: ROLE_LABEL[p.role], Telefone: p.phone ?? '', Pagamento: PAY_LABEL[p.pay_type], Valor: p.pay_value, Ativo: p.active ? 'Sim' : 'Não' })));
      add('Contas', d.bills.map((x) => ({
        Vencimento: fmtDate(x.due_date), Descrição: x.description, Categoria: x.category, Veículo: plate(x.vehicle_id),
        Repete: RECUR_LABEL[x.recurrence], 'Valor (R$)': x.amount, Situação: x.paid_at ? `Paga em ${fmtDate(x.paid_at)}` : 'Em aberto',
      })));
      XLSX.writeFile(wb, `frotex_${today()}.xlsx`);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFleet() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useFleet fora do FleetProvider');
  return c;
}
