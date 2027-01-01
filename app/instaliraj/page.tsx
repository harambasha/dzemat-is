import { baza } from '@/lib/db';
import { postavke } from '@/lib/poslovi/upiti';
import { connection } from 'next/server';
import { Instaliraj } from '@/components/instaliraj';
import { UlazOkvir } from '@/components/ulaz-okvir';
export const metadata = { title: 'Instaliraj' };
export default async function Str() { await connection(); return <UlazOkvir naslov={(await postavke(baza())).naziv_dzemata} opis="Aplikacija za telefon"><Instaliraj /></UlazOkvir>; }
