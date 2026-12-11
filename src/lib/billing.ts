import { supabase, functionError } from './supabase';

export const GRACE_DAYS = 5;
const DAY = 864e5;

export type Plan = 'trial' | 'mensal' | 'anual' | 'manual';
export type AccessState = 'trial' | 'active' | 'overdue' | 'blocked' | 'inactive';

export interface Settings {
  price_monthly_cents: number;
  price_yearly_cents: number;
  trial_days: number;
  billing_on: boolean;
  support_whatsapp: string | null;
}

export const PLAN_LABEL: Record<Plan, string> = {
  trial: 'Teste grátis',
  mensal: 'Mensal',
  anual: 'Anual',
  manual: 'Liberado pelo admin',
};

/** Mesma regra do banco: vale até a data, mais 5 dias de tolerância; depois bloqueia. */
export function accessState(p: { role: string; status: string; plan: Plan; access_until: string | null }): AccessState {
  if (p.role === 'admin') return 'active';
  if (p.status !== 'active') return 'inactive';
  if (!p.access_until) return 'blocked';
  const t = new Date(p.access_until).getTime();
  if (Date.now() > t + GRACE_DAYS * DAY) return 'blocked';
  if (Date.now() > t) return 'overdue';
  return p.plan === 'trial' ? 'trial' : 'active';
}

export function daysLeft(iso: string | null): number | null {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - Date.now()) / DAY);
}

export async function loadSettings(): Promise<Settings | null> {
  const { data } = await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle();
  return (data as Settings) ?? null;
}

/** Cria o link de pagamento na InfinitePay (no servidor) e leva o cooperado até ele. */
export async function startCheckout(plan: 'mensal' | 'anual'): Promise<void> {
  const { data, error } = await supabase.functions.invoke('billing', { body: { plan } });
  if (error) throw new Error(await functionError(error, 'Não foi possível abrir o pagamento.'));
  if (!data?.url) throw new Error('Não foi possível abrir o pagamento.');
  window.location.href = data.url as string;
}
