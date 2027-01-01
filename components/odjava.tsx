'use client';
import { useRouter } from 'next/navigation';
import { odjava, promijeniLozinku } from '@/app/akcije';
import { Ikona } from './ikone';
import { List, Obrazac, useRadnja } from './osnova';
export function Odjava() { const { pokreni, ceka } = useRadnja(), r = useRouter(); return <button className="stavka" disabled={ceka} onClick={() => pokreni(odjava, () => { r.replace('/prijava'); r.refresh(); })}><Ikona n="odjava" /><div className="t"><b>Odjava</b></div></button>; }
export function Lozinka() { return <List dugme={<><Ikona n="uredi" /><div className="t"><b>Promijeni lozinku</b></div></>} naslov="Promijeni lozinku" klasa="stavka">{(z) => <><p className="sitno">Na drugim uređajima ćete se morati ponovo prijaviti.</p><Obrazac polja={[{ n: 'stara', oznaka: 'Sadašnja lozinka', tip: 'password', obavezno: true, ac: 'current-password' }, { n: 'nova', oznaka: 'Nova lozinka', tip: 'password', obavezno: true, ac: 'new-password', pomoc: 'Najmanje 10 znakova' }]} radnja={promijeniLozinku} gotovo={z} poruka="Lozinka je promijenjena." /></>}</List>; }
