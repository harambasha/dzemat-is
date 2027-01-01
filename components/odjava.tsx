'use client';
import { useRouter } from 'next/navigation';
import { odjava } from '@/app/akcije';
import { Ikona } from './ikone';
import { useRadnja } from './osnova';
export function Odjava() { const { pokreni, ceka } = useRadnja(), r = useRouter(); return <button className="stavka" disabled={ceka} onClick={() => pokreni(odjava, () => { r.replace('/prijava'); r.refresh(); })}><Ikona n="odjava" /><div className="t"><b>Odjava</b></div></button>; }
