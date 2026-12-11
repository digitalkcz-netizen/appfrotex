import { closeLocal, planLocal, type Bill, type Expense, type Line, type Person, type Schedule, type Vehicle } from '@/context/FleetContext';
import { COOP_TAX, FUEL, addDays } from './fleet';
import { today } from './format';

/** Gerador determinístico (a demonstração é sempre igual). */
function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}
let n = 0;
const id = () => `demo-${++n}`;

export function demoData() {
  n = 0;
  const r = rng(7);
  const t = today();

  const vehicles: Vehicle[] = [
    { id: id(), plate: 'POX4A21', model: 'Renault Master', year: 2021, capacity: 16, status: 'active', km: 184300, ownership: 'proprio', service: 'vai_e_vem', route: 'Iguatu × Quixelô', owner_name: null },
    { id: id(), plate: 'SBC2F87', model: 'Sprinter 416', year: 2022, capacity: 20, status: 'active', km: 121900, ownership: 'proprio', service: 'linha', route: 'Iguatu × Acopiara', owner_name: null },
    { id: id(), plate: 'OSN7H03', model: 'Fiat Ducato', year: 2018, capacity: 15, status: 'active', km: 302450, ownership: 'agregado', service: 'vai_e_vem', route: 'Iguatu × Orós', owner_name: 'Francisco Alves' },
    { id: id(), plate: 'PMJ9C44', model: 'Renault Master', year: 2019, capacity: 16, status: 'maintenance', km: 256780, ownership: 'proprio', service: 'fretamento', route: 'Fretamento escolar', owner_name: null },
  ];
  const [v1, v2, v3, v4] = vehicles.map((v) => v.id);

  const team: Person[] = [
    { id: id(), name: 'José Ribamar', role: 'motorista', phone: '(88) 9 9811-2030', pay_type: 'diaria', pay_value: 120, vehicle_id: v1, active: true },
    { id: id(), name: 'Antônio Carlos', role: 'motorista', phone: '(88) 9 9620-4415', pay_type: 'diaria', pay_value: 130, vehicle_id: v2, active: true },
    { id: id(), name: 'Raimundo Nonato', role: 'motorista', phone: null, pay_type: 'percentual', pay_value: 15, vehicle_id: v3, active: true },
    { id: id(), name: 'Marcos Paulo', role: 'motorista', phone: '(88) 9 9733-0192', pay_type: 'mensal', pay_value: 2200, vehicle_id: v4, active: true },
    { id: id(), name: 'Luciana Sousa', role: 'cobrador', phone: '(88) 9 9455-7781', pay_type: 'diaria', pay_value: 70, vehicle_id: v1, active: true },
    { id: id(), name: 'Pedro Henrique', role: 'cobrador', phone: null, pay_type: 'diaria', pay_value: 70, vehicle_id: v2, active: true },
  ];
  const driverOf = (v: string) => team.find((p) => p.vehicle_id === v && p.role === 'motorista') ?? null;
  const collectorOf = (v: string) => team.find((p) => p.vehicle_id === v && p.role === 'cobrador') ?? null;

  const lines: Line[] = [
    { id: id(), name: 'Iguatu × Quixelô', origin: 'Iguatu', destination: 'Quixelô', distance_km: 28, fare: 9, program: 'vai_e_vem', active: true,
      stops: [{ name: 'Gadelha', fare: 4 }, { name: 'Riacho Vermelho', fare: 6 }] },
    { id: id(), name: 'Iguatu × Acopiara', origin: 'Iguatu', destination: 'Acopiara', distance_km: 52, fare: 14, program: 'linha', active: true,
      stops: [{ name: 'Suassurana', fare: 7 }, { name: 'Trussu', fare: 10 }] },
    { id: id(), name: 'Iguatu × Orós', origin: 'Iguatu', destination: 'Orós', distance_km: 40, fare: 11, program: 'vai_e_vem', active: true,
      stops: [{ name: 'Guassussê', fare: 7 }] },
    { id: id(), name: 'Fretamento escolar', origin: 'Zona rural', destination: 'Iguatu', distance_km: 35, fare: 0, program: 'fretamento', active: true, stops: [] },
  ];
  const [l1, l2, l3, l4] = lines.map((l) => l.id);
  const fareOf = (lid: string | null) => lines.find((l) => l.id === lid)?.fare ?? 0;

  const sch = (line_id: string, vehicle_id: string, list: [string, 'ida' | 'volta'][], weekdays: number[]): Schedule[] =>
    list.map(([dep, direction]) => ({ id: id(), line_id, vehicle_id, departure: dep + ':00', direction, weekdays,
      driver_id: driverOf(vehicle_id)?.id ?? null, collector_id: collectorOf(vehicle_id)?.id ?? null, active: true }));
  const schedules: Schedule[] = [
    ...sch(l1, v1, [['05:30', 'ida'], ['07:30', 'volta'], ['11:00', 'ida'], ['13:00', 'volta'], ['16:30', 'ida'], ['18:00', 'volta']], [1, 2, 3, 4, 5, 6]),
    ...sch(l2, v2, [['05:00', 'ida'], ['08:00', 'volta'], ['12:00', 'ida'], ['15:30', 'volta']], [0, 1, 2, 3, 4, 5, 6]),
    ...sch(l3, v3, [['06:00', 'ida'], ['09:00', 'volta'], ['13:30', 'ida'], ['17:00', 'volta']], [1, 2, 3, 4, 5, 6]),
    ...sch(l4, v4, [['06:30', 'ida'], ['12:00', 'volta']], [1, 2, 3, 4, 5]),
  ];

  let data = { vehicles, team, lines, schedules, trips: [], closings: [], incomes: [], expenses: [] as Expense[], bills: [] as Bill[] } as Parameters<typeof closeLocal>[0];

  const capOf = (v: string) => vehicles.find((x) => x.id === v)!.capacity;
  for (let d = 75; d >= 0; d--) {
    const date = addDays(t, -d);
    const dow = new Date(date + 'T12:00:00').getDay();
    const peak = dow === 1 || dow === 5 ? 1.15 : dow === 6 || dow === 0 ? 0.8 : 1;
    let planned = planLocal(data, date).filter((x) => !(x.vehicle_id === v4 && d < 6)); // carro 4 parado em manutenção
    planned = planned.map((tr, i) => {
      if (d === 0 && i % 6 > 1) return tr; // hoje: só as primeiras viagens já feitas
      if (r() < 0.03) return { ...tr, status: 'canceled' as const, notes: 'Pneu furado' };
      if (tr.line_id === l4) return { ...tr, status: 'done' as const, passengers: 14, amount: 450 };
      const pax = Math.max(3, Math.round(capOf(tr.vehicle_id) * (0.45 + r() * 0.5) * peak));
      const fullFare = fareOf(tr.line_id);
      const amount = Math.round(pax * fullFare * (0.82 + r() * 0.12)); // parte paga trecho menor
      return { ...tr, status: 'done' as const, passengers: Math.min(pax, capOf(tr.vehicle_id)), amount };
    });
    data = { ...data, trips: [...data.trips, ...planned] };
    if (d === 0) continue; // hoje fica para o acerto
    for (const v of [v1, v2, v3, v4]) {
      const done = planned.filter((x) => x.vehicle_id === v && x.status === 'done');
      if (!done.length) continue;
      const gross = done.reduce((s, x) => s + x.amount, 0);
      const drv = driverOf(v), col = collectorOf(v);
      const driver_pay = drv?.pay_type === 'diaria' ? drv.pay_value : drv?.pay_type === 'percentual' ? Math.round(gross * drv.pay_value) / 100 : 0;
      const extras = r() < 0.45 ? [(() => { const liters = Math.round(45 + r() * 30); return { category: FUEL, description: 'Abastecimento', amount: Math.round(liters * 619) / 100, liters }; })()] : [];
      data = closeLocal(data, { date, vehicle_id: v, driver_id: drv?.id ?? null, collector_id: col?.id ?? null, driver_pay, collector_pay: col?.pay_value ?? 0, extras, notes: '' });
    }
  }

  const exp: Expense[] = [];
  const add = (e: Omit<Expense, 'id' | 'closing_id' | 'liters' | 'odometer' | 'person_id'> & Partial<Expense>) =>
    exp.push({ id: id(), closing_id: null, liters: null, odometer: null, person_id: null, ...e } as Expense);
  for (let d = 70; d > 0; d -= 9 + Math.floor(r() * 6)) {
    const opts: [string, string, number][] = [['Manutenção', 'Pastilhas de freio', 380], ['Troca de óleo', 'Óleo + filtros', 460], ['Pneus', '2 pneus dianteiros', 1580],
      ['Peças', 'Correia do alternador', 240], ['Lavagem/Higienização', 'Lavagem completa', 80], ['Manutenção', 'Alinhamento e balanceamento', 160]];
    const [category, description, amount] = opts[Math.floor(r() * opts.length)];
    add({ vehicle_id: [v1, v2, v3, v4][Math.floor(r() * 4)], date: addDays(t, -d), category, description, amount });
  }
  add({ vehicle_id: v4, date: addDays(t, -4), category: 'Manutenção', description: 'Retífica da embreagem', amount: 2350 });

  const bills: Bill[] = [];
  const monthly = (desc: string, category: string, amount: number, day: number, vehicle_id: string | null, person_id: string | null = null) => {
    for (let m = 2; m >= 0; m--) {
      const dt = new Date(t + 'T12:00:00'); dt.setMonth(dt.getMonth() - m); dt.setDate(day);
      const due = dt.toISOString().slice(0, 10);
      const paid = due < addDays(t, -2);
      const eid = paid ? id() : null;
      if (eid) exp.push({ id: eid, vehicle_id, person_id, date: due, category, description: desc, amount, liters: null, odometer: null, closing_id: null });
      bills.push({ id: id(), description: desc, category, vehicle_id, person_id, amount, due_date: due, recurrence: 'monthly', paid_at: paid ? due : null, expense_id: eid });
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

  const all = [...data.expenses, ...exp].sort((a, b) => (a.date < b.date ? 1 : -1));
  return { ...data, expenses: all, bills: bills.sort((a, b) => (a.due_date > b.due_date ? 1 : -1)) };
}
