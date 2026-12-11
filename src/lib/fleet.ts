import { today } from './format';

export const COOP_TAX = 'Taxa da cooperativa';
export const FUEL = 'Combustível';

/** Categorias de despesa agrupadas para o select. */
export const EXPENSE_GROUPS: { group: string; items: string[] }[] = [
  { group: 'Operação', items: [FUEL, 'Pedágio', 'Lavagem/Higienização', 'Estacionamento', 'Alimentação'] },
  { group: 'Equipe', items: ['Motorista', 'Cobrador', 'Encargos/INSS'] },
  { group: 'Manutenção', items: ['Manutenção', 'Pneus', 'Peças', 'Troca de óleo', 'Revisão'] },
  { group: 'Taxas e documentos', items: [COOP_TAX, 'IPVA', 'Licenciamento', 'Seguro', 'Vistoria (ARCE/DETRAN)', 'Multas'] },
  { group: 'Financeiro', items: ['Financiamento/Parcela', 'Rastreador/Monitoramento', 'Contador', 'Outros'] },
];
export const EXPENSE_CATEGORIES = EXPENSE_GROUPS.flatMap((g) => g.items);

export const SERVICE_LABEL = { vai_e_vem: 'Vai e Vem', linha: 'Linha própria', fretamento: 'Fretamento', outro: 'Outro' } as const;
export const OWNERSHIP_LABEL = { proprio: 'Próprio', agregado: 'Agregado' } as const;
export const STATUS_LABEL = { active: 'Rodando', maintenance: 'Manutenção', inactive: 'Parado' } as const;
export const ROLE_LABEL = { motorista: 'Motorista', cobrador: 'Cobrador', mecanico: 'Mecânico', outro: 'Outro' } as const;
export const PAY_LABEL = { diaria: 'Diária', mensal: 'Salário mensal', percentual: '% da arrecadação', outro: 'Outro' } as const;
export const RECUR_LABEL = { none: 'Não repete', weekly: 'Toda semana', monthly: 'Todo mês', yearly: 'Todo ano' } as const;

// ===== Períodos =====
export type PeriodKey = 'today' | 'week' | 'month' | 'last30' | 'year' | 'custom';
export interface Period { key: PeriodKey; from: string; to: string }

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (s: string, n: number) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };

export function makePeriod(key: PeriodKey, from?: string, to?: string): Period {
  const t = today();
  const d = new Date(t + 'T12:00:00');
  switch (key) {
    case 'today': return { key, from: t, to: t };
    case 'week': { const dow = (d.getDay() + 6) % 7; return { key, from: addDays(t, -dow), to: t }; } // semana começa na segunda
    case 'month': return { key, from: t.slice(0, 8) + '01', to: t };
    case 'last30': return { key, from: addDays(t, -29), to: t };
    case 'year': return { key, from: t.slice(0, 4) + '-01-01', to: t };
    default: return { key, from: from ?? t, to: to ?? t };
  }
}
export const inPeriod = (date: string, p: Period) => date >= p.from && date <= p.to;
export const daysBetween = (a: string, b: string) => Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 86400000);

/** Dias do período (para gráfico diário). Períodos longos são agrupados por mês. */
export function buckets(p: Period): { key: string; label: string; match: (date: string) => boolean }[] {
  const n = daysBetween(p.from, p.to);
  if (n <= 62) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const k = addDays(p.from, i);
      out.push({ key: k, label: `${k.slice(8)}/${k.slice(5, 7)}`, match: (x: string) => x === k });
    }
    return out;
  }
  const out = [];
  let m = p.from.slice(0, 7);
  const end = p.to.slice(0, 7);
  while (m <= end) {
    const k = m;
    out.push({ key: k, label: new Date(k + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }), match: (x: string) => x.startsWith(k) });
    const [y, mm] = m.split('-').map(Number);
    m = mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, '0')}`;
  }
  return out;
}
