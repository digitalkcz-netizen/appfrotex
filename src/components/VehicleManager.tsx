import { Gauge } from 'lucide-react';
import { useFleet, type Vehicle } from '@/context/FleetContext';
import { OWNERSHIP_LABEL, SERVICE_LABEL, STATUS_LABEL } from '@/lib/fleet';
import { AddButton, Badge, Field, FormShell, RowActions, TableShell, useCrud } from './common';

const blank = () => ({
  plate: '', model: '', year: String(new Date().getFullYear()), capacity: '', km: '',
  status: 'active' as Vehicle['status'], ownership: 'proprio' as Vehicle['ownership'], owner_name: '',
  service: 'vai_e_vem' as Vehicle['service'], route: '',
});
const statusTone = { active: 'green', maintenance: 'yellow', inactive: 'gray' } as const;

export function VehicleManager() {
  const { vehicles, expenses, incomes, save, remove } = useFleet();
  const c = useCrud(blank);
  const f = c.form;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    c.run(() => save('vehicles', {
      plate: f.plate.trim().toUpperCase().replace(/\s/g, ''), model: f.model.trim(), year: Number(f.year),
      capacity: Number(f.capacity || 0), km: f.km ? Number(f.km) : null, status: f.status,
      ownership: f.ownership, owner_name: f.ownership === 'agregado' ? f.owner_name.trim() || null : null,
      service: f.service, route: f.route.trim(),
    }, c.editingId));
  };

  const edit = (v: Vehicle) => c.start({
    plate: v.plate, model: v.model, year: String(v.year), capacity: String(v.capacity), km: v.km != null ? String(v.km) : '',
    status: v.status, ownership: v.ownership, owner_name: v.owner_name ?? '', service: v.service, route: v.route,
  }, v.id);

  const del = (v: Vehicle) => {
    const n = expenses.filter((x) => x.vehicle_id === v.id).length + incomes.filter((x) => x.vehicle_id === v.id).length;
    const extra = n ? `\n\nIsso também apaga ${n} lançamento(s) de arrecadação e despesas desse veículo.` : '';
    if (confirm(`Excluir o veículo ${v.plate}?${extra}`)) remove('vehicles', v.id);
  };

  const count = (s: Vehicle['status']) => vehicles.filter((v) => v.status === s).length;

  return (
    <div className="space-y-6">
      {!c.open && (
        <AddButton onClick={() => c.start()} label="Adicionar veículo">
          {vehicles.length > 0 && (
            <p className="text-sm text-blue-100">{vehicles.length} veículo(s) · {count('active')} rodando · {count('maintenance')} em manutenção · {count('inactive')} parado(s)</p>
          )}
        </AddButton>
      )}

      {c.open && (
        <FormShell title={c.editingId ? 'Editar veículo' : 'Novo veículo'} onSubmit={submit} onCancel={c.reset} saving={c.saving} color="bg-blue-600 hover:bg-blue-700">
          <Field label="Placa"><input className="field uppercase" value={f.plate} maxLength={8} placeholder="ABC1D23" onChange={(e) => c.set({ plate: e.target.value })} required /></Field>
          <Field label="Modelo"><input className="field" value={f.model} placeholder="Ex.: Sprinter 416, Topic" onChange={(e) => c.set({ model: e.target.value })} required /></Field>
          <Field label="Ano"><input className="field" type="number" min={1950} max={2100} value={f.year} onChange={(e) => c.set({ year: e.target.value })} required /></Field>
          <Field label="Lugares"><input className="field" type="number" min={0} value={f.capacity} onChange={(e) => c.set({ capacity: e.target.value })} required /></Field>
          <Field label="Serviço">
            <select className="field" value={f.service} onChange={(e) => c.set({ service: e.target.value as Vehicle['service'] })}>
              {Object.entries(SERVICE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Linha / trajeto"><input className="field" value={f.route} placeholder="Ex.: Iguatu × Quixelô" onChange={(e) => c.set({ route: e.target.value })} /></Field>
          <Field label="O veículo é">
            <select className="field" value={f.ownership} onChange={(e) => c.set({ ownership: e.target.value as Vehicle['ownership'] })}>
              <option value="proprio">Próprio</option>
              <option value="agregado">Agregado (de outro dono)</option>
            </select>
          </Field>
          {f.ownership === 'agregado'
            ? <Field label="Dono do veículo"><input className="field" value={f.owner_name} placeholder="Nome do proprietário" onChange={(e) => c.set({ owner_name: e.target.value })} /></Field>
            : <Field label="Km atual (opcional)"><input className="field" type="number" min={0} value={f.km} onChange={(e) => c.set({ km: e.target.value })} /></Field>}
          <Field label="Situação">
            <select className="field" value={f.status} onChange={(e) => c.set({ status: e.target.value as Vehicle['status'] })}>
              {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          {f.ownership === 'agregado' && <Field label="Km atual (opcional)"><input className="field" type="number" min={0} value={f.km} onChange={(e) => c.set({ km: e.target.value })} /></Field>}
        </FormShell>
      )}

      <TableShell head={['Placa', 'Modelo', 'Serviço / linha', 'Tipo', 'Km', 'Situação', '']} isEmpty={vehicles.length === 0} empty="Nenhum veículo cadastrado. Comece adicionando seus topics e vans.">
        {vehicles.map((v) => (
          <tr key={v.id} className="hover:bg-gray-50">
            <td className="whitespace-nowrap px-4 py-3 font-semibold text-gray-900">{v.plate}</td>
            <td className="whitespace-nowrap px-4 py-3 text-gray-600">{v.model} · {v.year} · {v.capacity} lug.</td>
            <td className="px-4 py-3 text-gray-600"><Badge tone={v.service === 'vai_e_vem' ? 'blue' : 'purple'}>{SERVICE_LABEL[v.service]}</Badge> {v.route}</td>
            <td className="whitespace-nowrap px-4 py-3 text-gray-600">{OWNERSHIP_LABEL[v.ownership]}{v.owner_name ? ` · ${v.owner_name}` : ''}</td>
            <td className="whitespace-nowrap px-4 py-3 text-gray-600">{v.km != null ? <span className="flex items-center gap-1"><Gauge className="h-3.5 w-3.5" />{v.km.toLocaleString('pt-BR')}</span> : '—'}</td>
            <td className="px-4 py-3"><Badge tone={statusTone[v.status]}>{STATUS_LABEL[v.status]}</Badge></td>
            <td className="px-4 py-3"><RowActions name={v.plate} onEdit={() => edit(v)} onDelete={() => del(v)} /></td>
          </tr>
        ))}
      </TableShell>
    </div>
  );
}
