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
  description: string; amount: number; liters: number | null; odometer: number | null;
}
export interface Income {
  id: string; vehicle_id: string; driver_id: string | null; collector_id: string | null; date: string;
  route: string; description: string; amount: number; trips: number; passengers: number | null;
}
export interface Bill {
  id: string; description: string; category: string; vehicle_id: string | null; person_id: string | null;
  amount: number; due_date: string; recurrence: keyof typeof RECUR_LABEL; paid_at: string | null; expense_id: string | null;
}

interface Rows { vehicles: Vehicle; team: Person; expenses: Expense; incomes: Income; bills: Bill }
export type Table = keyof Rows;

interface FleetCtx {
  vehicles: Vehicle[]; team: Person[]; expenses: Expense[]; incomes: Income[]; bills: Bill[];
  loading: boolean;
  /** contas em aberto: vencidas e que vencem nos próximos 7 dias */
  alerts: { overdue: Bill[]; soon: Bill[] };
  plate: (id: string | null) => string;
  person: (id: string | null) => string;
  save: <T extends Table>(table: T, data: Omit<Rows[T], 'id'> | Partial<Rows[T]>, id?: string, quiet?: boolean) => Promise<boolean>;
  remove: (table: Table, id: string) => Promise<boolean>;
  payBill: (b: Bill, date: string, amount: number) => Promise<boolean>;
  exportToExcel: () => Promise<void>;
  reload: () => Promise<void>;
  demo: boolean;
}

const Ctx = createContext<FleetCtx | null>(null);

const nums = <T,>(rows: unknown, keys: (keyof T)[]) =>
  ((rows as T[]) ?? []).map((r) => {
    const o = { ...r };
    keys.forEach((k) => { if (o[k] != null) (o[k] as unknown) = Number(o[k]); });
    return o;
  });

const friendly = (msg: string) =>
  /row-level security|permission denied/i.test(msg)
    ? 'Seu acesso está vencido. Renove a assinatura para continuar lançando.'
    : /vehicles_user_plate/i.test(msg)
      ? 'Você já tem um veículo com essa placa.'
      : /já foi paga|não encontrada/i.test(msg)
        ? msg.replace(/^.*?: /, '')
        : 'Não foi possível salvar. Verifique sua internet e tente de novo.';

export function FleetProvider({ userId, demo = false, children }: { userId: string; demo?: boolean; children: ReactNode }) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [team, setTeam] = useState<Person[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (demo) {
      setLoading(false);
      if (vehicles.length) return;
      const d = demoData();
      setVehicles(d.vehicles); setTeam(d.team); setExpenses(d.expenses); setIncomes(d.incomes); setBills(d.bills);
      return;
    }
    const [v, t, e, i, b] = await Promise.all([
      supabase.from('vehicles').select('id,plate,model,year,capacity,status,km,ownership,service,route,owner_name').order('plate'),
      supabase.from('team').select('id,name,role,phone,pay_type,pay_value,vehicle_id,active').order('name'),
      supabase.from('expenses').select('id,vehicle_id,person_id,date,category,description,amount,liters,odometer').order('date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('incomes').select('id,vehicle_id,driver_id,collector_id,date,route,description,amount,trips,passengers').order('date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('bills').select('id,description,category,vehicle_id,person_id,amount,due_date,recurrence,paid_at,expense_id').order('due_date'),
    ]);
    if ([v, t, e, i, b].some((r) => r.error)) toast.error('Não foi possível carregar seus dados.');
    setVehicles(nums<Vehicle>(v.data, ['km']));
    setTeam(nums<Person>(t.data, ['pay_value']));
    setExpenses(nums<Expense>(e.data, ['amount', 'liters', 'odometer']));
    setIncomes(nums<Income>(i.data, ['amount', 'trips', 'passengers']));
    setBills(nums<Bill>(b.data, ['amount']));
    setLoading(false);
  }, [demo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load, userId]);

  const alerts = useMemo(() => {
    const t = today(), lim = addDays(t, 7);
    const open = bills.filter((b) => !b.paid_at);
    return { overdue: open.filter((b) => b.due_date < t), soon: open.filter((b) => b.due_date >= t && b.due_date <= lim) };
  }, [bills]);

  const plate = (id: string | null) => (id ? vehicles.find((v) => v.id === id)?.plate ?? '—' : 'Geral');
  const person = (id: string | null) => (id ? team.find((p) => p.id === id)?.name ?? '—' : '—');

  const setters = { vehicles: setVehicles, team: setTeam, expenses: setExpenses, incomes: setIncomes, bills: setBills } as Record<Table, (f: (rows: never[]) => unknown[]) => void>;
  const sortRows = (table: Table, rows: Record<string, unknown>[]) =>
    table === 'expenses' || table === 'incomes' ? [...rows].sort((a, b) => (String(a.date) < String(b.date) ? 1 : -1))
      : table === 'bills' ? [...rows].sort((a, b) => (String(a.due_date) > String(b.due_date) ? 1 : -1)) : rows;
  const demoSave = (table: Table, data: object, id?: string) => {
    (setters[table] as unknown as (f: (rows: Record<string, unknown>[]) => unknown[]) => void)((rows) =>
      sortRows(table, id ? rows.map((r) => (r.id === id ? { ...r, ...data } : r)) : [{ id: `demo-new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ...data }, ...rows]));
  };

  const value: FleetCtx = {
    vehicles, team, expenses, incomes, bills, loading, alerts, plate, person, reload: load, demo,
    async save(table, data, id, quiet) {
      if (demo) { demoSave(table, data, id); if (!quiet) toast.success('Salvo (demonstração — nada é gravado).'); return true; }
      const payload = data as Record<string, unknown>;
      const { error } = id
        ? await supabase.from(table).update(payload).eq('id', id)
        : await supabase.from(table).insert({ ...payload, user_id: userId });
      if (error) { toast.error(friendly(error.message)); return false; }
      if (!quiet) toast.success(id ? 'Alterações salvas.' : 'Salvo.');
      await load();
      return true;
    },
    async remove(table, id) {
      if (demo) { (setters[table] as unknown as (f: (rows: { id: string }[]) => unknown[]) => void)((rows) => rows.filter((r) => r.id !== id)); toast.success('Excluído (demonstração).'); return true; }
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) { toast.error(friendly(error.message)); return false; }
      toast.success('Excluído.');
      await load();
      return true;
    },
    async payBill(b, date, amount) {
      if (demo) {
        const eid = `demo-new-${Date.now()}`;
        demoSave('expenses', { id: eid, vehicle_id: b.vehicle_id, person_id: b.person_id, date, category: b.category, description: b.description, amount, liters: null, odometer: null });
        setBills((rows) => {
          const next = rows.map((r) => (r.id === b.id ? { ...r, paid_at: date, amount, expense_id: eid } : r));
          if (b.recurrence !== 'none') {
            const d = new Date(b.due_date + 'T12:00:00');
            if (b.recurrence === 'weekly') d.setDate(d.getDate() + 7); else if (b.recurrence === 'monthly') d.setMonth(d.getMonth() + 1); else d.setFullYear(d.getFullYear() + 1);
            next.push({ ...b, id: `demo-new-${Date.now()}-n`, due_date: d.toISOString().slice(0, 10), paid_at: null, expense_id: null });
          }
          return next.sort((x, y) => (x.due_date > y.due_date ? 1 : -1));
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
    async exportToExcel() {
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      const add = (name: string, rows: object[]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name);
      add('Veículos', vehicles.map((v) => ({
        Placa: v.plate, Modelo: v.model, Ano: v.year, Lugares: v.capacity, Situação: STATUS_LABEL[v.status],
        Tipo: OWNERSHIP_LABEL[v.ownership], Proprietário: v.owner_name ?? '', Serviço: SERVICE_LABEL[v.service], Linha: v.route, Km: v.km ?? '',
      })));
      add('Equipe', team.map((p) => ({
        Nome: p.name, Função: ROLE_LABEL[p.role], Telefone: p.phone ?? '', Pagamento: PAY_LABEL[p.pay_type], Valor: p.pay_value,
        Veículo: p.vehicle_id ? plate(p.vehicle_id) : '', Ativo: p.active ? 'Sim' : 'Não',
      })));
      add('Arrecadação', incomes.map((x) => ({
        Data: fmtDate(x.date), Veículo: plate(x.vehicle_id), Motorista: person(x.driver_id), Cobrador: person(x.collector_id),
        Linha: x.route, Viagens: x.trips, Passageiros: x.passengers ?? '', Observação: x.description, 'Valor (R$)': x.amount,
      })));
      add('Despesas', expenses.map((x) => ({
        Data: fmtDate(x.date), Veículo: plate(x.vehicle_id), Categoria: x.category, Pessoa: x.person_id ? person(x.person_id) : '',
        Descrição: x.description, Litros: x.liters ?? '', Km: x.odometer ?? '', 'Valor (R$)': x.amount,
      })));
      add('Contas', bills.map((x) => ({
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
