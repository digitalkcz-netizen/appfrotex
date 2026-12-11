export const brl = (n: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number.isFinite(n) ? n : 0);

export const fmtDate = (iso: string) => new Date(iso.length === 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('pt-BR');

/** Data de hoje no fuso local (YYYY-MM-DD), para os campos de data. */
export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** Converte "1.234,56" ou "1234.56" em número. */
export const parseMoney = (v: string) => {
  const s = v.trim();
  if (!s) return NaN;
  const n = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  return Number(n);
};
