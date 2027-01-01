import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { baza, type Tx } from './db';
import { Greska } from './greska';
import { hash, provjeriLozinku, noviToken, dovoljna } from './lozinka';

export type Uloga = 'admin' | 'unos' | 'pregled';
export type Korisnik = { id: number; ime: string; email: string; uloga: Uloga };
const KOLACIC = 'dzemat_sesija', DANA = 30;
const RED: Uloga[] = ['pregled', 'unos', 'admin'];
export const smije = (k: Korisnik, u: Uloga) => RED.indexOf(k.uloga) >= RED.indexOf(u);

export const korisnik = cache(async (): Promise<Korisnik | null> => {
  const t = (await cookies()).get(KOLACIC)?.value;
  if (!t) return null;
  const [k] = await baza()`select k.id, k.ime, k.email, k.uloga from sesije s join korisnici k on k.id = s.korisnik_id where s.hash = ${hash(t)} and s.istice > now() and k.aktivan`;
  return (k as Korisnik) ?? null;
});
/** Za stranice: bez prijave vodi na /prijava. */
export async function trazi(u: Uloga = 'pregled') {
  const k = await korisnik();
  if (!k) redirect('/prijava');
  if (!smije(k, u)) redirect('/');
  return k;
}
/** Za radnje i API: baca grešku. */
export async function traziRadnju(u: Uloga) {
  const k = await korisnik();
  if (!k) throw new Greska('Prijava je istekla. Prijavite se ponovo.');
  if (!smije(k, u)) throw new Greska('Nemate pravo na ovu radnju.');
  return k;
}
export async function otvoriSesiju(tx: Tx, id: number) {
  const t = noviToken();
  const ua = (await headers()).get('user-agent') ?? '';
  const uredjaj = (/iPhone|iPad|Android|Windows|Macintosh|Linux/.exec(ua)?.[0] ?? 'Uređaj').replace('Macintosh', 'Mac');
  await tx`delete from sesije where istice < now()`;
  await tx`insert into sesije (hash, korisnik_id, uredjaj, istice) values (${hash(t)}, ${id}, ${uredjaj}, now() + ${DANA + ' days'}::interval)`;
  (await cookies()).set(KOLACIC, t, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && !process.env.LOKALNO, path: '/', maxAge: DANA * 86400 });
}
export async function zatvoriSesiju() {
  const c = await cookies(), t = c.get(KOLACIC)?.value;
  if (t) await baza()`delete from sesije where hash = ${hash(t)}`;
  c.delete(KOLACIC);
}
/** Ograničenje pokušaja, po emailu i po adresi. */
export async function provjeriPokusaje(kljuc: string) {
  const h = await headers();
  const ip = 'ip:' + (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'lokalno');
  const sql = baza();
  await sql`delete from pokusaji_prijave where vrijeme < now() - interval '1 day'`;
  const r = await sql`select kljuc, count(*)::int as n from pokusaji_prijave where kljuc in ${sql([kljuc, ip])} and vrijeme > now() - interval '15 minutes' group by kljuc`;
  if (r.some((x) => x.n >= (x.kljuc === ip ? 30 : 8))) throw new Greska('Previše pokušaja. Sačekajte 15 minuta.');
  return async () => { await sql`insert into pokusaji_prijave (kljuc) values (${kljuc}), (${ip})`; };
}
export { provjeriLozinku, dovoljna };
