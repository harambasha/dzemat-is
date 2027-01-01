'use server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { baza, transakcija, type Tx } from '@/lib/db';
import { Greska } from '@/lib/greska';
import { danas, ovaGodina, procitajIznos } from '@/lib/format';
import * as A from '@/lib/auth';
import { hash, napraviLozinku, noviToken } from '@/lib/lozinka';
import * as P from '@/lib/poslovi/porodice';
import * as N from '@/lib/poslovi/novac';
import * as U from '@/lib/poslovi/uvoz';
import { rijesiProvjere, type Odluka } from '@/lib/poslovi/provjere';
import { idjeviClanova } from '@/lib/poslovi/upiti';
import { filterClanova } from '@/lib/filteri';

export type Ishod<T = unknown> = { ok: true; v: T } | { ok: false; greska: string };
async function uhvati<T>(f: () => Promise<T>): Promise<Ishod<T>> {
  try { return { ok: true, v: await f() }; } catch (e) {
    if (e instanceof Greska) return { ok: false, greska: e.message };
    if ((e as { code?: string }).code === '23505') return { ok: false, greska: 'Takav zapis već postoji.' };
    if ((e as { code?: string }).code === '23503') return { ok: false, greska: 'Zapis se koristi drugdje i ne može se ukloniti.' };
    console.error(e);
    return { ok: false, greska: 'Nije sačuvano. Provjerite internet i pokušajte ponovo.' };
  }
}
const radi = <T>(u: A.Uloga, f: (tx: Tx, k: number) => Promise<T>) => uhvati(async () => {
  const k = await A.traziRadnju(u);
  const v = await transakcija((tx) => f(tx, k.id));
  revalidatePath('/', 'layout');
  return v;
});
const br = (x: unknown) => { const n = Number(x); if (!Number.isInteger(n) || n < 0) throw new Greska('Neispravan podatak.'); return n; };
const izn = (x: unknown) => { const n = procitajIznos(x as string); if (Number.isNaN(n)) throw new Greska('Iznos nije ispravan. Primjer: 60 ili 60,50'); return n; };
const t = (x: unknown, m = 500) => String(x ?? '').trim().slice(0, m);
type O = Record<string, unknown>;

// ——— Prijava ———
export async function prijava(o: O) {
  return uhvati(async () => {
    const email = t(o.email).toLowerCase(), neuspjeh = await A.provjeriPokusaje('e:' + email);
    const [k] = await baza()`select * from korisnici where email = ${email} and aktivan`;
    if (!(await A.provjeriLozinku(t(o.lozinka), k?.lozinka))) { await neuspjeh(); throw new Greska('Korisničko ime ili lozinka nisu tačni.'); }
    await A.otvoriSesiju(baza(), k.id);
  });
}
export async function odjava() { await A.zatvoriSesiju(); return { ok: true as const, v: null }; }
export async function pocetak(o: O) {
  return uhvati(async () => {
    A.dovoljna(t(o.lozinka));
    if (!t(o.ime) || !/^\S{3,120}$/.test(t(o.email))) throw new Greska('Upišite ime i korisničko ime bez razmaka (najmanje 3 znaka).');
    const loz = await napraviLozinku(t(o.lozinka));
    const id = await transakcija(async (tx) => {
      await tx`select pg_advisory_xact_lock(5511)`;
      if ((await tx`select 1 from korisnici limit 1`).length) throw new Greska('Aplikacija je već postavljena. Prijavite se.');
      if (t(o.naziv)) await tx`update postavke set vrijednost = ${t(o.naziv, 120)} where kljuc = 'naziv_dzemata'`;
      const [k] = await tx`insert into korisnici (ime, email, lozinka, uloga) values (${t(o.ime, 80)}, ${t(o.email).toLowerCase()}, ${loz}, 'admin') returning id`;
      return k.id as number;
    });
    await A.otvoriSesiju(baza(), id);
  });
}
export async function postaviLozinku(token: string, lozinka: string) {
  return uhvati(async () => {
    A.dovoljna(t(lozinka));
    const loz = await napraviLozinku(t(lozinka));
    const [k] = await baza()`update korisnici set lozinka = ${loz}, poziv_hash = null, poziv_do = null where poziv_hash = ${hash(String(token))} and poziv_do > now() and aktivan returning id`;
    if (!k) throw new Greska('Link više ne važi. Zatražite novi od administratora.');
    await baza()`delete from sesije where korisnik_id = ${k.id}`;
    await A.otvoriSesiju(baza(), k.id);
  });
}
export async function promijeniLozinku(o: O) {
  return uhvati(async () => {
    const k = await A.traziRadnju('pregled'), neuspjeh = await A.provjeriPokusaje('e:' + k.email);
    const [x] = await baza()`select lozinka from korisnici where id = ${k.id}`;
    if (!(await A.provjeriLozinku(t(o.stara), x?.lozinka))) { await neuspjeh(); throw new Greska('Sadašnja lozinka nije tačna.'); }
    A.dovoljna(t(o.nova));
    await baza()`update korisnici set lozinka = ${await napraviLozinku(t(o.nova))} where id = ${k.id}`;
    await baza()`delete from sesije where korisnik_id = ${k.id}`;
    await A.otvoriSesiju(baza(), k.id);
  });
}
async function link(tx: Tx, id: number) {
  const tok = noviToken();
  await tx`update korisnici set poziv_hash = ${hash(tok)}, poziv_do = now() + interval '7 days' where id = ${id}`;
  const h = await headers();
  return `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('x-forwarded-host') ?? h.get('host')}/postavi-lozinku/${tok}`;
}
export async function dodajKorisnika(o: O) {
  return radi('admin', async (tx, k) => {
    if (!t(o.ime) || !/^\S{3,120}$/.test(t(o.email))) throw new Greska('Upišite ime i korisničko ime bez razmaka (najmanje 3 znaka).');
    if (!['admin', 'unos', 'pregled'].includes(t(o.uloga))) throw new Greska('Izaberite ulogu.');
    const [n] = await tx`insert into korisnici (ime, email, uloga) values (${t(o.ime, 80)}, ${t(o.email).toLowerCase()}, ${t(o.uloga)}) returning id`;
    await P.zapisi(tx, k, 'dodan korisnik', 'korisnici', n.id, `${t(o.ime)} · ${t(o.uloga)}`);
    return link(tx, n.id);
  });
}
export async function noviLink(id: number) { return radi('admin', async (tx, k) => { await P.zapisi(tx, k, 'novi link za lozinku', 'korisnici', br(id), ''); return link(tx, br(id)); }); }
export async function izmijeniKorisnika(id: number, o: { uloga?: string; aktivan?: boolean; odjavi?: boolean }) {
  return radi('admin', async (tx, k) => {
    if (br(id) === k && (o.uloga || o.aktivan === false)) throw new Greska('Svoj nalog ne možete ukinuti ni promijeniti.');
    if (o.uloga) { if (!['admin', 'unos', 'pregled'].includes(o.uloga)) throw new Greska('Nepoznata uloga.'); await tx`update korisnici set uloga = ${o.uloga} where id = ${id}`; }
    if (o.aktivan != null) await tx`update korisnici set aktivan = ${!!o.aktivan} where id = ${id}`;
    if (o.odjavi || o.aktivan === false) await tx`delete from sesije where korisnik_id = ${id}`;
    await P.zapisi(tx, k, 'izmijenjen korisnik', 'korisnici', id, JSON.stringify(o));
  });
}
// ——— Porodice ———
const podaci = (o: O): P.PodaciPorodice => ({ podruznica_id: br(o.podruznica_id), prezime: t(o.prezime, 80), otac: t(o.otac, 80), supruga: !!o.supruga, ime: t(o.ime, 80), nadimak: t(o.nadimak, 80), telefon: t(o.telefon, 40), adresa: t(o.adresa, 160), napomena: t(o.napomena, 2000) });
export async function dodajPorodicu(o: O) { return radi('unos', (tx, k) => P.dodajPorodicu(tx, k, podaci(o))); }
export async function dodajIzTabele(podruznica: number, tekst: string) {
  return radi('unos', async (tx, k) => {
    const r = String(tekst).split(/\r?\n/).map((l) => l.split(/\t|;/).map((x) => x.trim())).filter((l) => l.some(Boolean));
    if (!r.length || r.length > 500) throw new Greska('Zalijepite od 1 do 500 redova.');
    for (const [i, l] of r.entries()) { if (!l[0] || !l[2]) throw new Greska(`Red ${i + 1}: treba prezime, ime oca i ime (kolona oca može biti prazna).`); await P.dodajPorodicu(tx, k, { podruznica_id: br(podruznica), prezime: l[0], otac: l[1], ime: l[2], telefon: l[3] ?? '', napomena: l[4] ?? '' }); }
    return r.length;
  });
}
const POLJA = ['podruznica_id', 'prezime', 'otac', 'supruga', 'ime', 'nadimak', 'telefon', 'adresa', 'napomena', 'status', 'redni_broj'];
function promjene(o: O) { const n: O = {}; for (const f of POLJA) if (f in o) n[f] = f === 'podruznica_id' || f === 'redni_broj' ? br(o[f]) : f === 'supruga' ? !!o[f] : t(o[f], 2000); return n; }
export async function izmijeniPorodicu(id: number, o: O, verzija?: number) { return radi('unos', (tx, k) => P.izmijeniPorodicu(tx, k, br(id), promjene(o), verzija)); }
export async function promijeniNosioca(id: number, o: O) { return radi('unos', (tx, k) => P.promijeniNosioca(tx, k, br(id), { prezime: t(o.prezime, 80), otac: t(o.otac, 80), supruga: !!o.supruga, ime: t(o.ime, 80), razlog: t(o.razlog) })); }
export async function posebanIznos(id: number, iznos: string | null, od: number, doG: number | null, razlog: string) { return radi('unos', (tx, k) => P.postaviPosebanIznos(tx, k, br(id), iznos == null ? null : izn(iznos), br(od), doG ? br(doG) : null, t(razlog))); }
export async function zaduzenje(id: number, o: { iznos?: string; otpisano?: boolean; razlog?: string }) { return radi('unos', async (tx, k) => { if (o.iznos != null) await P.postaviIznosZaduzenja(tx, k, br(id), izn(o.iznos)); if (o.otpisano != null) await P.otpisi(tx, k, br(id), !!o.otpisano, t(o.razlog)); }); }
export async function oznaci(dom: number, godina: number, placeno: boolean) { return radi('unos', (tx, k) => N.oznaciUvezeno(tx, k, br(dom), br(godina), !!placeno)); }
export async function dodajGodinuDuga(dom: number, godina: number) { return radi('unos', async (tx) => { await P.osigurajZaduzenje(tx, br(dom), br(godina)); }); }
export async function dodajClana(dom: number, o: O) { return radi('unos', async (tx, k) => { if (!t(o.ime)) throw new Greska('Upišite ime.'); await tx`insert into clanovi (domacinstvo_id, prezime, ime, odnos) values (${br(dom)}, ${t(o.prezime, 80).toUpperCase()}, ${t(o.ime, 80).toUpperCase()}, ${t(o.odnos, 40)})`; await P.zapisi(tx, k, 'dodan član', 'domacinstva', dom, t(o.ime)); }); }
export async function ukloniClana(id: number) { return radi('unos', async (tx, k) => { const [c] = await tx`delete from clanovi where id = ${br(id)} returning *`; if (c) await P.zapisi(tx, k, 'uklonjen član', 'domacinstva', c.domacinstvo_id, c.ime); }); }
export async function spoji(ostaje: number, nestaje: number) { return radi('unos', (tx, k) => P.spojiPorodice(tx, k, br(ostaje), br(nestaje))); }
export async function grupno(izbor: number[] | string, o: { status?: string; podruznica_id?: number; oznaci?: number }) {
  return radi('unos', async (tx, k) => {
    const ids = typeof izbor === 'string' ? await idjeviClanova(tx, filterClanova(Object.fromEntries(new URLSearchParams(izbor)), ovaGodina())) : izbor.slice(0, 5000).map(br);
    const staro: { id: number; s: O }[] = [];
    for (const id of ids) {
      if (o.oznaci) await N.oznaciUvezeno(tx, k, id, br(o.oznaci), true);
      else staro.push({ id, s: await P.izmijeniPorodicu(tx, k, id, promjene({ ...(o.status ? { status: o.status } : {}), ...(o.podruznica_id ? { podruznica_id: o.podruznica_id } : {}) })) });
    }
    return { n: ids.length, staro: staro.filter((x) => Object.keys(x.s).length) };
  });
}
export async function vratiGrupno(staro: { id: number; s: O }[]) { return radi('unos', async (tx, k) => { for (const x of staro) await P.izmijeniPorodicu(tx, k, br(x.id), promjene(x.s)); }); }
// ——— Novac ———
async function vezi(tx: Tx, k: number, prilozi: unknown, na: { uplata_id?: number; transakcija_id?: number }) {
  const ids = (Array.isArray(prilozi) ? prilozi : []).map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 10);
  if (ids.length) await tx`update prilozi set ${tx(na)} where id in ${tx(ids)} and uplata_id is null and transakcija_id is null and izvorna is null and korisnik_id = ${k}`;
}
export async function dodajUplatu(o: N.NovaUplata & { prilozi?: string[] }) {
  return radi('unos', async (tx, k) => {
    const r = await N.dodajUplatu(tx, k, { kljuc: t(o.kljuc, 80), datum: t(o.datum), racun_id: br(o.racun_id), eur: !!o.eur, platio: t(o.platio, 160), napomena: t(o.napomena), stavke: (o.stavke ?? []).slice(0, 100).map((s) => ({ domacinstvo_id: br(s.domacinstvo_id), vrsta: s.vrsta === 'dobrovoljno' ? 'dobrovoljno' : 'vazifa', godina: s.godina, iznos: izn(s.iznos) })) });
    await vezi(tx, k, o.prilozi, { uplata_id: r.id });
    return r;
  });
}
export async function stornirajUplatu(id: number, razlog: string) { return radi('unos', (tx, k) => N.stornirajUplatu(tx, k, br(id), t(razlog))); }
export async function dodajTransakciju(o: O) {
  return radi('unos', async (tx, k) => {
    const id = await N.dodajTransakciju(tx, k, { kljuc: t(o.kljuc, 80), vrsta_id: br(o.vrsta_id), racun_id: br(o.racun_id), namjena_id: br(o.namjena_id), datum: t(o.datum), iznos: izn(o.iznos), eur: !!o.eur, domacinstvo_id: o.domacinstvo_id ? br(o.domacinstvo_id) : null, naziv: t(o.naziv, 160), opis: t(o.opis), prilika: t(o.prilika, 120), podruznica_id: o.podruznica_id ? br(o.podruznica_id) : null, ceka: !!o.ceka, rok: t(o.rok) || null });
    await vezi(tx, k, o.prilozi, { transakcija_id: id });
    return id;
  });
}
export async function izmijeniTransakciju(id: number, o: O) {
  return radi('unos', (tx, k) => { const n: O = {}; for (const f of ['vrsta_id', 'racun_id', 'namjena_id']) if (o[f]) n[f] = br(o[f]); for (const f of ['datum', 'naziv', 'opis', 'prilika', 'status']) if (f in o) n[f] = t(o[f]); if ('iznos' in o) n.iznos = izn(o.iznos); if ('podruznica_id' in o) n.podruznica_id = o.podruznica_id ? br(o.podruznica_id) : null; return N.izmijeniTransakciju(tx, k, br(id), n); });
}
export async function stornirajTransakciju(id: number, razlog: string) { return radi('unos', (tx, k) => N.stornirajTransakciju(tx, k, br(id), t(razlog))); }
export async function veziPrilog(prilog: string, na: { uplata_id?: number; transakcija_id?: number }) { return radi('unos', (tx, k) => vezi(tx, k, [prilog], na.uplata_id ? { uplata_id: br(na.uplata_id) } : { transakcija_id: br(na.transakcija_id) })); }
export async function prenesi(o: O) { return radi('unos', (tx, k) => N.prenesi(tx, k, { sa: br(o.sa), na: br(o.na), iznos: izn(o.iznos), datum: t(o.datum) || danas() })); }
export async function prebaci(o: O) { return radi('unos', (tx, k) => N.prebaci(tx, k, { iz: br(o.iz), u: br(o.u), iznos: izn(o.iznos), pozajmica: !!o.pozajmica, razlog: t(o.razlog), datum: t(o.datum) || danas() })); }
export async function vratiPozajmicu(id: number, iznos: string) { return radi('unos', (tx, k) => N.vratiPozajmicu(tx, k, br(id), izn(iznos))); }
export async function platiStalni(id: number, o: O) { return radi('unos', (tx, k) => N.platiStalni(tx, k, br(id), { kljuc: t(o.kljuc, 80), datum: t(o.datum), racun_id: br(o.racun_id), iznos: izn(o.iznos) })); }
export async function spremiStalni(o: O) {
  return radi('unos', async (tx, k) => {
    const r = { vrsta_id: br(o.vrsta_id), primalac: t(o.primalac, 120), iznos: izn(o.iznos), ucestalost: t(o.ucestalost), sljedeci: t(o.sljedeci) };
    if (!/^\d{4}-\d\d-\d\d$/.test(r.sljedeci)) throw new Greska('Upišite datum sljedećeg plaćanja.');
    if (o.id) await tx`update stalni_troskovi set ${tx(r)} where id = ${br(o.id)}`; else await tx`insert into stalni_troskovi ${tx(r)}`;
    await P.zapisi(tx, k, 'stalni trošak', 'stalni_troskovi', null, `${r.primalac} ${r.iznos} KM`);
  });
}
export async function ugasiStalni(id: number) { return radi('unos', async (tx) => { await tx`update stalni_troskovi set aktivan = false where id = ${br(id)}`; }); }
// ——— Provjera i uvoz ———
export async function rijesi(ids: number[], odluka: Odluka, iznos?: string) { return radi('unos', (tx, k) => rijesiProvjere(tx, k, ids.slice(0, 1000).map(br), odluka, iznos ? izn(iznos) : undefined)); }
export async function zavrsiSredjivanje(da: boolean) { return radi('admin', async (tx, k) => { await tx`update postavke set vrijednost = ${da ? 'ne' : 'da'} where kljuc = 'sredjivanje'`; await P.zapisi(tx, k, da ? 'završeno sređivanje' : 'ponovo otvoreno sređivanje', 'postavke', null, ''); }); }
export async function pregledUvoza(tekst: string) { return radi('admin', async (tx) => { let x; try { x = JSON.parse(tekst); } catch { throw new Greska('Datoteka nije ispravan JSON.'); } const r = U.uskladi(U.provjeriDatoteku(x), await U.cijene(tx)); const [p] = await tx`select count(*)::int as n from domacinstva where izvorni_id is not null`; return { redovi: U.sazetak(r), postoji: p.n as number, provjera: r.reduce((a, q) => a + q.provjere.length, 0) }; }); }
export async function uvezi(tekst: string) { return radi('admin', async (tx, k) => { const r = await U.uvezi(tx, k, U.provjeriDatoteku(JSON.parse(tekst))); await P.otvoriGodinu(tx, k, ovaGodina()); return r; }); }
// ——— Postavke ———
export async function spremiPostavke(o: O) {
  return radi('admin', async (tx, k) => {
    if ('naziv' in o) await tx`update postavke set vrijednost = ${t(o.naziv, 120) || 'Džemat'} where kljuc = 'naziv_dzemata'`;
    if ('logo' in o) { const l = String(o.logo ?? ''); if (l && (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(l) || l.length > 600_000)) throw new Greska('Logo mora biti manja PNG ili JPG slika.'); await tx`update postavke set vrijednost = ${l} where kljuc = 'logo'`; }
    await P.zapisi(tx, k, 'postavke', 'postavke', null, t(o.naziv));
  });
}
export async function pregledIznosa(godina: number, iznos: string) { return radi('admin', (tx) => P.pregledPromjeneIznosa(tx, br(godina), izn(iznos))); }
export async function spremiIznos(godina: number, iznos: string) { return radi('admin', (tx, k) => P.postaviIznosGodine(tx, k, br(godina), izn(iznos))); }
export async function otvoriGodinu(godina: number) { return radi('admin', (tx, k) => P.otvoriGodinu(tx, k, br(godina))); }
export async function spremiPodruznicu(o: O) { return radi('admin', async (tx) => { if (!t(o.naziv)) throw new Greska('Upišite naziv.'); if (o.id) await tx`update podruznice set naziv = ${t(o.naziv, 80)} where id = ${br(o.id)}`; else await tx`insert into podruznice (naziv, red) values (${t(o.naziv, 80)}, (select coalesce(max(red),0)+1 from podruznice))`; }); }
export async function spremiVrstu(o: O) {
  return radi('admin', async (tx) => {
    if (!t(o.naziv)) throw new Greska('Upišite naziv.');
    const nid = o.namjena_id ? br(o.namjena_id) : null;
    if (o.id) await tx`update vrste set naziv = ${t(o.naziv, 80)}, namjena_id = ${nid}, aktivna = ${o.aktivna !== false} where id = ${br(o.id)}`;
    else { if (!['ulaz', 'izlaz'].includes(t(o.smjer))) throw new Greska('Izaberite smjer.'); await tx`insert into vrste (smjer, grupa, naziv, namjena_id) values (${t(o.smjer)}, ${t(o.smjer) === 'ulaz' ? 'Ostali ulazi' : t(o.grupa) || 'Ostalo'}, ${t(o.naziv, 80)}, ${nid})`; }
  });
}
export async function spremiNamjenu(o: O) {
  return radi('admin', async (tx, k) => {
    if (!t(o.naziv)) throw new Greska('Upišite naziv.');
    const r = { naziv: t(o.naziv, 80), cilj: t(o.cilj) ? izn(o.cilj) : null, pocetno: t(o.pocetno) ? izn(o.pocetno) : 0, status: o.zakljucena ? 'zakljucena' : 'u_toku' };
    if (o.id) await tx`update namjene set ${tx(r)} where id = ${br(o.id)}`; else await tx`insert into namjene ${tx({ ...r, tip: 'akcija' })}`;
    await P.zapisi(tx, k, 'namjena', 'namjene', null, r.naziv);
  });
}
export async function spremiRacun(o: O) {
  return radi('admin', async (tx, k) => {
    if (!t(o.naziv)) throw new Greska('Upišite naziv.');
    const r = { naziv: t(o.naziv, 80), pocetno: t(o.pocetno) ? izn(o.pocetno) : 0 };
    if (o.id) await tx`update racuni set ${tx(r)} where id = ${br(o.id)}`; else await tx`insert into racuni ${tx({ ...r, tip: o.tip === 'gotovina' ? 'gotovina' : 'banka' })}`;
    await P.zapisi(tx, k, 'račun', 'racuni', null, `${r.naziv} · početno ${r.pocetno}`);
  });
}
