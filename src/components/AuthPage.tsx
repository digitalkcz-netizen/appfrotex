import { useState } from 'react';
import { CheckCircle2, Lock, LogIn, Mail, Phone, Shield, TrendingUp, User, UserPlus, Users, Building2, MapPin, PlayCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Logo } from './Logo';

type Mode = 'login' | 'signup' | 'forgot';

export function AuthPage({ trialDays }: { trialDays: number }) {
  const { signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', cooperative: '', city: '' });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const switchTo = (m: Mode) => { setMode(m); setError(''); setInfo(''); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setInfo('');
    if (mode === 'signup') {
      if (form.name.trim().length < 3) return setError('Digite seu nome completo.');
      if (form.password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.');
    }
    setLoading(true);
    try {
      if (mode === 'login') await signIn(form.email, form.password);
      else if (mode === 'forgot') {
        await resetPassword(form.email);
        setInfo('Se esse e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.');
      } else {
        const { needsConfirm } = await signUp(form);
        if (needsConfirm) {
          setInfo(`Conta criada! Enviamos um link de confirmação para ${form.email}. Abra o e-mail, confirme e depois entre aqui.`);
          setMode('login');
        }
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: TrendingUp, tone: 'bg-green-500/20 text-green-400', title: 'Arrecadação de cada carro', text: 'Quanto cada topic e van rende por dia, semana e mês, e quanto sobra de lucro' },
    { icon: Users, tone: 'bg-blue-500/20 text-blue-400', title: 'Equipe, contas e lembretes', text: 'Motoristas, cobradores, taxa da cooperativa, IPVA, seguro e parcelas sem esquecer nada' },
    { icon: Shield, tone: 'bg-purple-500/20 text-purple-400', title: 'Dados na nuvem', text: 'Acesse do celular ou do computador, sem perder nada' },
  ];

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-4">
      <div className="grid w-full max-w-5xl grid-cols-1 items-center gap-8 lg:grid-cols-2">
        <div className="hidden space-y-6 text-white lg:block">
          <div className="mb-8"><Logo size="lg" /></div>
          {features.map(({ icon: Icon, tone, title, text }) => (
            <div key={title} className="flex items-start gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
              <div className={`rounded-lg p-3 ${tone}`}><Icon className="h-6 w-6" /></div>
              <div><h3 className="mb-1 text-lg font-semibold">{title}</h3><p className="text-sm text-blue-200">{text}</p></div>
            </div>
          ))}
          <div className="rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-200">
            <CheckCircle2 className="mr-1 inline h-4 w-4" /> <strong>{trialDays} dias grátis</strong> para testar, sem cartão. Exporte tudo para o Excel quando quiser.
          </div>
          <a href="/demo" className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 p-4 font-semibold text-white hover:bg-white/20">
            <PlayCircle className="h-5 w-5" /> Ver demonstração com dados de exemplo
          </a>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
          <div className="mb-6 flex justify-center lg:hidden">
            <div className="rounded-2xl bg-slate-900 px-5 py-3"><Logo /></div>
          </div>

          {mode !== 'forgot' ? (
            <div className="mb-6 flex gap-2 rounded-lg bg-gray-100 p-1">
              {(['login', 'signup'] as const).map((m) => (
                <button key={m} type="button" onClick={() => switchTo(m)}
                  className={`flex-1 rounded-lg px-4 py-3 font-medium transition-all ${mode === m ? 'bg-white text-blue-600 shadow' : 'text-gray-600 hover:text-gray-800'}`}>
                  {m === 'login' ? <><LogIn className="mr-2 inline h-4 w-4" />Entrar</> : <><UserPlus className="mr-2 inline h-4 w-4" />Criar conta</>}
                </button>
              ))}
            </div>
          ) : (
            <h2 className="mb-2 text-xl font-bold text-gray-800">Recuperar senha</h2>
          )}

          {mode === 'signup' && (
            <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">Comece com <strong>{trialDays} dias grátis</strong>. Sem cartão de crédito.</p>
          )}

          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <Input icon={User} label="Nome completo" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Seu nome" autoComplete="name" />
                <Input icon={Phone} label="WhatsApp (opcional)" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} placeholder="(88) 9 9999-9999" type="tel" required={false} autoComplete="tel" />
                <Input icon={Building2} label="Sua cooperativa" value={form.cooperative} onChange={(v) => setForm({ ...form, cooperative: v })} placeholder="Ex.: Coopervans Centro-Sul" required={false} />
                <Input icon={MapPin} label="Cidade" value={form.city} onChange={(v) => setForm({ ...form, city: v })} placeholder="Ex.: Iguatu" required={false} />
              </>
            )}
            <Input icon={Mail} label="E-mail" value={form.email} onChange={(v) => setForm({ ...form, email: v })} placeholder="seu@email.com" type="email" autoComplete="email" />
            {mode !== 'forgot' && (
              <Input icon={Lock} label="Senha" value={form.password} onChange={(v) => setForm({ ...form, password: v })}
                placeholder={mode === 'login' ? 'Sua senha' : 'Mínimo 6 caracteres'} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            )}

            {error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">{error}</p>}
            {info && <p className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{info}</p>}

            <button type="submit" disabled={loading} className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 py-3 font-semibold text-white shadow-lg hover:from-blue-700 hover:to-blue-800 disabled:opacity-50">
              {loading ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'signup' ? `Começar teste grátis` : 'Enviar link'}
            </button>
          </form>

          <div className="mt-5 text-center text-sm text-gray-500">
            {mode === 'login' && <button onClick={() => switchTo('forgot')} className="font-medium text-blue-600 hover:text-blue-700">Esqueci minha senha</button>}
            {mode !== 'forgot' && (
              <a href="/demo" className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-blue-200 py-2.5 font-medium text-blue-700 hover:bg-blue-50 lg:hidden">
                <PlayCircle className="h-4 w-4" /> Ver demonstração
              </a>
            )}
            {mode === 'forgot' && <button onClick={() => switchTo('login')} className="font-medium text-blue-600 hover:text-blue-700">Voltar para o login</button>}
            {mode === 'signup' && (
              <p className="text-xs">Ao criar a conta, você concorda com os <a href="/termos" className="text-blue-600 underline">Termos de Uso</a> e a <a href="/privacidade" className="text-blue-600 underline">Política de Privacidade</a>.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Input({ icon: Icon, label, value, onChange, placeholder, type = 'text', required = true, autoComplete }: {
  icon: typeof User; label: string; value: string; onChange: (v: string) => void; placeholder: string; type?: string; required?: boolean; autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-gray-700"><Icon className="mr-1 inline h-4 w-4" />{label}</span>
      <input className="field py-3" type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} required={required} autoComplete={autoComplete} />
    </label>
  );
}
