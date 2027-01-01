import { baza } from '@/lib/db';
import { hash } from '@/lib/lozinka';
import { Prijava } from '@/components/prijava';
import { UlazOkvir } from '@/components/ulaz-okvir';
export const metadata = { title: 'Nova lozinka' };
export default async function Str({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, [k] = await baza()`select ime, email from korisnici where poziv_hash = ${hash(token)} and poziv_do > now() and aktivan`;
  return k ? <UlazOkvir naslov={`Selam, ${k.ime}`} opis={`Postavite lozinku za ${k.email}`}><Prijava vrsta="lozinka" token={token} /></UlazOkvir> : <UlazOkvir naslov="Link više ne važi"><p>Zatražite novi link od administratora.</p></UlazOkvir>;
}
