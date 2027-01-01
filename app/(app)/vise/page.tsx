import Link from 'next/link';
import { smije, trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import { Ikona } from '@/components/ikone';
import { Lozinka, Odjava } from '@/components/odjava';
import { Traka } from '@/components/ui';
export const metadata = { title: 'Više' };
export default async function Str() {
  const k = await trazi(), [n] = await baza()`select count(*)::int as n from provjere where not rijeseno`;
  const S = ([['/izvjestaji', 'Izvještaji', 'PDF, Excel, WhatsApp i Viber', 'izvjestaj', true], ['/provjera', 'Za provjeru', n.n ? `${n.n} stavki sa papira` : 'Sve je riješeno', 'provjera', smije(k, 'unos')], ['/postavke', 'Postavke', 'Iznosi, korisnici, računi, uvoz', 'postavke', smije(k, 'admin')]] as const).filter((x) => x[4]);
  return <><Traka naslov="Više" /><div className="sadrzaj uzak"><div className="redovi">{S.map(([h, t, o, i]) => <Link key={h} href={h} className="stavka"><Ikona n={i} /><div className="t"><b>{t}</b><small>{o}</small></div><Ikona n="desno" v={20} /></Link>)}</div><div className="redovi"><div className="stavka"><Ikona n="clanovi" /><div className="t"><b>{k.ime}</b><small>{k.email}</small></div></div><Lozinka /><Odjava /></div><div className="redovi"><Link href="/instaliraj" className="stavka"><Ikona n="ulaz" /><div className="t"><b>Instaliraj na telefon</b><small>Link možete poslati i drugima</small></div><Ikona n="desno" v={20} /></Link></div></div></>;
}
