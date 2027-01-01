import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { baza } from '@/lib/db';
import { Prijava } from '@/components/prijava';
import { UlazOkvir } from '@/components/ulaz-okvir';
export const metadata = { title: 'Postavljanje' };
export default async function Str() { await connection(); if ((await baza()`select 1 from korisnici limit 1`).length) redirect('/prijava'); return <UlazOkvir naslov="Dobro došli" opis="Napravite prvi administratorski nalog."><Prijava vrsta="pocetak" /></UlazOkvir>; }
