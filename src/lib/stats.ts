import type { Expense, Income, Vehicle } from '@/context/FleetContext';
import { inPeriod, type Period } from './fleet';

export interface VehicleStat {
  v: Vehicle; income: number; expense: number; profit: number; margin: number; trips: number; days: number; perDay: number;
}

export function vehicleStats(vehicles: Vehicle[], incomes: Income[], expenses: Expense[], p: Period): VehicleStat[] {
  return vehicles.map((v) => {
    const inc = incomes.filter((x) => x.vehicle_id === v.id && inPeriod(x.date, p));
    const exp = expenses.filter((x) => x.vehicle_id === v.id && inPeriod(x.date, p));
    const income = inc.reduce((s, x) => s + x.amount, 0);
    const expense = exp.reduce((s, x) => s + x.amount, 0);
    const days = new Set(inc.map((x) => x.date)).size;
    return {
      v, income, expense, profit: income - expense, margin: income > 0 ? ((income - expense) / income) * 100 : 0,
      trips: inc.reduce((s, x) => s + x.trips, 0), days, perDay: days ? income / days : 0,
    };
  });
}
