import { Phone } from 'lucide-react';
import { useFleet, type Person } from '@/context/FleetContext';
import { PAY_LABEL, ROLE_LABEL } from '@/lib/fleet';
import { brl, parseMoney } from '@/lib/format';
import { AddButton, Badge, Field, FormShell, RowActions, TableShell, VehicleSelect, useCrud } from './common';

const blank = () => ({ name: '', role: 'motorista' as Person['role'], phone: '', pay_type: 'diaria' as Person['pay_type'], pay_value: '', vehicle_id: '', active: true });

export const payText = (p: Person) =>
  p.pay_type === 'percentual' ? `${p.pay_value.toLocaleString('pt-BR')}% da arrecadação` : p.pay_type === 'outro' ? 'Outro' : `${brl(p.pay_value)} ${p.pay_type === 'diaria' ? '/dia' : '/mês'}`;

export function TeamManager() {
  const { team, plate, save, remove } = useFleet();
  const c = useCrud(blank);
  const f = c.form;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = f.pay_value ? parseMoney(f.pay_value) : 0;
    if (!Number.isFinite(v) || v < 0) return alert('Informe um valor válido.');
    c.run(() => save('team', {
      name: f.name.trim(), role: f.role, phone: f.phone.trim() || null, pay_type: f.pay_type, pay_value: v,
      vehicle_id: f.vehicle_id || null, active: f.active,
    }, c.editingId));
  };

  const edit = (p: Person) => c.start({
    name: p.name, role: p.role, phone: p.phone ?? '', pay_type: p.pay_type, pay_value: p.pay_value ? String(p.pay_value).replace('.', ',') : '',
    vehicle_id: p.vehicle_id ?? '', active: p.active,
  }, p.id);

  const sorted = [...team].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      {!c.open && (
        <AddButton onClick={() => c.start()} label="Adicionar pessoa">
          <p className="text-sm text-blue-100">Motoristas e cobradores aparecem na arrecadação e no ranking.</p>
        </AddButton>
      )}

      {c.open && (
        <FormShell title={c.editingId ? 'Editar pessoa' : 'Nova pessoa na equipe'} onSubmit={submit} onCancel={c.reset} saving={c.saving} color="bg-blue-600 hover:bg-blue-700">
          <Field label="Nome"><input className="field" value={f.name} onChange={(e) => c.set({ name: e.target.value })} required /></Field>
          <Field label="Função">
            <select className="field" value={f.role} onChange={(e) => c.set({ role: e.target.value as Person['role'] })}>
              {Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="WhatsApp (opcional)"><input className="field" type="tel" value={f.phone} placeholder="(88) 9 9999-9999" onChange={(e) => c.set({ phone: e.target.value })} /></Field>
          <Field label="Veículo de costume (opcional)"><VehicleSelect value={f.vehicle_id} onChange={(v) => c.set({ vehicle_id: v })} allowGeneral /></Field>
          <Field label="Forma de pagamento">
            <select className="field" value={f.pay_type} onChange={(e) => c.set({ pay_type: e.target.value as Person['pay_type'] })}>
              {Object.entries(PAY_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          {f.pay_type !== 'outro' && (
            <Field label={f.pay_type === 'percentual' ? 'Percentual (%)' : 'Valor (R$)'}>
              <input className="field" inputMode="decimal" value={f.pay_value} placeholder={f.pay_type === 'percentual' ? '10' : '0,00'} onChange={(e) => c.set({ pay_value: e.target.value })} />
            </Field>
          )}
          <label className="flex items-center gap-2 text-sm text-gray-700 md:col-span-2">
            <input type="checkbox" checked={f.active} onChange={(e) => c.set({ active: e.target.checked })} className="h-4 w-4" /> Trabalhando atualmente
          </label>
        </FormShell>
      )}

      <TableShell head={['Nome', 'Função', 'Pagamento', 'Veículo', 'Situação', '']} isEmpty={team.length === 0} empty="Ninguém cadastrado. Adicione seus motoristas e cobradores.">
        {sorted.map((p) => (
          <tr key={p.id} className={`hover:bg-gray-50 ${p.active ? '' : 'opacity-60'}`}>
            <td className="px-4 py-3">
              <p className="font-medium text-gray-900">{p.name}</p>
              {p.phone && <a href={`https://wa.me/55${p.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-green-700 hover:underline"><Phone className="h-3 w-3" />{p.phone}</a>}
            </td>
            <td className="px-4 py-3 text-gray-600">{ROLE_LABEL[p.role]}</td>
            <td className="whitespace-nowrap px-4 py-3 text-gray-600">{payText(p)}</td>
            <td className="px-4 py-3 text-gray-600">{p.vehicle_id ? plate(p.vehicle_id) : '—'}</td>
            <td className="px-4 py-3"><Badge tone={p.active ? 'green' : 'gray'}>{p.active ? 'Ativo' : 'Afastado'}</Badge></td>
            <td className="px-4 py-3"><RowActions name={p.name} onEdit={() => edit(p)} onDelete={() => confirm(`Excluir ${p.name}? Os lançamentos ficam, só sem o nome.`) && remove('team', p.id)} /></td>
          </tr>
        ))}
      </TableShell>
    </div>
  );
}
