import { createClient } from '@supabase/supabase-js';

// A chave publicável é pública por natureza; a proteção real está nas regras (RLS) do banco.
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});

/** Lê a mensagem de erro devolvida por uma função do servidor. */
export async function functionError(error: unknown, fallback: string): Promise<string> {
  try {
    const j = await (error as { context: Response }).context.json();
    if (j?.error) return j.error as string;
  } catch { /* ignore */ }
  return fallback;
}
