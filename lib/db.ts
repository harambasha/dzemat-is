import postgres from 'postgres';
import { adresaBaze } from './veza.mjs';

const g = globalThis as unknown as { _sql?: postgres.Sql; _zadnje?: number };

function napravi() {
  const url = adresaBaze('DATABASE_URL', 'POSTGRES_URL');
  if (!url) throw new Error('Nedostaje DATABASE_URL.');
  return postgres(url, {
    max: 5, idle_timeout: 10, max_lifetime: 300, connect_timeout: 10, prepare: false,
    // Supabase pooler (port 6543) trajno zaglavi kad kroz istu vezu ide više upita odjednom.
    max_pipeline: 1,
    types: {
      datum: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
      broj: { to: 1700, from: [1700, 20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
    },
  } as never) as unknown as postgres.Sql;
}
/**
 * Veza se otvara tek kad zatreba, da build ne traži bazu.
 * Kad server zaspi, stare veze umru a da to ne znamo, pa se poslije pauze uvijek otvara nova.
 */
export function baza(): postgres.Sql {
  const sad = Date.now();
  if (g._sql && sad - (g._zadnje ?? 0) > 10_000) { g._sql.end({ timeout: 60 }).catch(() => {}); g._sql = undefined; }
  g._zadnje = sad;
  return (g._sql ??= napravi());
}
export type Tx = postgres.Sql | postgres.TransactionSql;
export async function transakcija<T>(f: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return (await baza().begin(f)) as T;
}
