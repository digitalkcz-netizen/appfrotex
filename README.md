# FROTEX - Controle de Frota

App para o cooperado do transporte complementar (topics e vans) controlar a frota: arrecadação diária por carro, despesas, equipe (motoristas e cobradores), contas com lembrete de vencimento, painel por período e ranking.

- React + Vite + TypeScript + Tailwind
- Supabase (projeto "Controle do Cooperado"): Auth, Postgres com RLS, edge function `billing` (InfinitePay)
- Deploy automático na Vercel a cada push na `main`

## Variáveis de ambiente
```
VITE_SUPABASE_URL=https://jshwetpwwieagcsuozsa.supabase.co
VITE_SUPABASE_KEY=<chave publishable do Supabase>
```

## Rodar local
```
npm install
npm run dev
```
