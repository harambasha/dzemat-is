import type { Tx } from '../db';
import { norm } from '../format';
import type { FClan, FNovac } from '../filteri';

const like = (t: string) => '%' + t.replace(/[\\%_]/g, (x) => '\\' + x) + '%';
const rijeci = (q: string) => norm(q).split(/[\s()]+/).filter(Boolean).slice(0, 6);
export const trazi = (tx: Tx, q: string) => rijeci(q).reduce((a, r) => tx`${a} and d.trazi like ${like(r)}`, tx``);

function uslovClanova(tx: Tx, f: FClan) {
  return tx`where true ${trazi(tx, f.q)}
    ${f.pod ? tx`and d.podruznica_id = ${f.pod}` : tx``}
    ${f.status !== 'svi' ? tx`and d.status = ${f.status}` : tx``}
    ${f.stanje === 'neplaceno' ? tx`and z.stanje in ('neplaceno','djelimicno')` : f.stanje === 'bez' ? tx`and z.id is null` : f.stanje ? tx`and z.stanje = ${f.stanje}` : tx``}
    ${f.brzi === 'dug' ? tx`and dg.dug > 0` : f.brzi === 'stari' ? tx`and dg.stari > 0` : f.brzi === 'pet' ? tx`and dg.godina >= 5` : f.brzi === 'telefon' ? tx`and d.telefon = ''`
      : f.brzi === 'provjera' ? tx`and exists (select 1 from provjere p where p.domacinstvo_id = d.id and not p.rijeseno)` : tx``}`;
}
const spoj = (tx: Tx, god: number) => tx`from domacinstva d join podruznice p on p.id = d.podruznica_id
  left join v_zaduzenja z on z.domacinstvo_id = d.id and z.godina = ${god}
  left join lateral (select sum(v.dug) as dug, count(*) filter (where v.stanje in ('neplaceno','djelimicno'))::int as godina, count(*) filter (where v.stanje in ('neplaceno','djelimicno') and v.godina < ${god})::int as stari,
    count(*) filter (where v.iznos is null and v.stanje = 'neplaceno')::int as nepoznato from v_zaduzenja v where v.domacinstvo_id = d.id and v.godina <= greatest(${god}, extract(year from now())::int)) dg on true`;
export type RedClana = { id: number; redni_broj: number; podruznica_id: number; podruznica: string; prezime: string; otac: string; supruga: boolean; ime: string; nadimak: string; telefon: string; napomena: string; status: string; verzija: number; iznos: number | null; uplaceno: number | null; visak: number | null; stanje: string | null; dug_god: number; dug: number; godina_duga: number; nepoznato: number; provjera: boolean };

export async function listaClanova(tx: Tx, f: FClan, sve = false) {
  const red = { redni: tx`p.red, d.podruznica_id, d.redni_broj, d.id`, ime: tx`d.prezime collate "bs-x-icu", d.ime collate "bs-x-icu", d.id`, dug: tx`coalesce(dg.dug,0) desc, d.prezime collate "bs-x-icu", d.id` }[f.sort] ?? tx`p.red, d.redni_broj, d.id`;
  const [redovi, [z]] = await Promise.all([
    tx`select d.*, p.naziv as podruznica, z.iznos, z.uplaceno, z.visak, z.stanje, coalesce(z.dug,0) as dug_god, coalesce(dg.dug,0) as dug, dg.godina as godina_duga, dg.nepoznato,
      exists (select 1 from provjere pr where pr.domacinstvo_id = d.id and not pr.rijeseno) as provjera ${spoj(tx, f.god)} ${uslovClanova(tx, f)} order by ${red} ${sve ? tx`limit 5000` : tx`limit ${f.po} offset ${(f.str - 1) * f.po}`}`,
    tx`select count(*)::int as ukupno, count(*) filter (where z.stanje = 'placeno')::int as platilo, count(*) filter (where z.stanje in ('neplaceno','djelimicno'))::int as nije,
      coalesce(sum(z.uplaceno + z.visak),0) as naplaceno, coalesce(sum(z.dug) ,0) as preostalo, coalesce(sum(dg.dug),0) as dug ${spoj(tx, f.god)} ${uslovClanova(tx, f)}`,
  ]);
  return { redovi: redovi as unknown as RedClana[], zbir: z as { ukupno: number; platilo: number; nije: number; naplaceno: number; preostalo: number; dug: number } };
}
export async function idjeviClanova(tx: Tx, f: FClan) { return (await tx`select d.id ${spoj(tx, f.god)} ${uslovClanova(tx, f)}`).map((r) => r.id as number); }

/** Kontrolna tabela: naplaćeno broji i ispisane, nenaplaćeno samo aktivne. */
export async function rekapitulacija(tx: Tx, god: number, pod = 0) {
  return (await tx`select p.id, p.naziv, count(d.id)::int as porodica, count(*) filter (where z.stanje = 'placeno')::int as platilo,
    count(*) filter (where d.status = 'aktivan' and z.stanje in ('neplaceno','djelimicno'))::int as nije,
    coalesce(sum(z.uplaceno + z.visak),0) as naplaceno, coalesce(sum(z.dug) filter (where d.status = 'aktivan'),0) as nenaplaceno
    from podruznice p left join domacinstva d on d.podruznica_id = p.id left join v_zaduzenja z on z.domacinstvo_id = d.id and z.godina = ${god}
    where ${pod ? tx`p.id = ${pod}` : tx`true`} group by p.id order by p.red, p.id`) as unknown as { id: number; naziv: string; porodica: number; platilo: number; nije: number; naplaceno: number; nenaplaceno: number }[];
}
export async function porodica(tx: Tx, id: number) {
  const [d] = await tx`select d.*, p.naziv as podruznica from domacinstva d join podruznice p on p.id = d.podruznica_id where d.id = ${id}`;
  if (!d) return null;
  const [clanovi, zaduzenja, uplate, posebni, provjere, historija, ostalo] = await Promise.all([
    tx`select * from clanovi where domacinstvo_id = ${id} order by id`,
    tx`select v.*, z.razlog_otpisa from v_zaduzenja v join zaduzenja z on z.id = v.id where v.domacinstvo_id = ${id} order by v.godina desc`,
    tx`select u.*, r.naziv as racun, k.ime as unio, (select string_agg(case us.vrsta when 'vazifa' then 'vazifa ' || z.godina when 'dobrovoljno' then 'dobrovoljno' else 'višak ' || z.godina end, ', ' order by z.godina) from uplata_stavke us left join zaduzenja z on z.id = us.zaduzenje_id where us.uplata_id = u.id and us.domacinstvo_id = ${id}) as za,
      (select sum(iznos) from uplata_stavke where uplata_id = u.id and domacinstvo_id = ${id}) as iznos, (select array_agg(pr.id) from prilozi pr where pr.uplata_id = u.id) as prilozi
      from uplate u left join racuni r on r.id = u.racun_id left join korisnici k on k.id = u.korisnik_id where exists (select 1 from uplata_stavke s where s.uplata_id = u.id and s.domacinstvo_id = ${id}) order by u.datum desc nulls last, u.id desc`,
    tx`select * from posebni_iznosi where domacinstvo_id = ${id} order by od_godine`,
    tx`select * from provjere where domacinstvo_id = ${id} and not rijeseno order by id`,
    tx`select h.*, k.ime from historija h left join korisnici k on k.id = h.korisnik_id where h.tabela = 'domacinstva' and h.zapis_id = ${String(id)} order by h.id desc limit 30`,
    tx`select t.*, v.naziv as vrsta, n.naziv as namjena from transakcije t join vrste v on v.id = t.vrsta_id join namjene n on n.id = t.namjena_id where t.domacinstvo_id = ${id} and t.uplata_id is null and not t.stornirana order by t.datum desc`,
  ]);
  return { d, clanovi, zaduzenja, uplate, posebni, provjere, historija, ostalo };
}
/** Brza pretraga za unos: porodice sa svim neplaćenim godinama. */
export async function nadjiPorodice(tx: Tx, q: string, n = 12) {
  if (!rijeci(q).length) return [];
  return tx`select d.id, d.redni_broj, d.prezime, d.otac, d.supruga, d.ime, d.nadimak, d.status, p.naziv as podruznica, coalesce((select sum(dug) from v_zaduzenja v where v.domacinstvo_id = d.id and v.godina <= extract(year from now())),0) as dug
    from domacinstva d join podruznice p on p.id = d.podruznica_id where true ${trazi(tx, q)} order by (d.status = 'aktivan') desc, (norm(d.prezime) like ${norm(q).split(' ')[0].replace(/[\\%_]/g, '') + '%'}) desc, d.prezime collate "bs-x-icu", d.ime collate "bs-x-icu" limit ${n}`;
}
export async function godineZaUplatu(tx: Tx, id: number, ova: number, iznosZa: (g: number) => ReturnType<Tx>) {
  const ima = await tx`select godina, iznos, uplaceno, stanje, dug, visak from v_zaduzenja where domacinstvo_id = ${id} order by godina`;
  const g = new Map(ima.map((z) => [z.godina as number, z]));
  const out: { godina: number; iznos: number | null; uplaceno: number; stanje: string; dug: number }[] = ima.map((z) => ({ ...z } as never));
  for (let i = ova; i <= ova + 3; i++) if (!g.has(i)) { const [r] = await tx`select ${iznosZa(i)} as iznos`; out.push({ godina: i, iznos: r.iznos, uplaceno: 0, stanje: 'neplaceno', dug: r.iznos }); }
  return out.sort((a, b) => a.godina - b.godina);
}
export async function listaNovca(tx: Tx, f: FNovac, sve = false) {
  const w = tx`from transakcije t join vrste v on v.id = t.vrsta_id join namjene n on n.id = t.namjena_id join racuni r on r.id = t.racun_id left join uplate u on u.id = t.uplata_id left join podruznice p on p.id = t.podruznica_id
    where ${f.ceka ? tx`t.status = 'ceka'` : tx`t.datum between ${f.od} and ${f.do}`} ${f.storno ? tx`` : tx`and not t.stornirana`} ${f.smjer ? tx`and t.smjer = ${f.smjer}` : tx``} ${f.vrsta ? tx`and t.vrsta_id = ${f.vrsta}` : tx``}
    ${f.namjena ? tx`and t.namjena_id = ${f.namjena}` : tx``} ${f.racun ? tx`and t.racun_id = ${f.racun}` : tx``}
    ${f.prilog === 'ne' ? tx`and not exists (select 1 from prilozi x where x.transakcija_id = t.id or x.uplata_id = t.uplata_id)` : tx``}
    ${rijeci(f.q).reduce((a, r) => tx`${a} and norm(t.naziv||' '||t.opis||' '||t.prilika||' '||v.naziv||' '||coalesce(u.broj,'')) like ${like(r)}`, tx``)}`;
  const [redovi, [z]] = await Promise.all([
    tx`select t.*, v.naziv as vrsta, v.grupa, v.kljuc as vrsta_kljuc, n.naziv as namjena, r.naziv as racun, u.broj, p.naziv as podruznica, (select array_agg(x.id) from prilozi x where x.transakcija_id = t.id or x.uplata_id = t.uplata_id) as prilozi ${w} order by t.datum desc, t.id desc ${sve ? tx`limit 10000` : tx`limit ${f.po} offset ${(f.str - 1) * f.po}`}`,
    tx`select count(*)::int as ukupno, coalesce(sum(t.iznos) filter (where t.smjer = 'ulaz' and not t.stornirana),0) as ulaz, coalesce(sum(t.iznos) filter (where t.smjer = 'izlaz' and not t.stornirana),0) as izlaz ${w}`,
  ]);
  return { redovi: redovi as unknown as Record<string, any>[], zbir: z as { ukupno: number; ulaz: number; izlaz: number } }; // eslint-disable-line
}
export async function postavke(tx: Tx) { return Object.fromEntries((await tx`select * from postavke`).map((r) => [r.kljuc, r.vrijednost])) as Record<string, string>; }
