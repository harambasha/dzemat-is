import type { Tx } from '../db';
import { Greska } from '../greska';
import { km, zaokruzi } from '../format';
import { osigurajZaduzenje, zapisi } from './porodice';

export const VRSTE_PROVJERA: Record<string, string> = {
  stari_dug_bez_iznosa: 'Stari dug bez iznosa', visak: 'Plaćeno više od vazife', moguci_dupli: 'Mogući dupli upis',
  nejasan_zapis: 'Nejasan rukopis ili oznaka', nejasna_uplata: 'Upisano bez žute oznake', nedostaje_iznos: 'Plaćeno, bez iznosa',
};
async function rijesi(tx: Tx, k: number, id: number, r: string) { await tx`update provjere set rijeseno = true, rjesenje = ${r}, korisnik_id = ${k}, vrijeme = now() where id = ${id}`; }

export type Odluka = 'sljedeca' | 'dobrovoljno' | 'pogresno' | 'iznos' | 'placeno' | 'nije' | 'otpis' | 'potvrdi';
/** Rješava jednu ili više stavki istom odlukom. Vraća broj riješenih. */
export async function rijesiProvjere(tx: Tx, k: number, ids: number[], odluka: Odluka, iznos?: number) {
  const p = await tx`select * from provjere where id in ${tx(ids)} and not rijeseno order by id for update`;
  for (const s of p) {
    if (odluka === 'potvrdi') { await rijesi(tx, k, s.id, 'potvrđeno'); continue; }
    if (s.vrsta === 'visak') {
      const st = await tx`select us.* from uplata_stavke us join zaduzenja z on z.id = us.zaduzenje_id join uplate u on u.id = us.uplata_id where z.domacinstvo_id = ${s.domacinstvo_id} and z.godina = ${s.godina} and us.vrsta = 'nerasporedjeno' and not u.stornirana`;
      if (odluka === 'sljedeca') {
        for (const x of st) {
          let ost = Number(x.iznos), g = s.godina + 1, prvi = true;
          while (ost > 0.004) {
            const z = await osigurajZaduzenje(tx, s.domacinstvo_id, g);
            const d = z.iznos == null ? ost : Math.min(ost, z.dug);
            if (d > 0) {
              if (prvi) await tx`update uplata_stavke set vrsta = 'vazifa', zaduzenje_id = ${z.id}, iznos = ${d} where id = ${x.id}`;
              else await tx`insert into uplata_stavke (uplata_id, domacinstvo_id, vrsta, zaduzenje_id, iznos) values (${x.uplata_id}, ${s.domacinstvo_id}, 'vazifa', ${z.id}, ${d})`;
              prvi = false; ost = zaokruzi(ost - d);
            }
            g++;
          }
        }
      } else if (odluka === 'dobrovoljno') for (const x of st) await tx`update uplata_stavke set vrsta = 'dobrovoljno', zaduzenje_id = null where id = ${x.id}`;
      else if (odluka === 'pogresno') for (const x of st) { await tx`delete from uplata_stavke where id = ${x.id}`; await tx`update uplate set ukupno = ukupno - ${x.iznos} where id = ${x.uplata_id}`; }
      else throw new Greska('Izaberite šta je višak.');
      await rijesi(tx, k, s.id, { sljedeca: 'za sljedeću godinu', dobrovoljno: 'dobrovoljna uplata', pogresno: 'pogrešan iznos' }[odluka as 'sljedeca']);
    } else if (s.vrsta === 'stari_dug_bez_iznosa') {
      const z = await tx`select id, godina from zaduzenja where domacinstvo_id = ${s.domacinstvo_id} and iznos is null and not oznaceno_placeno and not otpisano`;
      if (odluka === 'iznos') { if (!(Number(iznos) > 0)) throw new Greska('Upišite iznos po godini.'); for (const x of z) await tx`update zaduzenja set iznos = ${iznos!} where id = ${x.id}`; await rijesi(tx, k, s.id, `${km(iznos)} po godini`); }
      else if (odluka === 'placeno') { for (const x of z) await tx`update zaduzenja set oznaceno_placeno = true where id = ${x.id}`; await rijesi(tx, k, s.id, 'plaćeno'); }
      else if (odluka === 'otpis') { for (const x of z) await tx`update zaduzenja set otpisano = true, razlog_otpisa = 'Otpisano pri sređivanju' where id = ${x.id}`; await rijesi(tx, k, s.id, 'otpisano'); }
      else throw new Greska('Izaberite šta je s dugom.');
    } else if (s.vrsta === 'nejasna_uplata') {
      if (odluka === 'placeno') {
        const z = await osigurajZaduzenje(tx, s.domacinstvo_id, s.godina);
        if (z.dug > 0) { const [u] = await tx`insert into uplate (ukupno, izvor, korisnik_id, platio) values (${z.dug}, 'uvoz', ${k}, 'Sa papirnog spiska') returning id`; await tx`insert into uplata_stavke (uplata_id, domacinstvo_id, vrsta, zaduzenje_id, iznos) values (${u.id}, ${s.domacinstvo_id}, 'vazifa', ${z.id}, ${z.dug})`; }
        await rijesi(tx, k, s.id, 'plaćeno');
      } else if (odluka === 'nije') await rijesi(tx, k, s.id, 'nije plaćeno'); else throw new Greska('Izaberite plaćeno ili nije.');
    } else if (s.vrsta === 'nedostaje_iznos') {
      const [z] = await tx`select * from zaduzenja where domacinstvo_id = ${s.domacinstvo_id} and godina = ${s.godina}`;
      if (odluka === 'iznos') {
        if (!(Number(iznos) > 0)) throw new Greska('Upišite iznos.');
        const v = Math.min(iznos!, Number(z.iznos ?? iznos)), n = zaokruzi(iznos! - v);
        const [u] = await tx`insert into uplate (ukupno, izvor, korisnik_id, platio) values (${iznos!}, 'uvoz', ${k}, 'Sa papirnog spiska') returning id`;
        await tx`insert into uplata_stavke (uplata_id, domacinstvo_id, vrsta, zaduzenje_id, iznos) values (${u.id}, ${s.domacinstvo_id}, 'vazifa', ${z.id}, ${v})`;
        if (n > 0) { await tx`insert into uplata_stavke (uplata_id, domacinstvo_id, vrsta, zaduzenje_id, iznos) values (${u.id}, ${s.domacinstvo_id}, 'nerasporedjeno', ${z.id}, ${n})`; await tx`insert into provjere (domacinstvo_id, vrsta, godina, iznos, opis, fotografija) values (${s.domacinstvo_id}, 'visak', ${s.godina}, ${n}, 'Plaćeno više od vazife', ${s.fotografija})`; }
        await tx`update zaduzenja set oznaceno_placeno = false where id = ${z.id}`;
        await rijesi(tx, k, s.id, km(iznos));
      } else if (odluka === 'nije') { await tx`update zaduzenja set oznaceno_placeno = false where id = ${z.id}`; await rijesi(tx, k, s.id, 'nije plaćeno'); } else throw new Greska('Upišite iznos.');
    } else if (s.vrsta === 'moguci_dupli') throw new Greska('Duple upise spojite ili potvrdite da su različite porodice.');
    else throw new Greska('Nepoznata odluka.');
  }
  if (p.length) await zapisi(tx, k, 'provjera', 'provjere', null, `Riješeno ${p.length}: ${VRSTE_PROVJERA[p[0].vrsta]} · ${odluka}`);
  return p.length;
}
