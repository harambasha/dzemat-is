import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { beforeAll, describe, expect, it } from 'vitest';
const url = process.env.TEST_DATABASE_URL;
if (!url || !/test/.test(url)) throw new Error('TEST_DATABASE_URL mora voditi na bazu za testove (ime sadrži „test“).');
process.env.DATABASE_URL = url;
import { baza, transakcija } from '@/lib/db';
import * as P from '@/lib/poslovi/porodice';
import * as N from '@/lib/poslovi/novac';
import { cijene, godineDuga, provjeriDatoteku, sazetak, uskladi, uvezi, type Red } from '@/lib/poslovi/uvoz';
import { rijesiProvjere } from '@/lib/poslovi/provjere';
import { izvjestaj, IZVJESTAJI } from '@/lib/poslovi/izvjestaji';
import { filterIzvjestaja } from '@/lib/filteri';
import { nadjiPorodice, rekapitulacija } from '@/lib/poslovi/upiti';
import { danas, km, ovaGodina, procitajIznos } from '@/lib/format';
import { napraviLozinku, provjeriLozinku } from '@/lib/lozinka';
import { pdfIzvjestaj } from '@/lib/pdf';

const sql = baza(), G = ovaGodina(), K = 1;
let pod = 0, kasa = 0, banka = 0, br = 0;
const kljuc = () => 'test-kljuc-' + ++br;
async function ocisti() { await sql.unsafe('drop schema public cascade; create schema public'); execFileSync('node', ['scripts/migracije.mjs'], { env: { ...process.env, DATABASE_URL: url } }); await sql`insert into korisnici (ime,email,uloga) values ('Test','t@example.com','admin')`; }
const nova = (ime = 'MUJO') => transakcija((tx) => P.dodajPorodicu(tx, K, { podruznica_id: pod, prezime: 'Primjerović', otac: 'Haso', ime }));
const plati = (dom: number, st: Partial<N.Stavka>[], extra = {}) => transakcija((tx) => N.dodajUplatu(tx, K, { kljuc: kljuc(), datum: danas(), racun_id: kasa, stavke: st.map((s) => ({ domacinstvo_id: dom, vrsta: 'vazifa', godina: G, iznos: 60, ...s }) as N.Stavka), ...extra }));
const z = async (dom: number, g = G) => (await sql`select * from v_zaduzenja where domacinstvo_id=${dom} and godina=${g}`)[0];
const racun = async (id: number) => Number((await sql`select stanje from v_racuni where id=${id}`)[0].stanje);

describe('pravila', () => {
  beforeAll(async () => { await ocisti(); await sql`update iznosi_po_godini set iznos = 60`; pod = (await sql`insert into podruznice (naziv) values ('Gornja') returning id`)[0].id; const r = await sql`select id from racuni order by id`; kasa = r[0].id; banka = r[1].id; });
  it('čita i piše iznose', () => { expect(procitajIznos('1.250,50')).toBe(1250.5); expect(procitajIznos('60')).toBe(60); expect(procitajIznos('1.250')).toBe(1250); expect(procitajIznos('abc')).toBeNaN(); expect(km(35050)).toBe('35.050 KM'); });
  it('lozinka', async () => { const h = await napraviLozinku('tajna-lozinka'); expect(await provjeriLozinku('tajna-lozinka', h)).toBe(true); expect(await provjeriLozinku('druga', h)).toBe(false); expect(await provjeriLozinku('x', null)).toBe(false); });
  it('djelimična pa puna uplata, pa storno', async () => {
    const d = await nova(), p0 = await racun(kasa);
    await plati(d, [{ iznos: 20 }]); expect(await z(d)).toMatchObject({ stanje: 'djelimicno', dug: 40 });
    await expect(plati(d, [{ iznos: 50 }])).rejects.toThrow('preostaje 40');
    const u = await plati(d, [{ iznos: 40 }]); expect((await z(d)).stanje).toBe('placeno'); expect(await racun(kasa)).toBe(p0 + 60);
    await expect(plati(d, [{ iznos: 1 }])).rejects.toThrow('već plaćena');
    await transakcija((tx) => N.stornirajUplatu(tx, K, u.id, 'Greška')); expect((await z(d)).dug).toBe(40); expect(await racun(kasa)).toBe(p0 + 20);
  });
  it('ista uplata poslana dvaput upisuje se jednom', async () => {
    const d = await nova(), kl = kljuc(), s = () => plati(d, [{}], { kljuc: kl }); const [a, b] = await Promise.all([s(), s()]);
    expect(a.id).toBe(b.id); expect(Number((await z(d)).uplaceno)).toBe(60);
  });
  it('više godina i porodica u jednoj uplati, po namjenama', async () => {
    const a = await nova('A'), b = await nova('B');
    const u = await plati(a, [{ godina: G - 1 }, {}, { godina: G + 1 }, { domacinstvo_id: b }, { vrsta: 'dobrovoljno', godina: undefined, iznos: 15 }]);
    const t = await sql`select n.kljuc, sum(t.iznos)::numeric as i from transakcije t join namjene n on n.id=t.namjena_id where uplata_id=${u.id} group by 1`;
    expect(Object.fromEntries(t.map((x) => [x.kljuc, x.i]))).toEqual({ duznici: 60, redovni: 135, unaprijed: 60 });
  });
  it('euri', async () => { const d = await nova(); await plati(d, [{ iznos: 30.68 }], { eur: true }); expect((await z(d)).stanje).toBe('placeno'); });
  it('promjena iznosa ne dira plaćeno ni poseban iznos', async () => {
    const a = await nova(), b = await nova(), c = await nova(); await plati(a, [{}]); await transakcija((tx) => P.postaviPosebanIznos(tx, K, c, 30, G, null, 'penzioner'));
    await transakcija((tx) => P.postaviIznosGodine(tx, K, G, 70)); expect([(await z(a)).dug, (await z(b)).dug, (await z(c)).dug]).toEqual([0, 70, 30]); await transakcija((tx) => P.postaviIznosGodine(tx, K, G, 60));
  });
  it('spajanje čuva obje uplate', async () => {
    const a = await nova(), b = await nova(); await plati(a, [{}]); await plati(b, [{}]); await transakcija((tx) => P.spojiPorodice(tx, K, a, b));
    expect(await z(a)).toMatchObject({ uplaceno: 60, visak: 60 }); const [p] = await sql`select id from provjere where domacinstvo_id=${a} and vrsta='visak'`;
    await transakcija((tx) => rijesiProvjere(tx, K, [p.id], 'sljedeca')); expect((await z(a, G + 1)).stanje).toBe('placeno'); expect((await z(a)).visak).toBe(0);
  });
  it('prenos ne mijenja ukupno stanje; račun i namjene se slažu', async () => {
    await transakcija((tx) => N.prenesi(tx, K, { sa: kasa, na: banka, iznos: 100, datum: danas() }));
    const [r] = await sql`select (select sum(stanje) from v_racuni) as r, (select sum(stanje) from v_namjene) as n`; expect(r.r).toBe(r.n);
  });
  it('istovremena izmjena se odbija', async () => { const d = await nova(); await transakcija((tx) => P.izmijeniPorodicu(tx, K, d, { telefon: '061' }, 1)); await expect(transakcija((tx) => P.izmijeniPorodicu(tx, K, d, { telefon: '062' }, 1))).rejects.toThrow('međuvremenu'); });
  it('otvaranje godine se može ponoviti', async () => { const a = await transakcija((tx) => P.otvoriGodinu(tx, K, G + 2)); expect(a).toBeGreaterThan(0); expect(await transakcija((tx) => P.otvoriGodinu(tx, K, G + 2))).toBe(0); });
  it('pretraga bez kvačica i po nosiocu', async () => { await transakcija((tx) => P.dodajPorodicu(tx, K, { podruznica_id: pod, prezime: 'Đžćšević', otac: '', ime: 'Šaćir' })); expect((await nadjiPorodice(sql, 'dzcsevic sacir')).length).toBe(1); expect((await nadjiPorodice(sql, '%')).length).toBe(0); });
  it('svi izvještaji i PDF', async () => {
    const f = filterIzvjestaja({}, G, danas()); const [d] = await sql`select id from domacinstva limit 1`;
    for (const v of Object.keys(IZVJESTAJI)) for (const zb of [false, true]) { const i = await izvjestaj(sql, v, { ...f, id: d.id, zbir: zb }); for (const r of i.redovi) expect(r.length).toBe(i.kolone.length); expect(i.zbir!.length).toBe(i.kolone.length); expect(pdfIzvjestaj(i, { naziv: 'Džemat Čćšđž' }, true).length).toBeGreaterThan(5000); }
  });
  it('godine starog duga', () => { expect(godineDuga('2024/25')).toEqual([2024, 2025]); expect(godineDuga('2023/2024 45 KM; 2025 60 KM')).toEqual([2023, 2024, 2025]); expect(godineDuga('N.P.')).toEqual([2025]); });
});
const dat = process.env.UVOZ_JSON;
describe.skipIf(!dat)('uvoz stvarnog spiska (lokalno, izvan Gita)', () => {
  let svi: Red[], sirovi: Red[];
  beforeAll(async () => { await ocisti(); sirovi = provjeriDatoteku(JSON.parse(fs.readFileSync(dat!, 'utf8'))); svi = uskladi(sirovi, await cijene(sql)); });
  it('zbirovi u bazi jednaki su zbirovima datoteke', async () => {
    const vrijedi = svi.filter((r) => !['premjesten', 'precrtan'].includes(r.status)).length;
    expect((await transakcija((tx) => uvezi(tx, K, sirovi))).dodano).toBe(vrijedi);
    for (const g of [2026, 2027, 2028]) {
      const baz = new Map((await rekapitulacija(sql, g)).map((x) => [x.naziv, x]));
      for (const x of sazetak(svi, g)) expect(baz.get(x.podruznica)).toMatchObject({ platilo: x.platilo, nije: x.nije, naplaceno: x.naplaceno, nenaplaceno: x.nenaplaceno });
    }
    expect((await sql`select count(*)::int as n from provjere where not rijeseno`)[0].n).toBe(svi.reduce((a, r) => a + (['premjesten', 'precrtan'].includes(r.status) ? 0 : r.provjere.length), 0));
    expect((await sql`select count(*)::int as n from transakcije`)[0].n).toBe(0);
    expect((await transakcija((tx) => uvezi(tx, K, sirovi))).dodano).toBe(0);
  });
  it('80 KM za 2027. i 2028. je cijela vazifa, bez viška', async () => {
    expect((await sql`select count(*)::int as n from provjere where vrsta='visak'`)[0].n).toBe(0);
    expect((await sql`select count(*)::int as n from uplata_stavke where vrsta='nerasporedjeno'`)[0].n).toBe(0);
    expect((await sql`select count(*)::int as n from uplate u join uplata_stavke s on s.uplata_id=u.id join v_zaduzenja z on z.id=s.zaduzenje_id where z.godina > 2026 and z.stanje <> 'placeno'`)[0].n).toBe(0);
  });
});
