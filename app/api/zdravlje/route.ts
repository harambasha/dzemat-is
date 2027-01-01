import postgres from 'postgres';
import { adresaBaze } from '@/lib/veza.mjs';
export const maxDuration = 60;
async function mjeri(p: number, url: string, n: number) {
  const sql = postgres(url, { max: 5, prepare: false, connect_timeout: 8, max_pipeline: p } as never), t = Date.now(); let gotovo = 0; const g: string[] = [];
  const r = await Promise.race([Promise.all(Array.from({ length: n }, (_, i) => sql`select count(*) from korisnici where id > ${i}`.then(() => gotovo++, (e) => g.push(String(e.message).slice(0, 80))))).then(() => 'ok'), new Promise((x) => setTimeout(() => x('VISI'), 9000))]);
  const ms = Date.now() - t; sql.end({ timeout: 0 }).catch(() => {}); return { p, n, r, gotovo, ms, g: g.slice(0, 2) };
}
export async function GET() {
  const a = adresaBaze('POSTGRES_URL')!, b = adresaBaze('POSTGRES_URL_NON_POOLING')!, out: unknown[] = [{ portA: new URL(a).port, portB: new URL(b).port, reg: process.env.VERCEL_REGION }];
  for (const [u, p] of [[a, 1], [a, 100], [b, 1], [b, 100]] as const) out.push({ port: new URL(u).port, ...(await mjeri(p, u, 14)) });
  return Response.json(out);
}
