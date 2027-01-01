'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Ikona, Znak } from './ikone';
const ST = [['/', 'Početna', 'pocetna'], ['/clanovi', 'Članovi', 'clanovi'], ['/novo', 'Novi unos', 'plus'], ['/finansije', 'Finansije', 'novac'], ['/vise', 'Više', 'vise']] as const;
const VISE = [['/izvjestaji', 'Izvještaji', 'izvjestaj'], ['/provjera', 'Za provjeru', 'provjera'], ['/postavke', 'Postavke', 'postavke']] as const;
export function Navigacija({ naziv, unos, admin, provjera }: { naziv: string; unos: boolean; admin: boolean; provjera: number }) {
  const p = usePathname();
  const tu = (h: string) => h === '/' ? p === '/' : p.startsWith(h) || (h === '/novo' && /^\/(uplata|unos|sergija)/.test(p)) || (h === '/finansije' && p.startsWith('/promet')) ;
  const uVise = VISE.some(([h]) => p.startsWith(h));
  return <nav className="nav" aria-label="Glavna navigacija"><div className="nav-znak"><Znak v={38} /><b>{naziv}</b></div>
    {ST.filter(([h]) => unos || h !== '/novo').map(([h, t, i]) => <Link key={h} href={h} className={h === '/novo' ? 'novi' : h === '/vise' ? 'samo-mob' : ''} aria-current={tu(h) || (h === '/vise' && uVise) ? 'page' : undefined}><span><Ikona n={i} v={h === '/novo' ? 28 : 25} /></span>{t}{h === '/vise' && provjera > 0 && <i className="tacka" />}</Link>)}
    {VISE.filter(([h]) => admin || h !== '/postavke').map(([h, t, i]) => <Link key={h} href={h} className="samo-desk" aria-current={tu(h) ? 'page' : undefined}><span><Ikona n={i} v={25} /></span>{t}{h === '/provjera' && provjera > 0 && <i className="broj">{provjera}</i>}</Link>)}</nav>;
}
