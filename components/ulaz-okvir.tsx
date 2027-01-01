import type { ReactNode } from 'react';
import { Znak } from './ikone';
export function UlazOkvir({ naslov, opis, children }: { naslov: string; opis?: string; children: ReactNode }) { return <main className="ulaz-str"><Znak v={84} /><div><h1>{naslov}</h1>{opis && <p style={{ textAlign: 'center', opacity: .85, marginTop: 6 }}>{opis}</p>}</div><div className="kartica">{children}</div></main>; }
