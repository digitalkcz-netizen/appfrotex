import { Truck } from 'lucide-react';

export function Logo({ size = 'md', sub = true }: { size?: 'md' | 'lg'; sub?: boolean }) {
  const big = size === 'lg';
  return (
    <div className="flex items-center gap-3">
      <div className={`rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 ${big ? 'p-4' : 'p-3'}`}>
        <Truck className={`${big ? 'h-10 w-10' : 'h-6 w-6'} text-white`} />
      </div>
      <div>
        <h1 className={`font-black tracking-tight text-white ${big ? 'text-4xl' : 'text-2xl md:text-3xl'}`}>FROTEX</h1>
        {sub && <p className="text-sm text-blue-200">Controle de Frota</p>}
      </div>
    </div>
  );
}
