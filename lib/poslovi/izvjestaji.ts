import type { Tx } from '../db';
import { Greska } from '../greska';
import { STANJA, STATUSI, datumBs, km, punoIme, vrijemeBs } from '../format';
import type { FIzv } from '../filteri';
import { listaClanova, listaNovca, porodica, rekapitulacija } from './upiti';

export type Kolona = { naziv: string; tip?: 'tekst' | 'km' | 'broj'; sirina?: number; desno?: boolean };
export type Celija = string | number | null;
export type Izvjestaj = { naslov: string; podnaslov: string; kolone: Kolona[]; redovi: Celija[][]; zbir?: Celija[]; napomena?: string; imena: boolean; podebljani?: number[] };
export const IZVJESTAJI: Record<string, { naziv: string; opis: string; polja: string[]; grupa: string }> = {
  godisnji: { naziv: 'Godišnji izvještaj za džemat', opis: 'Svi ulazi i troškovi po vrstama, početak i kraj godine', polja: ['god'], grupa: 'Finansije' },
  namjene: { naziv: 'Stanje po namjenama', opis: 'Koliko je gdje ušlo, potrošeno i ostalo', polja: [], grupa: 'Finansije' },
  akcije: { naziv: 'Akcije', opis: 'Cilj, prikupljeno i potrošeno', polja: [], grupa: 'Finansije' },
  mjeseci: { naziv: 'Ulazi i troškovi po mjesecima', opis: 'Dvanaest mjeseci jedne godine', polja: ['god'], grupa: 'Finansije' },
  sergije: { naziv: 'Sergije', opis: 'Po prilici i datumu', polja: ['od', 'do'], grupa: 'Finansije' },
  dnevni: { naziv: 'Dnevni obračun', opis: 'Sve što je upisano za jedan datum', polja: ['do'], grupa: 'Finansije' },
  prilozi: { naziv: 'Troškovi bez slike računa', opis: 'Šta još treba uslikati', polja: ['od', 'do'], grupa: 'Finansije' },
  rekapitulacija: { naziv: 'Rekapitulacija vazife', opis: 'Naplaćeno i nenaplaćeno po podružnicama', polja: ['god'], grupa: 'Vazife' },
  duznici: { naziv: 'Dužnici', opis: 'Ko duguje, koliko i za koje godine', polja: ['pod', 'dog', 'min', 'zbir'], grupa: 'Vazife' },
  uplate: { naziv: 'Uplate vazife za period', opis: 'Sve potvrde od datuma do datuma', polja: ['od', 'do', 'zbir'], grupa: 'Vazife' },
  promjene: { naziv: 'Promjene članstva', opis: 'Novi, ispisani, premješteni i novi nosioci', polja: ['od', 'do'], grupa: 'Vazife' },
  clanovi: { naziv: 'Spisak članova', opis: '', polja: [], grupa: '' },
  kartica: { naziv: 'Kartica porodice', opis: '', polja: [], grupa: '' },
};
const MJ = ['Januar', 'Februar', 'Mart', 'April', 'Maj', 'Juni', 'Juli', 'August', 'Septembar', 'Oktobar', 'Novembar', 'Decembar'];
const s = (r: readonly object[], k: string) => r.reduce((a, x) => a + Number((x as Record<string, unknown>)[k] ?? 0), 0);

export async function izvjestaj(tx: Tx, vrsta: string, f: FIzv): Promise<Izvjestaj> {
  const naslov = IZVJESTAJI[vrsta]?.naziv;
  if (!naslov) throw new Greska('Nepoznat izvještaj.');
  const period = `${datumBs(f.od)} – ${datumBs(f.do)}`;
  const [pod] = f.pod ? await tx`select naziv from podruznice where id = ${f.pod}` : [];
  const uvoz = ['uplate', 'godisnji', 'mjeseci'].includes(vrsta) && (await tx`select 1 from uplate where izvor = 'uvoz' limit 1`).length ? 'Uplate prepisane sa papira nisu uključene, jer za njih nije poznat datum. One su u Rekapitulaciji vazife.' : undefined;
  switch (vrsta) {
    case 'godisnji': {
      const od = `${f.god}-01-01`, doD = `${f.god}-12-31`;
      const st = await tx`select v.smjer, v.grupa, v.naziv, sum(t.iznos) as iznos from transakcije t join vrste v on v.id = t.vrsta_id where not t.stornirana and t.status = 'placeno' and t.datum between ${od} and ${doD} group by v.id order by v.smjer desc, v.id`;
      const [p] = await tx`select coalesce((select sum(pocetno) from racuni),0) + coalesce((select sum(case when smjer='ulaz' then iznos else -iznos end) from transakcije where not stornirana and status='placeno' and datum < ${od}),0) as iznos`;
      const u = st.filter((x) => x.smjer === 'ulaz'), i = st.filter((x) => x.smjer === 'izlaz'), su = s(u, 'iznos'), si = s(i, 'iznos');
      const redovi: Celija[][] = [['Početno stanje', null, null, p.iznos]], pod: number[] = [0];
      const dio = (n: string, r: typeof u, k: 1 | 2, uk: number) => { pod.push(redovi.length); redovi.push([n, null, null, null]); for (const x of r) { const c: Celija[] = ['   ' + x.naziv, null, null, null]; c[k] = x.iznos; redovi.push(c); } pod.push(redovi.length); const c: Celija[] = ['Ukupno ' + n.toLowerCase(), null, null, null]; c[k] = uk; redovi.push(c); };
      dio('Ulazi', u, 1, su); dio('Troškovi', i, 2, si);
      return { naslov: `${naslov} ${f.god}.`, podnaslov: `01.01.${f.god}. – 31.12.${f.god}.`, kolone: [{ naziv: 'Stavka', sirina: 3 }, { naziv: 'Ulaz', tip: 'km' }, { naziv: 'Izlaz', tip: 'km' }, { naziv: 'Stanje', tip: 'km' }], redovi, podebljani: pod, napomena: uvoz, zbir: ['Stanje na kraju', su, si, p.iznos + su - si], imena: false };
    }
    case 'namjene': case 'akcije': {
      const r = await tx`select * from v_namjene where ${vrsta === 'akcije' ? tx`tip = 'akcija'` : tx`true`} order by tip desc, id`;
      if (vrsta === 'akcije') return { naslov, podnaslov: 'Stanje na današnji dan', kolone: [{ naziv: 'Akcija', sirina: 3 }, { naziv: 'Cilj', tip: 'km' }, { naziv: 'Prikupljeno', tip: 'km' }, { naziv: 'Potrošeno', tip: 'km' }, { naziv: 'Ostalo', tip: 'km' }, { naziv: 'Status' }], redovi: r.map((x) => [x.naziv, x.cilj, x.pocetno + x.uslo, x.izaslo, x.stanje, x.status === 'u_toku' ? 'u toku' : 'zaključena']), zbir: ['Ukupno', null, s(r, 'pocetno') + s(r, 'uslo'), s(r, 'izaslo'), s(r, 'stanje'), ''], imena: false };
      return { naslov, podnaslov: 'Stanje na današnji dan', kolone: [{ naziv: 'Namjena', sirina: 2.4 }, { naziv: 'Početno', tip: 'km' }, { naziv: 'Ušlo', tip: 'km' }, { naziv: 'Izašlo', tip: 'km' }, { naziv: 'Prebačeno', tip: 'km' }, { naziv: 'Stanje', tip: 'km' }], redovi: r.map((x) => [x.naziv, x.pocetno, x.uslo, x.izaslo, x.prebaceno, x.stanje]), zbir: ['Ukupno', s(r, 'pocetno'), s(r, 'uslo'), s(r, 'izaslo'), s(r, 'prebaceno'), s(r, 'stanje')], imena: false };
    }
    case 'mjeseci': {
      const r = await tx`select extract(month from datum)::int as m, sum(iznos) filter (where smjer='ulaz') as u, sum(iznos) filter (where smjer='izlaz') as i from transakcije where not stornirana and status='placeno' and datum between ${f.god + '-01-01'} and ${f.god + '-12-31'} group by 1`;
      const m = new Map(r.map((x) => [x.m, x]));
      const redovi = MJ.map((n, i): Celija[] => { const x = m.get(i + 1), u = x?.u ?? 0, z = x?.i ?? 0; return [n, u, z, u - z]; });
      return { naslov, podnaslov: `${f.god}. godina`, napomena: uvoz, kolone: [{ naziv: 'Mjesec', sirina: 2 }, { naziv: 'Ulazi', tip: 'km' }, { naziv: 'Troškovi', tip: 'km' }, { naziv: 'Razlika', tip: 'km' }], redovi, zbir: ['Ukupno', s(r, 'u'), s(r, 'i'), s(r, 'u') - s(r, 'i')], imena: false };
    }
    case 'sergije': {
      const r = await tx`select t.*, p.naziv as podruznica, n.naziv as namjena from transakcije t join vrste v on v.id=t.vrsta_id join namjene n on n.id=t.namjena_id left join podruznice p on p.id=t.podruznica_id where v.kljuc='sergija' and not t.stornirana and t.datum between ${f.od} and ${f.do} order by t.datum, t.id`;
      return { naslov, podnaslov: period, kolone: [{ naziv: 'Datum', sirina: 1.2 }, { naziv: 'Prilika', sirina: 2.4 }, { naziv: 'Podružnica', sirina: 1.6 }, { naziv: 'Namjena', sirina: 1.6 }, { naziv: 'Iznos', tip: 'km' }], redovi: r.map((x) => [datumBs(x.datum), x.prilika || x.opis, x.podruznica ?? '', x.namjena, x.iznos]), zbir: ['Ukupno', `${r.length} sergija`, '', '', s(r, 'iznos')], imena: false };
    }
    case 'dnevni': case 'prilozi': {
      const dn = vrsta === 'dnevni';
      const l = await listaNovca(tx, { q: '', od: dn ? f.do : f.od, do: f.do, smjer: dn ? '' : 'izlaz', vrsta: 0, namjena: 0, racun: 0, storno: false, prilog: dn ? '' : 'ne', ceka: false, str: 1, po: 50 }, true);
      const r = l.redovi.filter((x) => x.status === 'placeno').reverse(), u = r.filter((x) => x.smjer === 'ulaz'), i = r.filter((x) => x.smjer === 'izlaz');
      const st = dn ? await tx`select r.naziv, r.pocetno + coalesce((select sum(case when smjer='ulaz' then iznos else -iznos end) from transakcije t where t.racun_id=r.id and not stornirana and status='placeno' and datum <= ${f.do}),0)
        + coalesce((select sum(iznos) from prenosi where na_racun=r.id and datum <= ${f.do}),0) - coalesce((select sum(iznos) from prenosi where sa_racuna=r.id and datum <= ${f.do}),0) as stanje from racuni r where r.aktivan order by r.id` : [];
      return { naslov, napomena: dn ? `Stanje na kraju dana: ${st.map((x) => `${x.naziv} ${km(x.stanje)}`).join(', ')}.` : undefined, podnaslov: dn ? datumBs(f.do) : period, kolone: [...(dn ? [] : [{ naziv: 'Datum', sirina: 1.2 }]), { naziv: 'Vrsta', sirina: 1.6 }, { naziv: 'Od koga / kome', sirina: 2.4 }, { naziv: 'Račun', sirina: 1.1 }, ...(dn ? [{ naziv: 'Ulaz', tip: 'km' as const }] : []), { naziv: 'Izlaz', tip: 'km' }],
        redovi: r.map((x) => [...(dn ? [] : [datumBs(x.datum)]), x.vrsta, [x.naziv, x.prilika, x.opis].filter(Boolean).join(' · '), x.racun, ...(dn ? [x.smjer === 'ulaz' ? x.iznos : null] : []), x.smjer === 'izlaz' ? x.iznos : null]),
        zbir: [...(dn ? [] : ['']), 'Ukupno', `${r.length} zapisa`, '', ...(dn ? [s(u, 'iznos')] : []), s(i, 'iznos')], imena: dn };
    }
    case 'rekapitulacija': {
      const r = await rekapitulacija(tx, f.god);
      const post = (a: number, b: number) => (a + b ? `${Math.round((a / (a + b)) * 100)} %` : '');
      return { naslov, podnaslov: `Vazifa za ${f.god}. godinu`, napomena: 'Broj porodica uključuje i ispisane i oslobođene.', kolone: [{ naziv: 'Podružnica', sirina: 2.2 }, { naziv: 'Porodica', tip: 'broj' }, { naziv: 'Platilo', tip: 'broj' }, { naziv: 'Nije', tip: 'broj' }, { naziv: 'Naplaćeno', tip: 'km' }, { naziv: 'Nenaplaćeno', tip: 'km' }, { naziv: 'Platilo %', desno: true, sirina: 0.9 }],
        redovi: r.map((x) => [x.naziv, x.porodica, x.platilo, x.nije, x.naplaceno, x.nenaplaceno, post(x.platilo, x.nije)]), zbir: ['Ukupno', s(r, 'porodica'), s(r, 'platilo'), s(r, 'nije'), s(r, 'naplaceno'), s(r, 'nenaplaceno'), post(s(r, 'platilo'), s(r, 'nije'))], imena: false };
    }
    case 'duznici': {
      const r = await tx`select d.*, p.naziv as podruznica, x.dug, x.n, x.godine, x.nepoznato from domacinstva d join podruznice p on p.id=d.podruznica_id join lateral (
        select sum(dug) as dug, count(*)::int as n, string_agg(godina::text, ', ' order by godina) as godine, count(*) filter (where iznos is null)::int as nepoznato from v_zaduzenja v where v.domacinstvo_id=d.id and v.stanje in ('neplaceno','djelimicno') and v.godina <= ${f.dog}) x on x.n >= ${f.min}
        where d.status='aktivan' ${f.pod ? tx`and d.podruznica_id=${f.pod}` : tx``} order by p.red, d.redni_broj`;
      const podn = [pod?.naziv ?? 'Sve podružnice', `zaključno sa ${f.dog}. godinom`, f.min > 1 ? `najmanje ${f.min} neplaćenih godina` : ''].filter(Boolean).join(' · ');
      const nap = r.some((x) => x.nepoznato) ? '* Za dio starih godina iznos duga još nije upisan, pa je stvarni dug veći.' : undefined;
      if (f.zbir) {
        const g = Map.groupBy(r, (x) => x.podruznica as string);
        return { naslov, podnaslov: podn + ' · samo zbirovi', napomena: nap, kolone: [{ naziv: 'Podružnica', sirina: 2.5 }, { naziv: 'Porodica', tip: 'broj' }, { naziv: 'Dug', tip: 'km' }], redovi: [...g].map(([n, x]) => [n, x.length, s(x, 'dug')]), zbir: ['Ukupno', r.length, s(r, 'dug')], imena: false };
      }
      return { naslov, podnaslov: podn, napomena: nap, kolone: [{ naziv: 'Podružnica', sirina: 1.5 }, { naziv: 'Br.', tip: 'broj', sirina: 0.5 }, { naziv: 'Porodica', sirina: 2.6 }, { naziv: 'Telefon', sirina: 1.2 }, { naziv: 'Godine', sirina: 1.8 }, { naziv: 'Dug', tip: 'km' }], redovi: r.map((x) => [x.podruznica, x.redni_broj, punoIme(x as never), x.telefon, x.godine, x.nepoznato ? (x.dug ? `${km(x.dug, false)} *` : 'nije upisan') : x.dug]), zbir: ['Ukupno', null, `${r.length} porodica`, '', '', s(r, 'dug')], imena: true };
    }
    case 'uplate': {
      const r = await tx`select u.*, r.naziv as racun, (select string_agg(distinct p.naziv, ', ') from uplata_stavke us join domacinstva d on d.id=us.domacinstvo_id join podruznice p on p.id=d.podruznica_id where us.uplata_id=u.id) as podruznica,
        (select string_agg(case us.vrsta when 'vazifa' then z.godina::text else 'dobrovoljno' end, ', ' order by z.godina) from uplata_stavke us left join zaduzenja z on z.id=us.zaduzenje_id where us.uplata_id=u.id) as za
        from uplate u join racuni r on r.id=u.racun_id where not u.stornirana and u.izvor='aplikacija' and u.datum between ${f.od} and ${f.do} order by u.datum, u.id`;
      if (f.zbir) { const g = Map.groupBy(r, (x) => x.podruznica as string); return { naslov, podnaslov: period + ' · samo zbirovi', napomena: uvoz, kolone: [{ naziv: 'Podružnica', sirina: 2.5 }, { naziv: 'Uplata', tip: 'broj' }, { naziv: 'Iznos', tip: 'km' }], redovi: [...g].map(([n, x]) => [n, x.length, s(x, 'ukupno')]), zbir: ['Ukupno', r.length, s(r, 'ukupno')], imena: false }; }
      return { naslov, podnaslov: period, napomena: uvoz, kolone: [{ naziv: 'Datum', sirina: 1.1 }, { naziv: 'Broj', sirina: 1.1 }, { naziv: 'Platio', sirina: 2.4 }, { naziv: 'Za', sirina: 1.4 }, { naziv: 'Račun', sirina: 1 }, { naziv: 'Iznos', tip: 'km' }], redovi: r.map((x) => [datumBs(x.datum), x.broj, x.platio, x.za, x.racun, x.ukupno]), zbir: ['Ukupno', `${r.length} uplata`, '', '', '', s(r, 'ukupno')], imena: true };
    }
    case 'promjene': {
      const r = await tx`select h.*, k.ime as upisao, d.prezime, d.otac, d.supruga, d.ime, np.naziv as u_podruznicu from historija h left join korisnici k on k.id=h.korisnik_id left join domacinstva d on d.id::text=h.zapis_id left join podruznice np on np.id::text = h.novo->>'podruznica_id' where h.tabela='domacinstva' and (h.vrijeme at time zone 'Europe/Sarajevo')::date between ${f.od} and ${f.do}
        and (h.radnja in ('dodano','novi nosilac','spojeno','premještaj') or (h.radnja='izmijenjeno' and (h.novo ? 'status' or h.novo ? 'podruznica_id'))) order by h.id`;
      const op = (h: typeof r[number]) => h.radnja !== 'izmijenjeno' ? h.radnja : h.novo?.status ? (STATUSI[h.novo.status] ?? '').toLowerCase() : 'premještaj';
      return { naslov, podnaslov: period, kolone: [{ naziv: 'Datum', sirina: 1.2 }, { naziv: 'Promjena', sirina: 1.3 }, { naziv: 'Porodica', sirina: 4 }, { naziv: 'Upisao', sirina: 1.3 }], redovi: r.map((h) => [vrijemeBs(h.vrijeme).slice(0, 10) + '.', op(h), h.radnja === 'premještaj' && h.prezime ? `${punoIme(h as never)} · ${h.opis}` : h.opis + (h.u_podruznicu ? ` → ${h.u_podruznicu}` : ''), h.upisao ?? '']), zbir: ['Ukupno', `${r.length}`, '', ''], imena: true };
    }
    case 'clanovi': {
      const l = await listaClanova(tx, f.clan, true), c = f.clan;
      const opis = [pod?.naziv ?? 'Sve podružnice', `${c.god}. godina`, c.status === 'svi' ? '' : STATUSI[c.status], STANJA[c.stanje], c.q && `„${c.q}“`].filter(Boolean).join(' · ');
      return { naslov, podnaslov: opis, kolone: [{ naziv: 'Podružnica', sirina: 1.5 }, { naziv: 'Br.', tip: 'broj', sirina: 0.5 }, { naziv: 'Porodica', sirina: 2.8 }, { naziv: 'Telefon', sirina: 1.2 }, { naziv: `${c.god}.`, sirina: 1.1 }, { naziv: 'Plaćeno', tip: 'km' }, { naziv: 'Ukupan dug', tip: 'km' }],
        redovi: l.redovi.map((x) => [x.podruznica, x.redni_broj, punoIme(x), x.telefon, x.status !== 'aktivan' ? STATUSI[x.status].toLowerCase() : STANJA[x.stanje ?? ''] ?? '', (x.uplaceno ?? 0) + (x.visak ?? 0), x.dug]), zbir: ['Ukupno', null, `${l.zbir.ukupno} porodica`, '', `${l.zbir.platilo} platilo`, l.zbir.naplaceno, l.zbir.dug], imena: true };
    }
    default: {
      const p = await porodica(tx, f.id);
      if (!p) throw new Greska('Porodica ne postoji.');
      const u = p.zaduzenja;
      return { naslov: `${naslov}: ${punoIme(p.d as never)}`, podnaslov: `${p.d.podruznica}, br. ${p.d.redni_broj} · ${STATUSI[p.d.status]}${p.clanovi.length ? ' · Članovi: ' + p.clanovi.map((c) => c.ime).join(', ') : ''}`,
        kolone: [{ naziv: 'Godina' }, { naziv: 'Vazifa', tip: 'km' }, { naziv: 'Uplaćeno', tip: 'km' }, { naziv: 'Stanje' }, { naziv: 'Uplate', sirina: 3 }, { naziv: 'Dug', tip: 'km' }],
        redovi: u.map((z) => [`${z.godina}.`, z.iznos, z.uplaceno + z.visak, STANJA[z.stanje], p.uplate.filter((x) => !x.stornirana && x.broj && x.za?.includes(String(z.godina))).map((x) => `${datumBs(x.datum)} (${x.broj})`).join(', ') || (z.izvor === 'uvoz' && z.stanje === 'placeno' ? 'sa papirnog spiska' : ''), z.iznos == null && z.stanje === 'neplaceno' ? 'iznos nije upisan' : z.dug]), zbir: ['Ukupno', null, s(u, 'uplaceno') + s(u, 'visak'), '', '', s(u, 'dug')], imena: true };
    }
  }
}
