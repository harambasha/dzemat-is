'use client';
import { useRouter } from 'next/navigation';
import { stornirajTransakciju, stornirajUplatu } from '@/app/akcije';
import { List, Obrazac } from './osnova';
export function Storno({ id, uplata }: { id: number; uplata?: boolean }) {
  const r = useRouter();
  return <List dugme="Storniraj" naslov="Storno" klasa="dugme opasno">{(z) => <><p className="sitno">Zapis ostaje vidljiv, ali se više ne računa.</p><Obrazac polja={[{ n: 'razlog', oznaka: 'Razlog', obavezno: true }]} dugme="Storniraj" poruka="Stornirano." radnja={(o) => (uplata ? stornirajUplatu : stornirajTransakciju)(id, String(o.razlog ?? ''))} gotovo={() => { z(); r.refresh(); }} /></>}</List>;
}
