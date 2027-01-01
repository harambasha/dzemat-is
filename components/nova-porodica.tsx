'use client';
import { useRouter } from 'next/navigation';
import { dodajIzTabele, dodajPorodicu } from '@/app/akcije';
import { PoljaPorodice } from './clanovi';
import { Obrazac } from './osnova';
export function NovaPorodica({ podruznice, pod }: { podruznice: { id: number; naziv: string }[]; pod: string }) {
  const r = useRouter();
  return <><div className="kartica"><Obrazac polja={PoljaPorodice(podruznice)} pocetno={{ podruznica_id: pod }} radnja={dodajPorodicu} gotovo={(id) => r.replace(`/clanovi/${id}`)} dugme="Dodaj porodicu" poruka="Porodica je dodana." /></div>
    <details className="kartica"><summary>Zalijepi više porodica iz Excela</summary><p className="sitno">Kolone redom: prezime, ime oca, ime, telefon, napomena.</p><Obrazac<number> polja={[PoljaPorodice(podruznice)[0], { n: 'tekst', oznaka: 'Redovi', tip: 'dugo', obavezno: true }]} radnja={(o) => dodajIzTabele(Number(o.podruznica_id), String(o.tekst))} gotovo={() => r.replace('/clanovi')} dugme="Dodaj sve" poruka="Porodice su dodane." /></details></>;
}
