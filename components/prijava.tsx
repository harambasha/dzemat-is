'use client';
import { useRouter } from 'next/navigation';
import { pocetak, postaviLozinku, prijava } from '@/app/akcije';
import { Obavijesti, Obrazac } from './osnova';
export function Prijava({ vrsta, token }: { vrsta: 'prijava' | 'pocetak' | 'lozinka'; token?: string }) {
  const r = useRouter(), dalje = () => { r.replace('/'); r.refresh(); };
  const loz = { n: 'lozinka', oznaka: 'Lozinka', tip: 'password' as const, obavezno: true };
  return <Obavijesti>{vrsta === 'prijava' ? <Obrazac polja={[{ n: 'email', oznaka: 'Email', tip: 'email', obavezno: true, ac: 'username' }, { ...loz, ac: 'current-password' }]} radnja={prijava} gotovo={dalje} dugme="Prijavi se" poruka="" />
    : vrsta === 'lozinka' ? <Obrazac polja={[{ ...loz, oznaka: 'Nova lozinka', ac: 'new-password', pomoc: 'Najmanje 10 znakova' }]} radnja={(o) => postaviLozinku(token!, String(o.lozinka))} gotovo={dalje} dugme="Sačuvaj i uđi" poruka="" />
      : <Obrazac polja={[{ n: 'naziv', oznaka: 'Naziv džemata', obavezno: true }, { n: 'ime', oznaka: 'Vaše ime i prezime', obavezno: true, ac: 'name' }, { n: 'email', oznaka: 'Email', tip: 'email', obavezno: true, ac: 'username' }, { ...loz, ac: 'new-password', pomoc: 'Najmanje 10 znakova' }, { n: 'kljuc', oznaka: 'Ključ za postavljanje', tip: 'password', obavezno: true, pomoc: 'Vrijednost SETUP_KEY iz Vercela' }]} radnja={pocetak} gotovo={dalje} dugme="Napravi administratora" poruka="" />}</Obavijesti>;
}
