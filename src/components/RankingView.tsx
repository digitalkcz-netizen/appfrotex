import { useMemo, useState } from 'react';
import { DollarSign, Percent, TrendingUp, Trophy, UserRound } from 'lucide-react';
import { useFleet } from '@/context/FleetContext';
import { inPeriod, makePeriod } from '@/lib/fleet';
import { brl } from '@/lib/format';
import { vehicleStats } from '@/lib/stats';
import { PeriodBar } from './common';

interface Item { id: string; title: string; sub: string; value: number }

function RankCard({ title, icon, items, fmt }: { title: string; icon: React.ReactNode; items: Item[]; fmt: (n: number) => string }) {
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 1);
  return (
    <div className="rounded-xl bg-white p-5 shadow-lg">
      <div className="mb-4 flex items-center gap-3">{icon}<h3 className="text-lg font-semibold text-gray-800">{title}</h3></div>
      {items.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">Sem dados no período.</p> : (
        <ol className="space-y-3">
          {items.map((m, i) => (
            <li key={m.id} className="flex items-center gap-3">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                i === 0 ? 'bg-yellow-400 text-white' : i === 1 ? 'bg-gray-400 text-white' : i === 2 ? 'bg-orange-400 text-white' : 'bg-gray-200 text-gray-700'}`}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate font-semibold text-gray-900">{m.title}</p>
                  <p className={`whitespace-nowrap font-bold ${m.value < 0 ? 'text-orange-600' : 'text-gray-900'}`}>{fmt(m.value)}</p>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-gray-100"><div className={`h-1.5 rounded-full ${m.value < 0 ? 'bg-orange-400' : 'bg-blue-500'}`} style={{ width: `${(Math.abs(m.value) / max) * 100}%` }} /></div>
                <p className="mt-0.5 truncate text-xs text-gray-500">{m.sub}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function RankingView() {
  const { vehicles, team, expenses, incomes } = useFleet();
  const [period, setPeriod] = useState(makePeriod('month'));

  const stats = useMemo(() => vehicleStats(vehicles, incomes, expenses, period), [vehicles, incomes, expenses, period]);
  const rank = (by: (s: (typeof stats)[number]) => number, sub: (s: (typeof stats)[number]) => string, onlyWithIncome = false) =>
    stats.filter((s) => !onlyWithIncome || s.income > 0).sort((a, b) => by(b) - by(a)).map((s) => ({ id: s.v.id, title: s.v.plate, sub: sub(s), value: by(s) }));

  const drivers = useMemo(() => team.filter((p) => p.role === 'motorista' || p.role === 'outro').map((p) => {
    const inc = incomes.filter((x) => x.driver_id === p.id && inPeriod(x.date, period));
    const total = inc.reduce((s, x) => s + x.amount, 0);
    const days = new Set(inc.map((x) => x.date)).size;
    const trips = inc.reduce((s, x) => s + x.trips, 0);
    return { id: p.id, title: p.name, value: days ? total / days : 0, sub: `${brl(total)} em ${days} dia(s) · ${trips} viagem(ns)`, total };
  }).filter((d) => d.total > 0).sort((a, b) => b.value - a.value), [team, incomes, period]);

  return (
    <div className="space-y-6">
      <PeriodBar value={period} onChange={setPeriod} dark />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <RankCard title="Mais lucro" icon={<Trophy className="h-6 w-6 text-yellow-500" />} fmt={brl}
          items={rank((s) => s.profit, (s) => `${brl(s.income)} arrecadado − ${brl(s.expense)} de despesas`)} />
        <RankCard title="Melhor média por dia rodado" icon={<TrendingUp className="h-6 w-6 text-green-600" />} fmt={brl}
          items={rank((s) => s.perDay, (s) => `${s.days} dia(s) rodados · ${s.trips} viagem(ns)`, true)} />
        <RankCard title="Melhor margem" icon={<Percent className="h-6 w-6 text-purple-600" />} fmt={(n) => `${n.toFixed(1)}%`}
          items={rank((s) => s.margin, (s) => `Lucro de ${brl(s.profit)}`, true)} />
        <RankCard title="Mais gastos" icon={<DollarSign className="h-6 w-6 text-red-500" />} fmt={brl}
          items={rank((s) => s.expense, (s) => s.income ? `${((s.expense / s.income) * 100).toFixed(0)}% da arrecadação` : 'sem arrecadação no período')} />
        <div className="lg:col-span-2">
          <RankCard title="Motoristas — média arrecadada por dia" icon={<UserRound className="h-6 w-6 text-blue-600" />} fmt={brl} items={drivers} />
        </div>
      </div>
    </div>
  );
}
