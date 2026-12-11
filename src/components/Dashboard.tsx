import { useMemo, useState } from 'react';
import { AlertTriangle, BellRing, CalendarDays, Download, Fuel, Route, Truck, Users } from 'lucide-react';
import { Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFleet } from '@/context/FleetContext';
import { FUEL, buckets, daysBetween, inPeriod, makePeriod } from '@/lib/fleet';
import { brl, fmtDate } from '@/lib/format';
import { vehicleStats } from '@/lib/stats';
import { GradientCard, PeriodBar } from './common';
import { dueText } from './BillsManager';

const COLORS = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#64748b'];
const short = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : n.toLocaleString('pt-BR', { maximumFractionDigits: 0 }));

export function Dashboard({ go }: { go: (tab: string) => void }) {
  const { vehicles, team, incomes, expenses, alerts, exportToExcel, plate } = useFleet();
  const [period, setPeriod] = useState(makePeriod('month'));
  const [vf, setVf] = useState('');

  const data = useMemo(() => {
    const inc = incomes.filter((x) => inPeriod(x.date, period) && (!vf || x.vehicle_id === vf));
    const exp = expenses.filter((x) => inPeriod(x.date, period) && (!vf || x.vehicle_id === vf));
    const income = inc.reduce((s, x) => s + x.amount, 0);
    const expense = exp.reduce((s, x) => s + x.amount, 0);
    const trips = inc.reduce((s, x) => s + x.trips, 0);
    const days = new Set(inc.map((x) => x.date)).size;
    const fuel = exp.filter((x) => x.category === FUEL);
    const fuelCost = fuel.reduce((s, x) => s + x.amount, 0);
    const liters = fuel.reduce((s, x) => s + (x.liters ?? 0), 0);
    const fuelWithLiters = fuel.filter((x) => x.liters).reduce((s, x) => s + x.amount, 0);
    const chart = buckets(period).map((b) => {
      const i = inc.filter((x) => b.match(x.date)).reduce((s, x) => s + x.amount, 0);
      const e = exp.filter((x) => b.match(x.date)).reduce((s, x) => s + x.amount, 0);
      return { name: b.label, Arrecadação: i, Despesas: e, Lucro: i - e };
    });
    const byCat = new Map<string, number>();
    exp.forEach((x) => byCat.set(x.category, (byCat.get(x.category) ?? 0) + x.amount));
    const cats = [...byCat].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    const pie = cats.length > 8 ? [...cats.slice(0, 7), { name: 'Outras', value: cats.slice(7).reduce((s, c) => s + c.value, 0) }] : cats;
    return { income, expense, profit: income - expense, trips, days, fuelCost, liters, perLiter: liters ? fuelWithLiters / liters : 0, chart, pie, cats };
  }, [incomes, expenses, period, vf]);

  const stats = useMemo(() => vehicleStats(vehicles, incomes, expenses, period).sort((a, b) => b.profit - a.profit), [vehicles, incomes, expenses, period]);
  const general = expenses.filter((x) => !x.vehicle_id && inPeriod(x.date, period)).reduce((s, x) => s + x.amount, 0);
  const margin = data.income > 0 ? (data.profit / data.income) * 100 : 0;
  const nDays = daysBetween(period.from, period.to) + 1;
  const pending = [...alerts.overdue, ...alerts.soon];

  if (vehicles.length === 0) return <Onboarding go={go} />;

  return (
    <div className="space-y-6">
      {pending.length > 0 && (
        <button onClick={() => go('bills')} className={`flex w-full items-start gap-3 rounded-xl p-4 text-left shadow-lg ${alerts.overdue.length ? 'bg-red-50 ring-1 ring-red-300' : 'bg-amber-50 ring-1 ring-amber-300'}`}>
          {alerts.overdue.length ? <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" /> : <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />}
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-gray-900">
              {alerts.overdue.length > 0 && `${alerts.overdue.length} conta(s) vencida(s)`}
              {alerts.overdue.length > 0 && alerts.soon.length > 0 && ' · '}
              {alerts.soon.length > 0 && `${alerts.soon.length} vence(m) nos próximos 7 dias`}
            </p>
            <ul className="mt-1 space-y-0.5 text-sm text-gray-700">
              {pending.slice(0, 4).map((b) => (
                <li key={b.id} className="truncate">• {b.description}{b.vehicle_id ? ` (${plate(b.vehicle_id)})` : ''} — {b.amount ? brl(b.amount) : 'sem valor'} · <span className={b.due_date < period.to && alerts.overdue.includes(b) ? 'text-red-600' : ''}>{dueText(b.due_date).text}</span></li>
              ))}
              {pending.length > 4 && <li className="text-gray-500">e mais {pending.length - 4}…</li>}
            </ul>
          </div>
          <span className="shrink-0 text-sm font-medium text-blue-700">Ver contas →</span>
        </button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <PeriodBar value={period} onChange={setPeriod} dark />
          <select className="field !w-auto !py-1.5" value={vf} onChange={(e) => setVf(e.target.value)} aria-label="Filtrar veículo">
            <option value="">Frota inteira</option>
            {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}
          </select>
        </div>
        <button onClick={exportToExcel} className="flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-green-700 shadow hover:bg-gray-100">
          <Download className="h-4 w-4" /> Exportar Excel
        </button>
      </div>
      <p className="-mt-3 text-xs text-blue-200/80">{fmtDate(period.from)}{period.from !== period.to && ` a ${fmtDate(period.to)}`} · {nDays} dia(s)</p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <GradientCard color="from-green-500 to-green-700" label="Arrecadação" value={brl(data.income)} hint={data.days ? `${brl(data.income / data.days)} por dia rodado` : 'sem lançamentos'} />
        <GradientCard color="from-red-500 to-red-700" label="Despesas" value={brl(data.expense)} hint={!vf && general ? `${brl(general)} gerais da empresa` : undefined} />
        <GradientCard color={data.profit >= 0 ? 'from-blue-500 to-blue-700' : 'from-orange-500 to-orange-700'} label={data.profit >= 0 ? 'Lucro' : 'Prejuízo'} value={brl(data.profit)} hint={`Margem de ${margin.toFixed(1)}%`} />
        <GradientCard color="from-violet-500 to-violet-700" label="Viagens" value={data.trips.toLocaleString('pt-BR')} hint={data.trips ? `${brl(data.income / data.trips)} por viagem` : undefined} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Mini icon={Truck} label="Carros rodando" value={`${vehicles.filter((v) => v.status === 'active').length} de ${vehicles.length}`} />
        <Mini icon={CalendarDays} label="Dias com arrecadação" value={`${data.days} de ${nDays}`} />
        <Mini icon={Fuel} label="Combustível" value={brl(data.fuelCost)} sub={data.perLiter ? `${data.liters.toLocaleString('pt-BR')} L · ${brl(data.perLiter)}/L` : data.income ? `${((data.fuelCost / data.income) * 100).toFixed(0)}% da arrecadação` : undefined} />
        <Mini icon={Users} label="Equipe ativa" value={`${team.filter((p) => p.active).length} pessoa(s)`} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl bg-white p-5 shadow-lg lg:col-span-2">
          <h3 className="mb-4 font-semibold text-gray-800">Arrecadação × despesas</h3>
          {data.income || data.expense ? (
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={data.chart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis tickFormatter={short} tick={{ fontSize: 11 }} width={48} />
                <Tooltip formatter={(v) => brl(Number(v))} />
                <Legend />
                <Bar dataKey="Arrecadação" fill="#10b981" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Despesas" fill="#ef4444" radius={[3, 3, 0, 0]} />
                <Line dataKey="Lucro" stroke="#2563eb" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          ) : <Empty />}
        </div>
        <div className="rounded-xl bg-white p-5 shadow-lg">
          <h3 className="mb-4 font-semibold text-gray-800">Para onde foi o dinheiro</h3>
          {data.pie.length ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={data.pie} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={1}>
                    {data.pie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => brl(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="mt-2 space-y-1 text-sm">
                {data.pie.map((c, i) => (
                  <li key={c.name} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="flex-1 truncate text-gray-700">{c.name}</span>
                    <span className="text-gray-500">{((c.value / data.expense) * 100).toFixed(0)}%</span>
                    <span className="w-24 text-right font-medium text-gray-900">{brl(c.value)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : <Empty />}
        </div>
      </div>

      {!vf && (
        <div className="overflow-hidden rounded-xl bg-white shadow-lg">
          <h3 className="flex items-center gap-2 px-5 pt-5 font-semibold text-gray-800"><Route className="h-4 w-4" /> Resultado por veículo</h3>
          <div className="overflow-x-auto">
            <table className="mt-3 w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>{['Veículo', 'Arrecadação', 'Despesas', 'Lucro', 'Margem', 'Viagens', 'Média/dia'].map((h) => <th key={h} className="whitespace-nowrap px-4 py-2 text-left font-medium">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {stats.map((s) => (
                  <tr key={s.v.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5"><p className="font-semibold text-gray-900">{s.v.plate}</p><p className="text-xs text-gray-500">{s.v.route || s.v.model}</p></td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-green-600">{brl(s.income)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-red-600">{brl(s.expense)}</td>
                    <td className={`whitespace-nowrap px-4 py-2.5 font-semibold ${s.profit >= 0 ? 'text-blue-700' : 'text-orange-600'}`}>{brl(s.profit)}</td>
                    <td className="px-4 py-2.5 text-gray-600">{s.income ? `${s.margin.toFixed(0)}%` : '—'}</td>
                    <td className="px-4 py-2.5 text-gray-600">{s.trips}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-gray-600">{s.days ? brl(s.perDay) : '—'}</td>
                  </tr>
                ))}
                {general > 0 && (
                  <tr className="bg-gray-50/60">
                    <td className="px-4 py-2.5 text-gray-600">Despesas gerais</td><td />
                    <td className="whitespace-nowrap px-4 py-2.5 text-red-600">{brl(general)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-orange-600">{brl(-general)}</td><td colSpan={3} />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Mini({ icon: Icon, label, value, sub }: { icon: typeof Truck; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/10 p-4 text-white">
      <p className="flex items-center gap-2 text-xs text-blue-100"><Icon className="h-4 w-4" />{label}</p>
      <p className="mt-1 text-lg font-bold">{value}</p>
      {sub && <p className="text-xs text-blue-200">{sub}</p>}
    </div>
  );
}

const Empty = () => <p className="py-16 text-center text-sm text-gray-400">Sem lançamentos nesse período.</p>;

function Onboarding({ go }: { go: (tab: string) => void }) {
  const steps = [
    ['vehicles', 'Cadastre seus veículos', 'Topics e vans, próprias ou agregadas, com a linha que fazem.'],
    ['team', 'Cadastre a equipe', 'Motoristas e cobradores, com diária, salário ou percentual.'],
    ['bills', 'Cadastre as contas fixas', 'Taxa da cooperativa, parcelas, seguro, IPVA, vistoria. O FROTEX avisa antes de vencer.'],
    ['income', 'Lance a arrecadação do dia', 'Pelo "Fechamento do dia" você lança todos os carros de uma vez.'],
  ];
  return (
    <div className="rounded-xl bg-white p-6 shadow-lg md:p-8">
      <h2 className="text-2xl font-bold text-gray-900">Bem-vindo ao FROTEX</h2>
      <p className="mt-1 text-gray-600">Em 4 passos sua frota fica organizada e o painel começa a mostrar quanto cada carro dá de lucro.</p>
      <ol className="mt-6 grid gap-3 md:grid-cols-2">
        {steps.map(([tab, t, d], i) => (
          <li key={tab}>
            <button onClick={() => go(tab)} className="flex h-full w-full gap-3 rounded-xl border border-gray-200 p-4 text-left hover:border-blue-400 hover:bg-blue-50">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 font-bold text-white">{i + 1}</span>
              <span><span className="block font-semibold text-gray-900">{t}</span><span className="text-sm text-gray-600">{d}</span></span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
