import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables');
}

// ─── Mutex em memória para substituir navigator.locks ───────────
// navigator.locks trava 5s+ ao trocar de aba em alguns navegadores.
// Este mutex simples evita o deadlock sem causar loops de refresh.
const locks = new Map<string, Promise<void>>();

async function inMemoryLock(name: string, acquireTimeout: number, fn: () => Promise<any>) {
    const start = Date.now();

    // Espera qualquer lock anterior com o mesmo nome liberar (ou timeout)
    while (locks.has(name)) {
        if (Date.now() - start > acquireTimeout) {
            // Timeout: remove o lock órfão e continua
            locks.delete(name);
            break;
        }
        await new Promise(r => setTimeout(r, 50));
    }

    // Cria o lock, executa fn, e depois libera
    let resolve: () => void;
    const lockPromise = new Promise<void>(r => { resolve = r; });
    locks.set(name, lockPromise);

    try {
        return await fn();
    } finally {
        locks.delete(name);
        resolve!();
    }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        lock: inMemoryLock,
    },
});
