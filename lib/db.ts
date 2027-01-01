import postgres from 'postgres';
import { adresaBaze } from './veza.mjs';

const g = globalThis as unknown as { _sql?: postgres.Sql };

function napravi() {
  const url = adresaBaze('DATABASE_URL', 'POSTGRES_URL');
  if (!url) throw new Error('Nedostaje DATABASE_URL.');
  return postgres(url, {
    max: 5, idle_timeout: 20, connect_timeout: 10, prepare: false,
    types: {
      datum: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
      broj: { to: 1700, from: [1700, 20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
    },
  }) as unknown as postgres.Sql;
}
/** Veza se otvara tek kad zatreba, da build ne traži bazu. */
export function baza(): postgres.Sql { return (g._sql ??= napravi()); }
export type Tx = postgres.Sql | postgres.TransactionSql;
export async function transakcija<T>(f: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return (await baza().begin(f)) as T;
}
