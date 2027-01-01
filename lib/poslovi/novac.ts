import type { Tx } from '../db';
import { Greska } from '../greska';
import { EUR, danas, km, punoIme, zaokruzi } from '../format';
import { osigurajZaduzenje, zapisi } from './porodice';

export type Stavka = { domacinstvo_id: number; vrsta: 'vazifa' | 'dobrovoljno'; godina?: number; iznos: number };
export type NovaUplata = { kljuc: string; datum: string; racun_id: number; eur?: boolean; platio?: string; napomena?: string; stavke: Stavka[] };

function provjeriDatum(d: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) throw new Greska('Datum nije ispravan.');
  if (d > danas()) throw new Greska('Datum ne može biti u budućnosti.');
}
async function namjena(tx: Tx, kljuc: string) { const [n] = await tx`select id from namjene where kljuc = ${kljuc}`; return n.id as number; }

export async function dodajUplatu(tx: Tx, k: number, u: NovaUplata): Promise<{ id: number; broj: string; ponovljeno: boolean }> {
  if (!u.kljuc || u.kljuc.length < 8) throw new Greska('Nedostaje ključ zahtjeva.');
  await tx`select pg_advisory_xact_lock(hashtext(${u.kljuc}))`;
  const [ima] = await tx`select id, broj from uplate where kljuc = ${u.kljuc}`;
  if (ima) return { id: ima.id, broj: ima.broj, ponovljeno: true };
  provjeriDatum(u.datum);
  if (!u.stavke.length) throw new Greska('Izaberite bar jednu godinu ili upišite iznos.');
  const ids = [...new Set(u.stavke.map((s) => s.domacinstvo_id))];
  const dom = await tx`select * from domacinstva where id in ${tx(ids)} order by id for update`;
  if (dom.length !== ids.length) throw new Greska('Porodica ne postoji.');
  const tekuca = Number(u.datum.slice(0, 4));
  const stavke: { domacinstvo_id: number; vrsta: string; zaduzenje_id: number | null; iznos: number; eur: number | null; nk: string }[] = [];
  const vidjene = new Set<string>();
  for (const s of u.stavke) {
    const iznos = zaokruzi(u.eur ? s.iznos * EUR : s.iznos);
    if (!(iznos > 0) || iznos > 1_000_000) throw new Greska('Iznos mora biti veći od nule.');
    const eur = u.eur ? s.iznos : null;
    if (s.vrsta === 'dobrovoljno') { stavke.push({ domacinstvo_id: s.domacinstvo_id, vrsta: 'dobrovoljno', zaduzenje_id: null, iznos, eur, nk: 'redovni' }); continue; }
    const g = Number(s.godina), kl = s.domacinstvo_id + ':' + g;
    if (vidjene.has(kl)) throw new Greska(`Godina ${g}. je navedena dvaput.`);
    vidjene.add(kl);
    const z = await osigurajZaduzenje(tx, s.domacinstvo_id, g);
    if (z.stanje === 'placeno') throw new Greska(`${g}. godina je već plaćena.`);
    if (z.stanje === 'otpisano') throw new Greska(`${g}. godina je otpisana. Prvo vratite otpis.`);
    if (z.iznos == null) { await tx`update zaduzenja set iznos = ${iznos} where id = ${z.id}`; z.dug = iznos; }
    // Kod eura dopuštena je razlika zbog zaokruživanja kursa.
    if (iznos > z.dug + (u.eur ? 1 : 0)) throw new Greska(`Za ${g}. godinu preostaje ${km(z.dug)}. Ostatak upišite za drugu godinu ili kao dobrovoljnu uplatu.`);
    stavke.push({ domacinstvo_id: s.domacinstvo_id, vrsta: 'vazifa', zaduzenje_id: z.id, iznos, eur, nk: g < tekuca ? 'duznici' : g > tekuca ? 'unaprijed' : 'redovni' });
  }
  const ukupno = zaokruzi(stavke.reduce((a, s) => a + s.iznos, 0));
  const [b] = await tx`insert into brojaci values (${tekuca}, 1) on conflict (godina) do update set zadnji = brojaci.zadnji + 1 returning zadnji`;
  const broj = `${tekuca}-${String(b.zadnji).padStart(5, '0')}`;
  const platio = u.platio?.trim() || punoIme(dom.find((d) => d.id === u.stavke[0].domacinstvo_id) as never);
  const [n] = await tx`insert into uplate (broj, kljuc, datum, ukupno, iznos_eur, racun_id, platio, napomena, korisnik_id)
    values (${broj}, ${u.kljuc}, ${u.datum}, ${ukupno}, ${u.eur ? zaokruzi(u.stavke.reduce((a, s) => a + s.iznos, 0)) : null}, ${u.racun_id}, ${platio}, ${u.napomena?.trim() ?? ''}, ${k}) returning id`;
  await tx`insert into uplata_stavke ${tx(stavke.map(({ domacinstvo_id, vrsta, zaduzenje_id, iznos }) => ({ uplata_id: n.id, domacinstvo_id, vrsta, zaduzenje_id, iznos })) as never)}`;
  for (const s of stavke) {
    await tx`insert into transakcije (smjer, vrsta_id, racun_id, namjena_id, datum, iznos, iznos_eur, domacinstvo_id, naziv, uplata_id, korisnik_id)
      values ('ulaz', (select id from vrste where kljuc = ${s.vrsta}), ${u.racun_id}, ${await namjena(tx, s.nk)}, ${u.datum}, ${s.iznos}, ${s.eur}, ${s.domacinstvo_id}, ${platio}, ${n.id}, ${k})`;
  }
  await zapisi(tx, k, 'uplata', 'uplate', n.id, `${broj} · ${platio} · ${km(ukupno)}`);
  return { id: n.id, broj, ponovljeno: false };
}
export async function stornirajUplatu(tx: Tx, k: number, id: number, razlog: string) {
  if (!razlog.trim()) throw new Greska('Upišite razlog storna.');
  const [u] = await tx`select * from uplate where id = ${id} for update`;
  if (!u) throw new Greska('Uplata ne postoji.');
  if (u.stornirana) return;
  await tx`update uplate set stornirana = true, storno_razlog = ${razlog.trim()} where id = ${id}`;
  await tx`update transakcije set stornirana = true, storno_razlog = ${razlog.trim()} where uplata_id = ${id}`;
  await tx`update provjere set rijeseno = true, rjesenje = 'uplata stornirana', vrijeme = now(), korisnik_id = ${k} where not rijeseno and vrsta = 'visak' and (domacinstvo_id, godina) in
    (select us.domacinstvo_id, z.godina from uplata_stavke us join zaduzenja z on z.id = us.zaduzenje_id where us.uplata_id = ${id} and us.vrsta = 'nerasporedjeno')`;
  await zapisi(tx, k, 'storno', 'uplate', id, `${u.broj ?? 'uvoz'} · ${u.platio} · ${km(u.ukupno)} · ${razlog}`);
}
/** Dok traje sređivanje, uvezena oznaka se mijenja direktno, bez storna i bez uticaja na blagajnu. */
export async function oznaciUvezeno(tx: Tx, k: number, dom: number, godina: number, placeno: boolean) {
  const [s] = await tx`select vrijednost from postavke where kljuc = 'sredjivanje'`;
  if (s?.vrijednost !== 'da') throw new Greska('Sređivanje podataka je završeno.');
  await tx`select id from domacinstva where id = ${dom} for update`;
  const z = await osigurajZaduzenje(tx, dom, godina);
  if (placeno) {
    if (z.stanje === 'placeno') return;
    if (z.dug > 0) {
      const [u] = await tx`insert into uplate (ukupno, izvor, korisnik_id, platio) values (${z.dug}, 'uvoz', ${k}, 'Upisano pri sređivanju') returning id`;
      await tx`insert into uplata_stavke (uplata_id, domacinstvo_id, vrsta, zaduzenje_id, iznos) values (${u.id}, ${dom}, 'vazifa', ${z.id}, ${z.dug})`;
    } else await tx`update zaduzenja set oznaceno_placeno = true where id = ${z.id}`;
  } else {
    await tx`delete from uplate where izvor = 'uvoz' and id in (select uplata_id from uplata_stavke where zaduzenje_id = ${z.id})`;
    await tx`update zaduzenja set oznaceno_placeno = false where id = ${z.id}`;
    await tx`update provjere set rijeseno = true, rjesenje = 'oznaka uklonjena', korisnik_id = ${k}, vrijeme = now() where domacinstvo_id = ${dom} and godina = ${godina} and vrsta = 'visak' and not rijeseno`;
  }
  await zapisi(tx, k, placeno ? 'označeno plaćeno' : 'skinuta oznaka plaćeno', 'domacinstva', dom, `${godina}. godina (podatak s papira)`);
}
export type NovaTransakcija = { kljuc: string; vrsta_id: number; racun_id: number; namjena_id: number; datum: string; iznos: number; eur?: boolean; domacinstvo_id?: number | null; naziv?: string; opis?: string; prilika?: string; podruznica_id?: number | null; rok?: string | null; ceka?: boolean; stalni_id?: number | null };

export async function dodajTransakciju(tx: Tx, k: number, t: NovaTransakcija) {
  await tx`select pg_advisory_xact_lock(hashtext(${t.kljuc}))`;
  const [ima] = await tx`select id from transakcije where kljuc = ${t.kljuc}`;
  if (ima) return ima.id as number;
  const [v] = await tx`select * from vrste where id = ${t.vrsta_id}`;
  if (!v) throw new Greska('Izaberite vrstu.');
  if (v.kljuc === 'vazifa') throw new Greska('Vazifa se unosi kroz Novu uplatu.');
  if (!t.namjena_id) throw new Greska('Izaberite namjenu.');
  if (!t.racun_id) throw new Greska('Izaberite račun.');
  provjeriDatum(t.datum);
  const iznos = zaokruzi(t.eur ? t.iznos * EUR : t.iznos);
  if (!(iznos > 0)) throw new Greska('Iznos mora biti veći od nule.');
  if (v.kljuc === 'ostalo' && !t.opis?.trim()) throw new Greska('Za vrstu „Ostalo“ upišite opis.');
  const [r] = await tx`insert into transakcije (kljuc, smjer, vrsta_id, racun_id, namjena_id, datum, iznos, iznos_eur, domacinstvo_id, naziv, opis, prilika, podruznica_id, rok, status, stalni_id, korisnik_id)
    values (${t.kljuc}, ${v.smjer}, ${v.id}, ${t.racun_id}, ${t.namjena_id}, ${t.datum}, ${iznos}, ${t.eur ? t.iznos : null}, ${t.domacinstvo_id ?? null}, ${t.naziv?.trim() ?? ''}, ${t.opis?.trim() ?? ''}, ${t.prilika?.trim() ?? ''},
      ${t.podruznica_id ?? null}, ${t.rok || null}, ${t.ceka && v.smjer === 'izlaz' ? 'ceka' : 'placeno'}, ${t.stalni_id ?? null}, ${k}) returning id`;
  await zapisi(tx, k, v.smjer === 'ulaz' ? 'ulaz' : 'trošak', 'transakcije', r.id, `${v.naziv} · ${t.naziv || t.prilika || t.opis || ''} · ${km(iznos)}`);
  return r.id as number;
}
export async function izmijeniTransakciju(tx: Tx, k: number, id: number, p: Record<string, unknown>) {
  const [s] = await tx`select * from transakcije where id = ${id} for update`;
  if (!s) throw new Greska('Zapis ne postoji.');
  if (s.uplata_id) throw new Greska('Vazifa se mijenja kroz uplatu.');
  if (s.stornirana) throw new Greska('Zapis je storniran.');
  const n: Record<string, unknown> = {}, staro: Record<string, unknown> = {};
  for (const f of ['vrsta_id', 'racun_id', 'namjena_id', 'datum', 'iznos', 'naziv', 'opis', 'prilika', 'podruznica_id', 'rok', 'status'])
    if (f in p && p[f] !== s[f]) { n[f] = p[f]; staro[f] = s[f]; }
  if ('datum' in n) provjeriDatum(String(n.datum));
  if ('iznos' in n && !(Number(n.iznos) > 0)) throw new Greska('Iznos mora biti veći od nule.');
  if ('vrsta_id' in n) { const [v] = await tx`select smjer, kljuc from vrste where id = ${n.vrsta_id as number}`; if (v?.smjer !== s.smjer || v.kljuc === 'vazifa') throw new Greska('Vrsta ne odgovara.'); }
  if (!Object.keys(n).length) return;
  await tx`update transakcije set ${tx(n as never)} where id = ${id}`;
  await zapisi(tx, k, 'izmijenjeno', 'transakcije', id, `${s.naziv || s.opis || 'zapis'} · ${km(Number(n.iznos ?? s.iznos))}`, staro, n);
}
export async function stornirajTransakciju(tx: Tx, k: number, id: number, razlog: string) {
  if (!razlog.trim()) throw new Greska('Upišite razlog storna.');
  const [t] = await tx`select * from transakcije where id = ${id} for update`;
  if (!t) throw new Greska('Zapis ne postoji.');
  if (t.uplata_id) return stornirajUplatu(tx, k, t.uplata_id, razlog);
  await tx`update transakcije set stornirana = true, storno_razlog = ${razlog.trim()} where id = ${id}`;
  await zapisi(tx, k, 'storno', 'transakcije', id, `${t.naziv || t.opis} · ${km(t.iznos)} · ${razlog}`);
}
export async function platiStalni(tx: Tx, k: number, id: number, p: { kljuc: string; datum: string; racun_id: number; iznos: number }) {
  const [ima] = await tx`select id from transakcije where kljuc = ${p.kljuc}`;
  if (ima) return ima.id as number;
  const [s] = await tx`select st.*, v.namjena_id from stalni_troskovi st join vrste v on v.id = st.vrsta_id where st.id = ${id} for update of st`;
  if (!s) throw new Greska('Stalni trošak ne postoji.');
  const t = await dodajTransakciju(tx, k, { kljuc: p.kljuc, vrsta_id: s.vrsta_id, racun_id: p.racun_id, namjena_id: s.namjena_id ?? (await namjena(tx, 'redovni')), datum: p.datum, iznos: p.iznos, naziv: s.primalac, opis: `Rok ${s.sljedeci.split('-').reverse().join('.')}.`, stalni_id: id });
  const mj = { mjesecno: 1, kvartalno: 3, godisnje: 12 }[s.ucestalost as 'mjesecno'];
  await tx`update stalni_troskovi set sljedeci = (sljedeci + ${mj + ' months'}::interval)::date where id = ${id}`;
  return t;
}
export async function prenesi(tx: Tx, k: number, p: { sa: number; na: number; iznos: number; datum: string }) {
  provjeriDatum(p.datum);
  if (p.sa === p.na) throw new Greska('Izaberite dva različita računa.');
  if (!(p.iznos > 0)) throw new Greska('Iznos mora biti veći od nule.');
  const [r] = await tx`insert into prenosi (sa_racuna, na_racun, iznos, datum, korisnik_id) values (${p.sa}, ${p.na}, ${p.iznos}, ${p.datum}, ${k}) returning id`;
  await zapisi(tx, k, 'prenos', 'prenosi', r.id, `Prenos između računa ${km(p.iznos)}`);
}
export async function prebaci(tx: Tx, k: number, p: { iz: number; u: number; iznos: number; pozajmica: boolean; razlog: string; datum: string }) {
  provjeriDatum(p.datum);
  if (p.iz === p.u) throw new Greska('Izaberite dvije različite namjene.');
  if (!(p.iznos > 0)) throw new Greska('Iznos mora biti veći od nule.');
  if (!p.razlog.trim()) throw new Greska('Upišite razlog.');
  const [r] = await tx`insert into prebacivanja (iz_namjene, u_namjenu, iznos, pozajmica, razlog, datum, korisnik_id) values (${p.iz}, ${p.u}, ${p.iznos}, ${p.pozajmica}, ${p.razlog.trim()}, ${p.datum}, ${k}) returning id`;
  await zapisi(tx, k, p.pozajmica ? 'pozajmica' : 'prebacivanje', 'prebacivanja', r.id, `${km(p.iznos)} · ${p.razlog}`);
}
export async function vratiPozajmicu(tx: Tx, k: number, id: number, iznos: number) {
  const [p] = await tx`select * from prebacivanja where id = ${id} for update`;
  if (!p?.pozajmica) throw new Greska('Pozajmica ne postoji.');
  if (!(iznos > 0) || iznos > p.iznos - p.vraceno) throw new Greska(`Preostaje ${km(p.iznos - p.vraceno)}.`);
  await tx`update prebacivanja set vraceno = vraceno + ${iznos} where id = ${id}`;
  await zapisi(tx, k, 'vraćena pozajmica', 'prebacivanja', id, km(iznos));
}
