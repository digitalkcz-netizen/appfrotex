import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, CreditCard, Loader2, LogOut, MessageCircle, X } from 'lucide-react';
import { toast } from 'sonner';
import type { Profile } from '@/context/AuthContext';
import { accessState, daysLeft, GRACE_DAYS, PLAN_LABEL, startCheckout, type Settings } from '@/lib/billing';
import { brl, fmtDate } from '@/lib/format';
import { Logo } from './Logo';

const waLink = (num: string, msg: string) => `https://wa.me/${num.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;

/** Planos e botões de pagamento. */
export function Plans({ settings, profile }: { settings: Settings; profile: Profile }) {
  const [busy, setBusy] = useState<'mensal' | 'anual' | null>(null);
  const monthly = settings.price_monthly_cents / 100;
  const yearly = settings.price_yearly_cents / 100;
  const saving = monthly * 12 - yearly;

  const pay = async (plan: 'mensal' | 'anual') => {
    setBusy(plan);
    try { await startCheckout(plan); } catch (e) { toast.error((e as Error).message); setBusy(null); }
  };

  const options = [
    { id: 'mensal' as const, title: 'Mensal', price: brl(monthly), per: '/mês', note: '30 dias de acesso' },
    { id: 'anual' as const, title: 'Anual', price: brl(yearly), per: '/ano', note: saving > 0 ? `Economize ${brl(saving)} · ou em até 12x no cartão` : '12 meses de acesso', best: true },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {options.map((o) => (
          <div key={o.id} className={`relative rounded-xl border-2 p-5 ${o.best ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'}`}>
            {o.best && <span className="absolute -top-3 left-4 rounded-full bg-blue-600 px-3 py-0.5 text-xs font-bold text-white">Mais vantajoso</span>}
            <p className="font-semibold text-gray-800">{o.title}</p>
            <p className="mt-1 text-3xl font-bold text-gray-900">{o.price}<span className="text-base font-normal text-gray-500">{o.per}</span></p>
            <p className="mt-1 text-sm text-gray-600">{o.note}</p>
            {settings.billing_on && (
              <button onClick={() => pay(o.id)} disabled={!!busy}
                className={`mt-4 flex w-full items-center justify-center gap-2 rounded-lg py-3 font-semibold text-white disabled:opacity-60 ${o.best ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-700 hover:bg-slate-800'}`}>
                {busy === o.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />} Pagar com Pix ou cartão
              </button>
            )}
          </div>
        ))}
      </div>
      {settings.billing_on ? (
        <p className="text-center text-xs text-gray-500">Pagamento seguro pela InfinitePay. O acesso é liberado automaticamente assim que o pagamento é confirmado.</p>
      ) : settings.support_whatsapp ? (
        <a href={waLink(settings.support_whatsapp, `Olá! Quero assinar o FROTEX. Meu e-mail de cadastro: ${profile.email}`)} target="_blank" rel="noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-3 font-semibold text-white hover:bg-green-700">
          <MessageCircle className="h-5 w-5" /> Assinar pelo WhatsApp
        </a>
      ) : (
        <p className="text-center text-sm text-gray-600">Para assinar, fale com o suporte do FROTEX.</p>
      )}
    </div>
  );
}

/** Faixa no topo do app com o status da assinatura. */
export function PlanBanner({ profile, settings }: { profile: Profile; settings: Settings | null }) {
  const [open, setOpen] = useState(false);
  const state = accessState(profile);
  const left = daysLeft(profile.access_until);
  if (profile.role === 'admin' || left === null) return null;

  let tone = '', text = '';
  if (state === 'trial') {
    tone = left <= 2 ? 'border-orange-400/40 bg-orange-500/15 text-orange-100' : 'border-blue-400/30 bg-blue-500/15 text-blue-100';
    text = left > 0 ? `Teste grátis: ${left} dia${left === 1 ? '' : 's'} restante${left === 1 ? '' : 's'}.` : 'Seu teste grátis termina hoje.';
  } else if (state === 'overdue') {
    tone = 'border-red-400/40 bg-red-500/20 text-red-100';
    const grace = GRACE_DAYS + (left ?? 0);
    text = `Seu acesso venceu em ${fmtDate(profile.access_until!)}. Renove em até ${grace} dia${grace === 1 ? '' : 's'} para não ser bloqueado.`;
  } else if (state === 'active' && left <= 5) {
    tone = 'border-yellow-400/40 bg-yellow-500/15 text-yellow-100';
    text = `Sua assinatura vence em ${left} dia${left === 1 ? '' : 's'} (${fmtDate(profile.access_until!)}).`;
  } else return null;

  return (
    <>
      <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${tone}`}>
        <span className="flex items-center gap-2">{state === 'overdue' ? <AlertTriangle className="h-4 w-4" /> : <Clock className="h-4 w-4" />}{text}</span>
        {settings && <button onClick={() => setOpen(true)} className="rounded-lg bg-white px-4 py-1.5 font-semibold text-slate-900 hover:bg-gray-100">Assinar agora</button>}
      </div>
      {open && settings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setOpen(false)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">Assinar o FROTEX</h2>
              <button onClick={() => setOpen(false)} aria-label="Fechar" className="text-gray-500 hover:text-gray-800"><X className="h-5 w-5" /></button>
            </div>
            <Plans settings={settings} profile={profile} />
          </div>
        </div>
      )}
    </>
  );
}

/** Tela inteira quando o acesso está bloqueado ou desativado. */
export function BlockedScreen({ profile, settings, onLogout }: { profile: Profile; settings: Settings | null; onLogout: () => void }) {
  const state = accessState(profile);
  const inactive = state === 'inactive';
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-4">
      <div className="mx-auto max-w-2xl py-8">
        <div className="mb-6 flex items-center justify-between"><Logo /><button onClick={onLogout} className="flex items-center gap-2 text-sm text-blue-200 hover:text-white"><LogOut className="h-4 w-4" />Sair</button></div>
        <div className="rounded-2xl bg-white p-6 shadow-2xl">
          {inactive ? (
            <>
              <h2 className="text-2xl font-bold text-gray-900">Conta desativada</h2>
              <p className="mt-2 text-gray-600">Sua conta foi desativada pelo suporte. Seus dados continuam guardados. Fale com a gente para reativar.</p>
              {settings?.support_whatsapp && (
                <a href={waLink(settings.support_whatsapp, `Olá! Minha conta do FROTEX (${profile.email}) está desativada.`)} target="_blank" rel="noreferrer"
                  className="mt-5 flex items-center justify-center gap-2 rounded-lg bg-green-600 py-3 font-semibold text-white hover:bg-green-700"><MessageCircle className="h-5 w-5" />Falar com o suporte</a>
              )}
            </>
          ) : (
            <>
              <h2 className="text-2xl font-bold text-gray-900">{profile.plan === 'trial' ? 'Seu teste grátis terminou' : 'Sua assinatura venceu'}</h2>
              <p className="mt-2 text-gray-600">
                Olá, {profile.name.split(' ')[0]}! Seus veículos e lançamentos continuam guardados. Escolha um plano para voltar a usar o FROTEX.
              </p>
              <ul className="my-5 space-y-2 text-sm text-gray-700">
                {['Veículos, despesas e receitas sem limite', 'Lucro por veículo e por mês', 'Relatórios em Excel', 'Acesso no celular e no computador'].map((t) => (
                  <li key={t} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-green-600" />{t}</li>
                ))}
              </ul>
              {settings ? <Plans settings={settings} profile={profile} /> : <p className="text-gray-500">Carregando planos…</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function PlanBadge({ profile }: { profile: Profile }) {
  const s = accessState(profile);
  const map = {
    trial: 'bg-blue-100 text-blue-800', active: 'bg-green-100 text-green-800', overdue: 'bg-orange-100 text-orange-800',
    blocked: 'bg-red-100 text-red-800', inactive: 'bg-gray-200 text-gray-700',
  } as const;
  const label = { trial: 'Teste grátis', active: PLAN_LABEL[profile.plan], overdue: 'Vencido (tolerância)', blocked: 'Bloqueado', inactive: 'Desativado' }[s];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${map[s]}`}>{label}</span>;
}
