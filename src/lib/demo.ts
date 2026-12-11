import type { Bill, Expense, Income, Person, Vehicle } from '@/context/FleetContext';
import { COOP_TAX, FUEL, addDays } from './fleet';
import { today } from './format';

/** Gerador determinístico (mesma demonstração toda vez). */
function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}
let n = 0;
const id = () => `demo-${++n}`;

export function demoData() {
  n = 0;
  const r = rng(42);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const t = today();

  const vehicles: Vehicle[] = [
    { id: id(), plate: 'POX4A21', model: 'Renault Master 16 lug.', year: 2021, capacity: 16, status: 'active', km: 184300, ownership: 'proprio', service: 'vai_e_vem', route: 'Iguatu × Quixelô', owner_name: null },
    { id: id(), plate: 'SBC2F87', model: 'Sprinter 416', year: 2022, capacity: 20, status: 'active', km: 121900, ownership: 'proprio', service: 'linha', route: 'Iguatu × Acopiara', owner_name: null },
    { id: id(), plate: 'OSN7H03', model: 'Topic Ducato', year: 2018, capacity: 15, status: 'active', km: 302450, ownership: 'agregado', service: 'vai_e_vem', route: 'Iguatu × Orós', owner_name: 'Francisco Alves' },
    { id: id(), plate: 'PMJ9C44', model: 'Renault Master', year: 2019, capacity: 16, status: 'maintenance', km: 256780, ownership: 'proprio', service: 'fretamento', route: 'Fretamento escolar', owner_name: null },
  ];
  const [v1, v2, v3, v4] = vehicles.map((v) => v.id);

  const team: Person[] = [
    { id: id(), name: 'José Ribamar', role: 'motorista', phone: '(88) 9 9811-2030', pay_type: 'diaria', pay_value: 120, vehicle_id: v1, active: true },
    { id: id(), name: 'Antônio Carlos', role: 'motorista', phone: '(88) 9 9620-4415', pay_type: 'diaria', pay_value: 130, vehicle_id: v2, active: true },
    { id: id(), name: 'Raimundo Nonato', role: 'motorista', phone: null, pay_type: 'percentual', pay_value: 12, vehicle_id: v3, active: true },
    { id: id(), name: 'Marcos Paulo', role: 'motorista', phone: '(88) 9 9733-0192', pay_type: 'mensal', pay_value: 2200, vehicle_id: v4, active: true },
    { id: id(), name: 'Luciana Sousa', role: 'cobrador', phone: '(88) 9 9455-7781', pay_type: 'diaria', pay_value: 70, vehicle_id: v1, active: true },
    { id: id(), name: 'Pedro Henrique', role: 'cobrador', phone: null, pay_type: 'diaria', pay_value: 70, vehicle_id: v2, active: true },
  ];
  const driverOf = (v: string) => team.find((p) => p.vehicle_id === v && p.role === 'motorista')?.id ?? null;
  const collectorOf = (v: string) => team.find((p) => p.vehicle_id === v && p.role === 'cobrador')?.id ?? null;

  const incomes: Income[] = [];
  const expenses: Expense[] = [];
  const base: Record<string, number> = { [v1]: 620, [v2]: 780, [v3]: 540, [v4]: 900 };
  const km: Record<string, number> = { [v1]: 178000, [v2]: 116000, [v3]: 297000, [v4]: 252000 };

  for (let d = 75; d >= 0; d--) {
    const date = addDays(t, -d);
    const dow = new Date(date + 'T12:00:00').getDay();
    for (const v of [v1, v2, v3, v4]) {
      if (v === v4 && d < 6) continue; // em manutenção nos últimos dias
      if (dow === 0 && v !== v2) continue; // domingo só a linha própria roda
      if (v === v4 && dow === 6) continue; // fretamento escolar não roda sábado
      const factor = dow === 1 || dow === 5 ? 1.18 : dow === 6 ? 0.85 : 1; // segunda e sexta mais cheias
      const amount = Math.round(base[v] * factor * (0.82 + r() * 0.36) / 5) * 5;
      const trips = v === v4 ? 2 : 3 + Math.floor(r() * 3);
      incomes.push({ id: id(), vehicle_id: v, driver_id: driverOf(v), collector_id: collectorOf(v), date,
        route: vehicles.find((x) => x.id === v)!.route, description: '', amount, trips, passengers: Math.round(amount / 14) });
      km[v] += 180 + Math.floor(r() * 90);
      if (r() < 0.38) {
        const liters = Math.round(45 + r() * 30);
        expenses.push({ id: id(), vehicle_id: v, person_id: null, date, category: FUEL, description: pick(['Posto São José', 'Posto Avenida', 'Posto Cidade']), amount: Math.round(liters * 6.19 * 100) / 100, liters, odometer: km[v] });
      }
      if (v !== v3 && dow !== 0) {
        const drv = team.find((p) => p.id === driverOf(v));
        if (drv?.pay_type === 'diaria') expenses.push({ id: id(), vehicle_id: v, person_id: drv.id, date, category: 'Motorista', description: 'Diária', amount: drv.pay_value, liters: null, odometer: null });
        const col = team.find((p) => p.id === collectorOf(v));
        if (col) expenses.push({ id: id(), vehicle_id: v, person_id: col.id, date, category: 'Cobrador', description: 'Diária', amount: col.pay_value, liters: null, odometer: null });
      }
    }
    if (r() < 0.07) {
      const v = pick([v1, v2, v3, v4]);
      const [category, description, amount] = pick<[string, string, number]>([
        ['Manutenção', 'Troca de pastilhas de freio', 380], ['Troca de óleo', 'Óleo + filtros', 460], ['Pneus', '2 pneus dianteiros', 1580],
        ['Peças', 'Correia do alternador', 240], ['Lavagem/Higienização', 'Lavagem completa', 80], ['Manutenção', 'Alinhamento e balanceamento', 160],
      ]);
      expenses.push({ id: id(), vehicle_id: v, person_id: null, date, category, description, amount, liters: null, odometer: km[v] });
    }
  }
  expenses.push({ id: id(), vehicle_id: v4, person_id: null, date: addDays(t, -4), category: 'Manutenção', description: 'Retífica da embreagem', amount: 2350, liters: null, odometer: km[v4] });

  // Contas: pagas (viram despesa) e em aberto
  const bills: Bill[] = [];
  const monthly = (desc: string, category: string, amount: number, day: number, vehicle_id: string | null, person_id: string | null = null) => {
    for (let m = 2; m >= 0; m--) {
      const d = new Date(t + 'T12:00:00'); d.setMonth(d.getMonth() - m); d.setDate(day);
      const due = d.toISOString().slice(0, 10);
      const isPast = due < addDays(t, -2);
      const e = isPast ? { id: id(), vehicle_id, person_id, date: due, category, description: desc, amount, liters: null, odometer: null } : null;
      if (e) expenses.push(e);
      bills.push({ id: id(), description: desc, category, vehicle_id, person_id, amount, due_date: due, recurrence: 'monthly', paid_at: isPast ? due : null, expense_id: e?.id ?? null });
    }
  };
  monthly('Taxa da cooperativa', COOP_TAX, 350, 10, v1);
  monthly('Taxa da cooperativa', COOP_TAX, 350, 10, v3);
  monthly('Parcela da Sprinter (36/48)', 'Financiamento/Parcela', 3890, 15, v2);
  monthly('Salário Marcos Paulo', 'Motorista', 2200, 5, v4, team[3].id);
  monthly('Rastreador da frota', 'Rastreador/Monitoramento', 189.9, 20, null);
  bills.push(
    { id: id(), description: 'Seguro APP passageiros', category: 'Seguro', vehicle_id: v2, person_id: null, amount: 1240, due_date: addDays(t, 4), recurrence: 'yearly', paid_at: null, expense_id: null },
    { id: id(), description: 'Vistoria ARCE', category: 'Vistoria (ARCE/DETRAN)', vehicle_id: v3, person_id: null, amount: 280, due_date: addDays(t, -3), recurrence: 'yearly', paid_at: null, expense_id: null },
    { id: id(), description: 'IPVA', category: 'IPVA', vehicle_id: v1, person_id: null, amount: 2480, due_date: addDays(t, 26), recurrence: 'yearly', paid_at: null, expense_id: null },
    { id: id(), description: 'Licenciamento', category: 'Licenciamento', vehicle_id: v4, person_id: null, amount: 160, due_date: addDays(t, 45), recurrence: 'yearly', paid_at: null, expense_id: null },
  );

  const desc = <T extends { date: string }>(a: T[]) => a.sort((x, y) => (x.date < y.date ? 1 : -1));
  return { vehicles, team, incomes: desc(incomes), expenses: desc(expenses), bills: bills.sort((a, b) => (a.due_date > b.due_date ? 1 : -1)) };
}
