import { CheckCircle, Clock, Fuel, Lightbulb, Shield, TrendingUp, Wrench } from 'lucide-react';

const tips = [
  { category: 'Economia de combustível', icon: Fuel, items: [
    'Mantenha os pneus calibrados corretamente para economizar até 3% de combustível',
    'Evite acelerações e frenagens bruscas, que aumentam bastante o consumo',
    'Use o ar-condicionado de forma consciente, ele pode aumentar o consumo em até 20%',
    'Mantenha uma velocidade constante e use o controle de cruzeiro quando possível',
    'Retire peso desnecessário do veículo',
  ] },
  { category: 'Manutenção preventiva', icon: Wrench, items: [
    'Troque o óleo a cada 5.000–10.000 km ou conforme o manual do fabricante',
    'Verifique o sistema de freios regularmente para evitar desgaste excessivo',
    'Faça alinhamento e balanceamento a cada 10.000 km para preservar os pneus',
    'Troque o filtro de ar regularmente para manter a eficiência do motor',
    'Confira todo mês os níveis de água, óleo e fluidos',
  ] },
  { category: 'Gestão financeira', icon: TrendingUp, items: [
    'Registre TODAS as despesas, mesmo as pequenas, para ter controle total',
    'Monte uma reserva de emergência equivalente a 3 meses de despesas',
    'Compare preços de fornecedores regularmente',
    'Negocie prazos de pagamento para melhorar o fluxo de caixa',
    'Analise a rentabilidade de cada veículo todo mês',
  ] },
  { category: 'Segurança e documentação', icon: Shield, items: [
    'Mantenha os documentos do veículo sempre atualizados e organizados',
    'Renove o seguro antes do vencimento para não ficar sem cobertura',
    'Faça uma inspeção de segurança antes de cada viagem longa',
    'Mantenha um kit de emergência completo em cada veículo',
    'Treine os motoristas sobre segurança e manutenção básica',
  ] },
  { category: 'Produtividade', icon: Clock, items: [
    'Planeje as rotas com antecedência para economizar tempo e combustível',
    'Use aplicativos de trânsito em tempo real',
    'Agende as manutenções para não parar a operação',
    'Mantenha uma agenda de revisões e documentos em dia',
    'Acompanhe o desempenho de cada motorista e veículo toda semana',
  ] },
  { category: 'Indicadores importantes', icon: CheckCircle, items: [
    'Custo por km: divida as despesas totais pela quilometragem rodada',
    'Receita por viagem: acompanhe o valor médio de cada veículo',
    'Taxa de ocupação: veja quanto da capacidade está sendo usada',
    'Margem de lucro: o ideal é ficar acima de 15–20%',
    'Tempo de retorno: calcule quando cada veículo se paga',
  ] },
];

export function TipsView() {
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
        <p className="text-sm text-slate-700"><strong>Lembre-se:</strong> uma frota bem gerida depende de registros em dia, manutenção preventiva e decisões baseadas nos números. Use o FROTEX todos os dias.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {tips.map(({ category, icon: Icon, items }) => (
          <div key={category} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-3">
              <div className="flex items-center gap-2"><Icon className="h-4 w-4 text-slate-500" /><h3 className="font-semibold text-slate-800">{category}</h3></div>
            </div>
            <ul className="space-y-3 p-5">
              {items.map((it) => (
                <li key={it} className="flex items-start gap-3"><CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" /><span className="text-sm leading-relaxed text-slate-700">{it}</span></li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-2 flex items-center gap-2 font-semibold text-slate-900"><TrendingUp className="h-4 w-4 text-slate-500" />Dica de ouro</h3>
        <p className="text-sm text-slate-700"><strong>Revise seus números toda semana.</strong> Reserve 30 minutos para olhar receitas, despesas e tendências. Quanto antes você enxergar um problema, mais fácil é resolver.</p>
      </div>
    </div>
  );
}
