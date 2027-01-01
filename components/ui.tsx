import Link from 'next/link';
import type { ReactNode } from 'react';
import { STANJA, STATUSI, km } from '@/lib/format';
import { Ikona } from './ikone';
export function Traka({ naslov, nazad, desno, pod }: { naslov: string; nazad?: string; desno?: ReactNode; pod?: ReactNode }) {
  return <header className="traka">{nazad ? <Link href={nazad} className="nazad" aria-label="Nazad"><Ikona n="nazad" /></Link> : null}<div><h1>{naslov}</h1>{pod && <p>{pod}</p>}</div>{desno && <div className="traka-d">{desno}</div>}</header>;
}
export const Stanje = ({ s }: { s: string | null }) => s ? <span className={'znacka ' + s}>{STANJA[s]}</span> : <span className="znacka">nije zaduženo</span>;
export const Status = ({ s }: { s: string }) => s === 'aktivan' ? null : <span className="znacka">{STATUSI[s]}</span>;
export const Prazno = ({ t, children }: { t: string; children?: ReactNode }) => <div className="prazno"><p>{t}</p>{children}</div>;
export const Brojka = ({ o, v, boja }: { o: string; v: ReactNode; boja?: string }) => <div className={'brojka ' + (boja ?? '')}><small>{o}</small><b>{v}</b></div>;
export const Napredak = ({ a, b, t }: { a: number; b: number; t: string }) => { const p = b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0; return <div className="napredak" role="img" aria-label={`${t}: ${p} posto`}><i style={{ width: p + '%' }} /></div>; };
export const Km = ({ v }: { v: number }) => <span className="km">{km(v)}</span>;
export const Dio = ({ naslov, desno, children }: { naslov?: string; desno?: ReactNode; children: ReactNode }) => <section className="dio">{naslov && <div className="dio-g"><h2>{naslov}</h2>{desno}</div>}{children}</section>;
export function Strane({ str, po, ukupno, href }: { str: number; po: number; ukupno: number; href: (s: number, po?: number) => string }) {
  const n = Math.max(1, Math.ceil(ukupno / po)); if (n < 2) return null;
  return <nav className="strane" aria-label="Stranice">{str > 1 ? <Link className="dugme" href={href(str - 1)}>Prethodna</Link> : <span />}<span>{(str - 1) * po + 1}–{Math.min(ukupno, str * po)} od {ukupno}</span>{str < n ? <Link className="dugme" href={href(str + 1)}>Sljedeća</Link> : <span />}</nav>;
}
