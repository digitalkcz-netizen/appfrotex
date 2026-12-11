import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth, type Profile } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Field } from './common';

export function ProfileDialog({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const { refreshProfile } = useAuth();
  const [f, setF] = useState({ name: profile.name, phone: profile.phone ?? '', cooperative: profile.cooperative ?? '', city: profile.city ?? '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc('update_my_profile', { p_name: f.name, p_phone: f.phone, p_cooperative: f.cooperative, p_city: f.city });
    setBusy(false);
    if (error) return toast.error('Não foi possível salvar seus dados.');
    toast.success('Dados atualizados.');
    await refreshProfile();
    onClose();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
        <h3 className="text-lg font-bold text-slate-900">Meus dados</h3>
        <Field label="Nome"><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
        <Field label="WhatsApp"><input className="field" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Cooperativa"><input className="field" value={f.cooperative} onChange={(e) => setF({ ...f, cooperative: e.target.value })} /></Field>
        <Field label="Cidade"><input className="field" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
        <p className="text-xs text-slate-500">E-mail: {profile.email}</p>
        <div className="flex gap-3">
          <button disabled={busy} className="flex-1 rounded-lg bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">Salvar</button>
          <button type="button" onClick={onClose} className="rounded-lg bg-slate-200 px-4 py-2.5 font-medium text-slate-800">Cancelar</button>
        </div>
      </form>
    </div>
  );
}
