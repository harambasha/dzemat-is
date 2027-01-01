import 'server-only';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
/** Slike uplatnica: Supabase Storage (privatna kanta) ili lokalna mapa pri razvoju. */
const url = () => process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const kljuc = () => process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
const KANTA = 'prilozi', MAPA = path.join(process.cwd(), '.pohrana');
const udaljeno = () => { if (url() && kljuc()) return true; if (process.env.VERCEL) throw new Error('Nedostaje SUPABASE_URL ili SUPABASE_SERVICE_ROLE_KEY.'); return false; };
const zaglavlja = () => ({ apikey: kljuc()!, authorization: `Bearer ${kljuc()}` });
const adresa = (p: string) => `${url()}/storage/v1/object/${KANTA}/${p}`;

export async function spremi(p: string, tijelo: Buffer, tip: string) {
  if (!udaljeno()) { await mkdir(MAPA, { recursive: true }); return writeFile(path.join(MAPA, path.basename(p)), tijelo); }
  const posalji = () => fetch(adresa(p), { method: 'POST', headers: { ...zaglavlja(), 'content-type': tip, 'x-upsert': 'true' }, body: new Uint8Array(tijelo) });
  let r = await posalji();
  if (!r.ok && [400, 404].includes(r.status)) {
    await fetch(`${url()}/storage/v1/bucket`, { method: 'POST', headers: { ...zaglavlja(), 'content-type': 'application/json' }, body: JSON.stringify({ id: KANTA, name: KANTA, public: false, file_size_limit: 4194304 }) });
    r = await posalji();
  }
  if (!r.ok) throw new Error(`Pohrana: ${r.status} ${(await r.text()).slice(0, 200)}`);
}
export async function procitaj(p: string): Promise<Uint8Array<ArrayBuffer>> {
  if (!udaljeno()) return new Uint8Array(await readFile(path.join(MAPA, path.basename(p))));
  const r = await fetch(adresa(p), { headers: zaglavlja(), cache: 'no-store' });
  if (!r.ok) throw new Error(`Pohrana: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}
export async function obrisi(p: string) {
  if (!udaljeno()) return unlink(path.join(MAPA, path.basename(p))).catch(() => {});
  await fetch(adresa(p), { method: 'DELETE', headers: zaglavlja() });
}
