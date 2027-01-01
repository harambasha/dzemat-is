/** Vercel integracija može dodati prefiks STORAGE_, pa se prihvata i ime sa njim. */
export const okolina = (...imena) => { for (const i of imena) { const v = process.env[i] || process.env['STORAGE_' + i]; if (v) return v; } return undefined; };
/** Iz adrese baze uklanja dodatke koje PostgreSQL ne poznaje (npr. supa, pgbouncer). */
export function adresaBaze(...imena) {
  const a = okolina(...imena);
  if (!a) return undefined;
  const u = new URL(a);
  for (const k of [...u.searchParams.keys()]) if (k !== 'sslmode') u.searchParams.delete(k);
  return u.toString();
}
