import { baza, transakcija } from '@/lib/db';
export const maxDuration = 60;
export async function GET() {
  const t = Date.now(), sql = baza(), g: string[] = []; let ok = 0;
  const posao = [...Array.from({ length: 30 }, (_, i) => sql`select count(*) from korisnici where id > ${i}`), ...Array.from({ length: 6 }, () => transakcija(async (tx) => { await tx`select pg_advisory_xact_lock(1)`; await tx`select * from v_racuni`; await tx`select * from v_namjene`; }))];
  const r = await Promise.race([Promise.all(posao.map((p) => Promise.resolve(p).then(() => ok++, (e) => g.push(String(e.message).slice(0, 90))))).then(() => 'ok'), new Promise((x) => setTimeout(() => x('VISI'), 15000))]);
  return Response.json({ r, ok, od: posao.length, ms: Date.now() - t, g });
}
