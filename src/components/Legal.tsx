import { ArrowLeft } from 'lucide-react';
import { Logo } from './Logo';

/** Preencha com os dados da empresa antes de vender. */
export const LEGAL = {
  empresa: '[RAZÃO SOCIAL]',
  cnpj: '[CNPJ]',
  email: '[E-MAIL DE CONTATO]',
  cidade: 'Fortaleza/CE',
  atualizado: '11/12/2026',
};

export function LegalPage({ kind }: { kind: 'termos' | 'privacidade' }) {
  const termos = kind === 'termos';
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-4">
      <div className="mx-auto max-w-3xl py-8">
        <div className="mb-6 flex items-center justify-between">
          <Logo />
          <a href="/" className="flex items-center gap-2 text-sm text-blue-200 hover:text-white"><ArrowLeft className="h-4 w-4" />Voltar</a>
        </div>
        <article className="space-y-4 rounded-2xl bg-white p-6 text-sm leading-relaxed text-gray-700 shadow-2xl md:p-8">
          <h2 className="text-2xl font-bold text-gray-900">{termos ? 'Termos de Uso' : 'Política de Privacidade'}</h2>
          <p className="text-xs text-gray-500">Última atualização: {LEGAL.atualizado}. Responsável: {LEGAL.empresa}, CNPJ {LEGAL.cnpj}.</p>
          {termos ? (
            <>
              <H>1. O serviço</H><p>O FROTEX é um aplicativo on-line para o cooperado registrar veículos, despesas e receitas e acompanhar o resultado da sua operação de transporte.</p>
              <H>2. Conta</H><p>Você é responsável pelos dados que cadastra e por manter sua senha em sigilo. Cada conta é pessoal.</p>
              <H>3. Teste grátis e assinatura</H><p>Novas contas têm um período de teste grátis. Depois dele, o uso depende de assinatura mensal ou anual paga antecipadamente. Se a assinatura vencer, há uma tolerância de 5 dias; depois o acesso fica bloqueado até a renovação. Seus dados não são apagados por causa do vencimento.</p>
              <H>4. Cancelamento</H><p>Você pode deixar de renovar a qualquer momento. Pagamentos de períodos já iniciados não são reembolsados, salvo o direito de arrependimento de 7 dias previsto no Código de Defesa do Consumidor para a primeira contratação.</p>
              <H>5. Limitações</H><p>Os números exibidos são calculados a partir do que você lança. O FROTEX não substitui contabilidade nem orientação fiscal.</p>
              <H>6. Contato</H><p>{LEGAL.email} · {LEGAL.cidade}</p>
            </>
          ) : (
            <>
              <H>1. Dados que coletamos</H><p>Nome, e-mail, telefone (opcional) e os dados que você lança: veículos, despesas, receitas e rotas.</p>
              <H>2. Para que usamos</H><p>Para fazer o app funcionar, liberar seu acesso, processar pagamentos e dar suporte. Não vendemos nem compartilhamos seus dados para publicidade.</p>
              <H>3. Onde ficam</H><p>Em servidores do Supabase, com acesso restrito: cada cooperado só vê os próprios dados. Pagamentos são processados pela InfinitePay; não guardamos dados de cartão.</p>
              <H>4. Seus direitos (LGPD)</H><p>Você pode pedir acesso, correção, exportação ou exclusão dos seus dados pelo e-mail {LEGAL.email}. A exportação também pode ser feita no próprio app, em Excel.</p>
              <H>5. Retenção</H><p>Mantemos os dados enquanto a conta existir. Ao pedir a exclusão, apagamos a conta e todos os lançamentos.</p>
            </>
          )}
        </article>
      </div>
    </div>
  );
}
const H = ({ children }: { children: React.ReactNode }) => <h3 className="pt-2 font-semibold text-gray-900">{children}</h3>;
