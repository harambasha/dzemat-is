import type { Tx } from '../db';
import { Greska } from '../greska';
import { STATUSI, danas, ovaGodina, punoIme } from '../format';

export async function zapisi(tx: Tx, k: number | null, radnja: string, tabela: string, id: number | string | null, opis: string, staro: unknown = null, novo: unknown = null) {
  await tx`insert into historija (korisnik_id, radnja, tabela, zapis_id, opis, staro, novo)
    values (${k}, ${radnja}, ${tabela}, ${id == null ? null : String(id)}, ${opis}, ${staro == null ? null : tx.json(staro as never)}, ${novo == null ? null : tx.json(novo as never)})`;
}
/** Iznos vazife porodice za godinu: poseban iznos, pa iznos godine, pa zadnji poznati. */
export const iznosSql = (tx: Tx, dom: ReturnType<Tx['unsafe']> | unknown, godina: number) => tx`coalesce(
  (select p.iznos from posebni_iznosi p where p.domacinstvo_id = ${dom as never} and p.od_godine <= ${godina} and (p.do_godine is null or p.do_godine >= ${godina}) order by p.od_godine desc, p.id desc limit 1),
  (select i.iznos from iznosi_po_godini i order by (i.godina <= ${godina}) desc, abs(i.godina - ${godina}) limit 1))`;

export async function osigurajZaduzenje(tx: Tx, dom: number, godina: number) {
  if (!Number.isInteger(godina) || godina < 1990 || godina > ovaGodina() + 10) throw new Greska('Godina nije ispravna.');
  await tx`insert into zaduzenja (domacinstvo_id, godina, iznos) values (${dom}, ${godina}, ${iznosSql(tx, dom, godina)}) on conflict do nothing`;
  const [z] = await tx`select * from v_zaduzenja where domacinstvo_id = ${dom} and godina = ${godina}`;
  return z as { id: number; iznos: number | null; uplaceno: number; visak: number; stanje: string; dug: number; izvor: string };
}
export type PodaciPorodice = { podruznica_id: number; prezime: string; otac?: string; supruga?: boolean; ime: string; nadimak?: string; telefon?: string; adresa?: string; napomena?: string };

export async function dodajPorodicu(tx: Tx, k: number, p: PodaciPorodice, bezZaduzenja = false) {
  if (!p.prezime?.trim() || !p.ime?.trim()) throw new Greska('Upišite prezime i ime.');
  await tx`select id from podruznice where id = ${p.podruznica_id} for update`;
  const [d] = await tx`insert into domacinstva (podruznica_id, redni_broj, prezime, otac, supruga, ime, nadimak, telefon, adresa, napomena, status_od)
    values (${p.podruznica_id}, (select coalesce(max(redni_broj),0)+1 from domacinstva where podruznica_id=${p.podruznica_id}), ${p.prezime.trim().toUpperCase()}, ${(p.otac ?? '').trim().toUpperCase()}, ${!!p.supruga},
      ${p.ime.trim().toUpperCase()}, ${p.nadimak?.trim() ?? ''}, ${p.telefon?.trim() ?? ''}, ${p.adresa?.trim() ?? ''}, ${p.napomena?.trim() ?? ''}, ${danas()}) returning *`;
  if (!bezZaduzenja) await osigurajZaduzenje(tx, d.id, ovaGodina());
  await zapisi(tx, k, 'dodano', 'domacinstva', d.id, `Nova porodica ${punoIme(d as never)}`);
  return d.id as number;
}
const POLJA = ['podruznica_id', 'prezime', 'otac', 'supruga', 'ime', 'nadimak', 'telefon', 'adresa', 'napomena', 'status', 'redni_broj'] as const;

export async function izmijeniPorodicu(tx: Tx, k: number, id: number, promjene: Record<string, unknown>, verzija?: number) {
  const [s] = await tx`select * from domacinstva where id = ${id} for update`;
  if (!s) throw new Greska('Porodica ne postoji.');
  if (verzija != null && s.verzija !== verzija) throw new Greska('Neko je u međuvremenu izmijenio ovu porodicu. Osvježite stranicu pa pokušajte ponovo.');
  const n: Record<string, unknown> = {}, staro: Record<string, unknown> = {};
  for (const p of POLJA) if (p in promjene) {
    let v = promjene[p];
    if (typeof v === 'string') v = ['prezime', 'otac', 'ime'].includes(p) ? v.trim().toUpperCase() : v.trim();
    if ((p === 'prezime' || p === 'ime') && !v) throw new Greska('Prezime i ime ne mogu biti prazni.');
    if (p === 'status' && !(String(v) in STATUSI)) throw new Greska('Nepoznat status.');
    if (v !== s[p]) { n[p] = v; staro[p] = s[p]; }
  }
  if (!Object.keys(n).length) return staro;
  if ('status' in n) n.status_od = danas();
  if ('podruznica_id' in n && !('redni_broj' in n)) {
    const [r] = await tx`select coalesce(max(redni_broj),0)+1 as n from domacinstva where podruznica_id = ${n.podruznica_id as number}`;
    n.redni_broj = r.n; staro.redni_broj = s.redni_broj;
  }
  await tx`update domacinstva set ${tx(n as never)}, verzija = verzija + 1, izmijenjen = now() where id = ${id}`;
  if (n.status === 'aktivan') await osigurajZaduzenje(tx, id, ovaGodina());
  await zapisi(tx, k, 'izmijenjeno', 'domacinstva', id, punoIme({ ...s, ...n } as never), staro, n);
  return staro;
}
/** Drugi član preuzima vazifu: porodica, uplate i dug ostaju isti. */
export async function promijeniNosioca(tx: Tx, k: number, id: number, p: { prezime: string; otac: string; supruga: boolean; ime: string; razlog: string }) {
  const [s] = await tx`select * from domacinstva where id = ${id} for update`;
  if (!s) throw new Greska('Porodica ne postoji.');
  if (!p.prezime.trim() || !p.ime.trim()) throw new Greska('Upišite prezime i ime novog nosioca.');
  const stari = punoIme(s as never);
  await tx`update domacinstva set prezime=${p.prezime.trim().toUpperCase()}, otac=${p.otac.trim().toUpperCase()}, supruga=${p.supruga}, ime=${p.ime.trim().toUpperCase()},
    raniji = trim(both ' ' from raniji || ' ' || ${stari}), verzija = verzija+1, izmijenjen = now() where id = ${id}`;
  await tx`delete from clanovi where domacinstvo_id = ${id} and norm(prezime||' '||ime) = norm(${p.prezime.trim() + ' ' + p.ime.trim()})`;
  await zapisi(tx, k, 'novi nosilac', 'domacinstva', id, `${stari} → ${punoIme({ ...p, prezime: p.prezime.toUpperCase(), otac: p.otac.toUpperCase(), ime: p.ime.toUpperCase() })}${p.razlog ? ' · ' + p.razlog : ''}`);
}
export async function postaviPosebanIznos(tx: Tx, k: number, dom: number, iznos: number | null, od: number, doG: number | null, razlog: string) {
  if (iznos != null && !(iznos >= 0)) throw new Greska('Iznos nije ispravan.');
  if (doG != null && doG < od) throw new Greska('Godina „do“ je prije godine „od“.');
  if (iznos == null) await tx`delete from posebni_iznosi where domacinstvo_id = ${dom}`;
  else {
    await tx`delete from posebni_iznosi where domacinstvo_id = ${dom} and od_godine = ${od}`;
    await tx`insert into posebni_iznosi (domacinstvo_id, iznos, od_godine, do_godine, razlog) values (${dom}, ${iznos}, ${od}, ${doG}, ${razlog})`;
  }
  const z = await tx`select id, godina from v_zaduzenja where domacinstvo_id = ${dom} and iznos is not null and stanje in ('neplaceno','djelimicno') and godina >= ${od}`;
  for (const r of z) await tx`update zaduzenja set iznos = ${iznosSql(tx, dom, r.godina)} where id = ${r.id}`;
  await zapisi(tx, k, 'poseban iznos', 'domacinstva', dom, iznos == null ? 'Poseban iznos uklonjen' : `${iznos} KM od ${od}.${doG ? ` do ${doG}.` : ''} ${razlog}`);
}
export async function pregledPromjeneIznosa(tx: Tx, godina: number, iznos: number) {
  const [r] = await tx`select count(*)::int as porodica, coalesce(sum(greatest(${iznos}::numeric - uplaceno, 0)),0) as novi_dug from v_zaduzenja z join domacinstva d on d.id=z.domacinstvo_id
    where z.godina = ${godina} and z.iznos is not null and z.stanje in ('neplaceno','djelimicno') and d.status='aktivan'
      and not exists (select 1 from posebni_iznosi p where p.domacinstvo_id=d.id and p.od_godine<=${godina} and (p.do_godine is null or p.do_godine>=${godina}))`;
  return r as { porodica: number; novi_dug: number };
}
export async function postaviIznosGodine(tx: Tx, k: number, godina: number, iznos: number) {
  if (!Number.isInteger(godina) || godina < 1990 || godina > 2100) throw new Greska('Godina nije ispravna.');
  if (!(iznos >= 0)) throw new Greska('Iznos nije ispravan.');
  const [s] = await tx`select iznos from iznosi_po_godini where godina = ${godina}`;
  await tx`insert into iznosi_po_godini values (${godina}, ${iznos}) on conflict (godina) do update set iznos = excluded.iznos`;
  await tx`update zaduzenja z set iznos = ${iznos} from v_zaduzenja v where v.id = z.id and z.godina = ${godina} and z.iznos is not null and v.stanje in ('neplaceno','djelimicno')
    and not exists (select 1 from posebni_iznosi p where p.domacinstvo_id=z.domacinstvo_id and p.od_godine<=${godina} and (p.do_godine is null or p.do_godine>=${godina}))`;
  await zapisi(tx, k, 'iznos vazife', 'iznosi_po_godini', godina, `Vazifa za ${godina}. je ${iznos} KM`, s ?? null, { iznos });
}
/** Otvara godinu: svaka aktivna porodica dobija jedno zaduženje. Može se ponoviti. */
export async function otvoriGodinu(tx: Tx, k: number | null, godina: number) {
  await tx`insert into iznosi_po_godini select ${godina}, iznos from iznosi_po_godini order by (godina <= ${godina}) desc, abs(godina - ${godina}) limit 1 on conflict do nothing`;
  const r = await tx`insert into zaduzenja (domacinstvo_id, godina, iznos) select d.id, ${godina}, ${iznosSql(tx, tx`d.id`, godina)} from domacinstva d where d.status = 'aktivan' on conflict do nothing`;
  if (r.count) await zapisi(tx, k, 'otvorena godina', 'zaduzenja', godina, `Otvorena ${godina}. godina: ${r.count} novih zaduženja`);
  return r.count;
}
export async function otpisi(tx: Tx, k: number, zid: number, otpisano: boolean, razlog: string) {
  if (otpisano && !razlog.trim()) throw new Greska('Upišite kratak razlog otpisa.');
  const [z] = await tx`update zaduzenja set otpisano = ${otpisano}, razlog_otpisa = ${otpisano ? razlog.trim() : ''} where id = ${zid} returning *`;
  if (!z) throw new Greska('Zaduženje ne postoji.');
  await zapisi(tx, k, otpisano ? 'otpisan dug' : 'vraćen otpis', 'domacinstva', z.domacinstvo_id, `${z.godina}. godina ${razlog}`);
}
export async function postaviIznosZaduzenja(tx: Tx, k: number, zid: number, iznos: number) {
  if (!(iznos >= 0)) throw new Greska('Iznos nije ispravan.');
  const [z] = await tx`update zaduzenja set iznos = ${iznos} where id = ${zid} returning *`;
  if (!z) throw new Greska('Zaduženje ne postoji.');
  await zapisi(tx, k, 'iznos zaduženja', 'domacinstva', z.domacinstvo_id, `${z.godina}. godina: ${iznos} KM`);
}
/** Spaja dvostruki upis. Ništa se ne gubi: višak ide na ekran Za provjeru. */
export async function spojiPorodice(tx: Tx, k: number, ostaje: number, nestaje: number) {
  if (ostaje === nestaje) throw new Greska('Izaberite dvije različite porodice.');
  const par = await tx`select * from domacinstva where id in ${tx([ostaje, nestaje])} order by id for update`;
  const a = par.find((x) => x.id === ostaje), b = par.find((x) => x.id === nestaje);
  if (!a || !b) throw new Greska('Porodica ne postoji.');
  for (const z of await tx`select * from zaduzenja where domacinstvo_id = ${nestaje}`) {
    const [c] = await tx`select * from v_zaduzenja where domacinstvo_id = ${ostaje} and godina = ${z.godina}`;
    if (!c) { await tx`update zaduzenja set domacinstvo_id = ${ostaje} where id = ${z.id}`; continue; }
    if (c.stanje === 'placeno') {
      const v = await tx`update uplata_stavke us set vrsta = 'nerasporedjeno' from uplate u where u.id = us.uplata_id and us.zaduzenje_id = ${z.id} and us.vrsta='vazifa' and not u.stornirana returning us.iznos`;
      const suma = v.reduce((s, x) => s + Number(x.iznos), 0);
      if (suma > 0) await tx`insert into provjere (domacinstvo_id, vrsta, godina, iznos, opis) values (${ostaje}, 'visak', ${z.godina}, ${suma}, 'Plaćeno na oba upisa prije spajanja')`;
    } else if (z.oznaceno_placeno) await tx`update zaduzenja set oznaceno_placeno = true where id = ${c.id}`;
    await tx`update uplata_stavke set zaduzenje_id = ${c.id} where zaduzenje_id = ${z.id}`;
    await tx`delete from zaduzenja where id = ${z.id}`;
  }
  await tx`update uplata_stavke set domacinstvo_id = ${ostaje} where domacinstvo_id = ${nestaje}`;
  await tx`update transakcije set domacinstvo_id = ${ostaje} where domacinstvo_id = ${nestaje}`;
  await tx`update clanovi set domacinstvo_id = ${ostaje} where domacinstvo_id = ${nestaje}`;
  await tx`update provjere set domacinstvo_id = ${ostaje} where domacinstvo_id = ${nestaje} and vrsta <> 'moguci_dupli'`;
  await tx`update domacinstva set raniji = trim(raniji || ' ' || ${punoIme(b as never)} || ' ' || ${b.raniji}),
    napomena = trim(napomena || ${b.napomena ? '\n' + b.napomena : ''}), nadimak = coalesce(nullif(nadimak,''), ${b.nadimak}), telefon = coalesce(nullif(telefon,''), ${b.telefon}), verzija = verzija+1 where id = ${ostaje}`;
  const grupe = (await tx`select distinct grupa from provjere where domacinstvo_id in ${tx([ostaje, nestaje])} and vrsta='moguci_dupli'`).map((g) => g.grupa);
  await tx`delete from domacinstva where id = ${nestaje}`;
  for (const g of grupe) await tx`update provjere set rijeseno = true, rjesenje = 'spojeno', korisnik_id = ${k}, vrijeme = now() where grupa = ${g} and (select count(*) from provjere where grupa = ${g}) = 1`;
  await zapisi(tx, k, 'spojeno', 'domacinstva', ostaje, `${punoIme(b as never)} (br. ${b.redni_broj}) spojen u ${punoIme(a as never)} (br. ${a.redni_broj})`, b);
}
