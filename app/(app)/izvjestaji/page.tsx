import Link from 'next/link';
import { trazi } from '@/lib/auth';
import { IZVJESTAJI } from '@/lib/poslovi/izvjestaji';
import { Ikona } from '@/components/ikone';
import { Dio, Traka } from '@/components/ui';
export const metadata = { title: 'Izvještaji' };
export default async function Str() { await trazi(); return <><Traka naslov="Izvještaji" /><div className="sadrzaj"><div className="dva">{['Vazife', 'Finansije'].map((g) => <Dio key={g} naslov={g}><div className="redovi">{Object.entries(IZVJESTAJI).filter(([, x]) => x.grupa === g).map(([k, x]) => <Link key={k} href={`/izvjestaji/${k}`} className="stavka"><div className="t"><b>{x.naziv}</b><small>{x.opis}</small></div><Ikona n="desno" v={20} /></Link>)}</div></Dio>)}</div></div></>; }
