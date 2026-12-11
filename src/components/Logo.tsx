import { Truck } from 'lucide-react';

export function Logo({ size = 'md', sub = true, light }: { size?: 'md' | 'lg'; sub?: boolean; light?: boolean }) {
  const big = size === 'lg';
  return (
    <div className="flex items-center gap-3">
      <div className={`rounded-lg bg-blue-600 ${big ? 'p-3.5' : 'p-2'}`}>
        <Truck className={`${big ? 'h-9 w-9' : 'h-5 w-5'} text-white`} />
      </div>
      <div>
        <h1 className={`font-black tracking-tight ${light ? 'text-slate-900' : 'text-white'} ${big ? 'text-4xl' : 'text-xl'}`}>FROTEX</h1>
        {sub && <p className={`text-xs ${light ? 'text-slate-500' : 'text-slate-400'}`}>Controle de Frota</p>}
      </div>
    </div>
  );
}
