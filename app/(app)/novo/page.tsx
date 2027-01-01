import Link from 'next/link';
import { trazi } from '@/lib/auth';
import { Ikona } from '@/components/ikone';
import { Traka } from '@/components/ui';
export const metadata = { title: 'Novi unos' };
const S = [['/uplata', 'Uplata vazife', 'Jedna ili više godina, jedna ili više porodica', 'ok', ''], ['/unos?vrsta=sergija', 'Sergija', 'Džuma, bajram, mevlud i druge prilike', 'sergija', 'ser'], ['/unos?smjer=ulaz', 'Drugi ulaz', 'Dobrovoljna uplata, akcija, održavanje', 'ulaz', ''], ['/unos?smjer=izlaz', 'Trošak', 'Stalni, iznenadni ili za akciju', 'izlaz', 'izl'], ['/clanovi/nova', 'Nova porodica', 'Dodaj jednu ili zalijepi više redova', 'clanovi', '']];
export default async function Str() { await trazi('unos'); return <><Traka naslov="Novi unos" /><div className="sadrzaj"><div className="unosi">{S.map(([h, t, o, i, k]) => <Link key={h} href={h} className={k}><span><Ikona n={i} v={26} /></span><div><b>{t}</b><small>{o}</small></div></Link>)}</div></div></>; }
