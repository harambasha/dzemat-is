import { redirect } from 'next/navigation';
import { korisnik } from '@/lib/auth';
import { baza } from '@/lib/db';
import { postavke } from '@/lib/poslovi/upiti';
import { Prijava } from '@/components/prijava';
import { UlazOkvir } from '@/components/ulaz-okvir';
export const metadata = { title: 'Prijava' };
export default async function Str() {
  if (await korisnik()) redirect('/');
  if (!(await baza()`select 1 from korisnici limit 1`).length) redirect('/pocetak');
  return <UlazOkvir naslov={(await postavke(baza())).naziv_dzemata}><Prijava vrsta="prijava" /><p className="sitno">Zaboravljena lozinka? Administrator vam šalje novi link.</p></UlazOkvir>;
}
