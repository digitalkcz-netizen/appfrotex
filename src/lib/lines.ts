import type { Expense, Income, Line, Trip, Vehicle } from '@/context/FleetContext';
import { inPeriod, type Period } from './fleet';

export const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const hhmm = (t: string | null) => (t ? t.slice(0, 5) : '--:--');
export const daysText = (w: number[]) => {
  const s = [...w].sort().join(',');
  if (s === '0,1,2,3,4,5,6') return 'Todos os dias';
  if (s === '1,2,3,4,5,6') return 'Seg a Sáb';
  if (s === '1,2,3,4,5') return 'Seg a Sex';
  return [...w].sort().map((d) => WEEKDAYS[d]).join(', ');
};

export interface LineStat {
  line: Line | null; id: string; trips: number; passengers: number; income: number; km: number;
  perTrip: number; perKm: number; occupancy: number; cost: number; profit: number;
}

/**
 * Resultado por linha no período. Arrecadação vem das viagens feitas (e de lançamentos avulsos com linha).
 * O custo é estimado: as despesas de cada carro são divididas entre as linhas pelos km que ele rodou em cada uma.
 */
export function lineStats(lines: Line[], trips: Trip[], incomes: Income[], expenses: Expense[], vehicles: Vehicle[], p: Period): LineStat[] {
  const done = trips.filter((t) => t.status === 'done' && inPeriod(t.date, p));
  const dist = (lid: string | null) => lines.find((l) => l.id === lid)?.distance_km || 1;
  const vKm = new Map<string, number>();
  done.forEach((t) => vKm.set(t.vehicle_id, (vKm.get(t.vehicle_id) ?? 0) + dist(t.line_id)));
  const vCost = new Map<string, number>();
  expenses.filter((e) => e.vehicle_id && inPeriod(e.date, p)).forEach((e) => vCost.set(e.vehicle_id!, (vCost.get(e.vehicle_id!) ?? 0) + e.amount));

  const ids = [...new Set([...lines.map((l) => l.id), ...done.map((t) => t.line_id ?? '')])];
  return ids.map((id) => {
    const line = lines.find((l) => l.id === id) ?? null;
    const ts = done.filter((t) => (t.line_id ?? '') === id);
    const manual = incomes.filter((i) => (i.line_id ?? '') === id && !i.closing_id && inPeriod(i.date, p));
    const income = ts.reduce((s, t) => s + t.amount, 0) + manual.reduce((s, i) => s + i.amount, 0);
    const passengers = ts.reduce((s, t) => s + t.passengers, 0);
    const km = (line?.distance_km ?? 0) * ts.length;
    const seats = ts.reduce((s, t) => s + (vehicles.find((v) => v.id === t.vehicle_id)?.capacity ?? 0), 0);
    const cost = ts.reduce((s, t) => s + (vCost.get(t.vehicle_id) ?? 0) * (dist(t.line_id) / (vKm.get(t.vehicle_id) || 1)), 0);
    const n = ts.length + manual.reduce((s, i) => s + i.trips, 0);
    return {
      line, id, trips: n, passengers, income, km, cost, profit: income - cost,
      perTrip: n ? income / n : 0, perKm: km ? income / km : 0, occupancy: seats ? (passengers / seats) * 100 : 0,
    };
  }).filter((s) => s.line?.active || s.trips > 0);
}
