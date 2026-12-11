import { AlertCircle, CheckCircle, Clock, Fuel, Lightbulb, Shield, TrendingUp, Wrench } from 'lucide-react';

const tips = [
  { category: 'Economia de combustível', icon: Fuel, color: 'from-blue-500 to-blue-600', items: [
    'Mantenha os pneus calibrados corretamente para economizar até 3% de combustível',
    'Evite acelerações e frenagens bruscas, que aumentam bastante o consumo',
    'Use o ar-condicionado de forma consciente, ele pode aumentar o consumo em até 20%',
    'Mantenha uma velocidade constante e use o controle de cruzeiro quando possível',
    'Retire peso desnecessário do veículo',
  ] },
  { category: 'Manutenção preventiva', icon: Wrench, color: 'from-orange-500 to-orange-600', items: [
    'Troque o óleo a cada 5.000–10.000 km ou conforme o manual do fabricante',
    'Verifique o sistema de freios regularmente para evitar desgaste excessivo',
    'Faça alinhamento e balanceamento a cada 10.000 km para preservar os pneus',
    'Troque o filtro de ar regularmente para manter a eficiência do motor',
    'Confira todo mês os níveis de água, óleo e fluidos',
  ] },
  { category: 'Gestão financeira', icon: TrendingUp, color: 'from-green-500 to-green-600', items: [
    'Registre TODAS as despesas, mesmo as pequenas, para ter controle total',
    'Monte uma reserva de emergência equivalente a 3 meses de despesas',
    'Compare preços de fornecedores regularmente',
    'Negocie prazos de pagamento para melhorar o fluxo de caixa',
    'Analise a rentabilidade de cada veículo todo mês',
  ] },
  { category: 'Segurança e documentação', icon: Shield, color: 'from-red-500 to-red-600', items: [
    'Mantenha os documentos do veículo sempre atualizados e organizados',
    'Renove o seguro antes do vencimento para não ficar sem cobertura',
    'Faça uma inspeção de segurança antes de cada viagem longa',
    'Mantenha um kit de emergência completo em cada veículo',
    'Treine os motoristas sobre segurança e manutenção básica',
  ] },
  { category: 'Produtividade', icon: Clock, color: 'from-purple-500 to-purple-600', items: [
    'Planeje as rotas com antecedência para economizar tempo e combustível',
    'Use aplicativos de trânsito em tempo real',
    'Agende as manutenções para não parar a operação',
    'Mantenha uma agenda de revisões e documentos em dia',
    'Acompanhe o desempenho de cada motorista e veículo toda semana',
  ] },
  { category: 'Indicadores importantes', icon: CheckCircle, color: 'from-indigo-500 to-indigo-600', items: [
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
      <div className="rounded-xl bg-gradient-to-r from-yellow-400 to-yellow-600 p-6 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <Lightbulb className="h-8 w-8" />
          <div><h2 className="text-2xl font-bold">Dicas para gestão de frota</h2><p className="text-yellow-100">Boas práticas para cortar custos e lucrar mais</p></div>
        </div>
      </div>

      <div className="flex items-start rounded-r-xl border-l-4 border-blue-500 bg-blue-50 p-4">
        <AlertCircle className="mr-3 mt-0.5 h-5 w-5 shrink-0 text-blue-500" />
        <p className="text-sm text-blue-800"><strong>Lembre-se:</strong> uma frota bem gerida depende de registros em dia, manutenção preventiva e decisões baseadas nos números. Use o FROTEX todos os dias.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {tips.map(({ category, icon: Icon, color, items }) => (
          <div key={category} className="overflow-hidden rounded-xl bg-white shadow-lg">
            <div className={`bg-gradient-to-r ${color} p-4 text-white`}>
              <div className="flex items-center gap-3"><Icon className="h-6 w-6" /><h3 className="text-lg font-semibold">{category}</h3></div>
            </div>
            <ul className="space-y-3 p-6">
              {items.map((it) => (
                <li key={it} className="flex items-start gap-3"><CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-green-500" /><span className="text-sm leading-relaxed text-gray-700">{it}</span></li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 p-6 text-white shadow-lg">
        <h3 className="mb-3 flex items-center gap-2 text-xl font-bold"><TrendingUp className="h-6 w-6" />Dica de ouro</h3>
        <p className="text-emerald-50"><strong>Revise seus números toda semana.</strong> Reserve 30 minutos para olhar receitas, despesas e tendências. Quanto antes você enxergar um problema, mais fácil é resolver.</p>
      </div>
    </div>
  );
}
