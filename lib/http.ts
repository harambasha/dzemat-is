import 'server-only';
import { Greska } from './greska';
export const ime = (s: string) => s.toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
export function istiIzvor(r: Request) { const o = r.headers.get('origin'), h = r.headers.get('x-forwarded-host') ?? r.headers.get('host'); if (!o || new URL(o).host !== h) throw new Greska('Zahtjev nije dozvoljen.'); }
export async function odgovor(f: () => Promise<Response>) {
  try { return await f(); } catch (e) { if (e instanceof Greska) return Response.json({ greska: e.message }, { status: e.message.startsWith('Prijava') ? 401 : e.message.startsWith('Nemate') ? 403 : 400 }); console.error(e); return Response.json({ greska: 'Došlo je do greške. Pokušajte ponovo.' }, { status: 500 }); }
}
export const datoteka = (t: Uint8Array<ArrayBuffer>, tip: string, naziv: string, preuzmi = false) => new Response(t, { headers: { 'content-type': tip, 'content-disposition': `${preuzmi ? 'attachment' : 'inline'}; filename="${naziv}"`, 'cache-control': 'private, no-store' } });
