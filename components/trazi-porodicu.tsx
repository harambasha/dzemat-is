'use client';
import { useEffect, useState } from 'react';
import { km, punoIme } from '@/lib/format';
import { Ikona } from './ikone';
export type Por = { id: number; redni_broj: number; prezime: string; otac: string; supruga: boolean; ime: string; nadimak: string; status: string; podruznica: string; dug: number };
export function TraziPorodicu({ izaberi, bez = [], fokus }: { izaberi: (p: Por) => void; bez?: number[]; fokus?: boolean }) {
  const [q, setQ] = useState(''), [r, setR] = useState<Por[] | null>(null), [los, setLos] = useState(false);
  useEffect(() => { if (q.trim().length < 2) { setR(null); return; } const c = new AbortController(), t = setTimeout(() => fetch('/api/porodice?q=' + encodeURIComponent(q), { signal: c.signal }).then(async (x) => { if (!x.ok) throw 0; setR(await x.json()); setLos(false); }).catch((e) => { if (e?.name !== 'AbortError') setLos(true); }), 180); return () => { clearTimeout(t); c.abort(); }; }, [q]);
  const v = r?.filter((p) => !bez.includes(p.id));
  return <div style={{ display: 'grid', gap: 8 }}><div className="pretraga"><Ikona n="trazi" v={22} /><input type="search" autoFocus={fokus} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Prezime, ime, nadimak ili broj" aria-label="Traži porodicu" autoComplete="off" autoCorrect="off" enterKeyHint="search" /></div>
    {los && <p className="greska">Pretraga ne radi. Provjerite internet.</p>}
    {v && <div className="redovi">{v.map((p) => <button type="button" key={p.id} className="stavka" onClick={() => { izaberi(p); setQ(''); setR(null); }}><span className="rb">{p.redni_broj}</span><div className="t"><b>{punoIme(p)}{p.nadimak ? ` „${p.nadimak}“` : ''}</b><small>{p.podruznica}{p.status !== 'aktivan' ? ' · ' + p.status : ''}</small></div><div className="d">{p.dug > 0 ? km(p.dug) : <small>nema duga</small>}</div></button>)}{!v.length && <p className="sitno" style={{ padding: 16 }}>Nema porodice pod tim imenom.</p>}</div>}</div>;
}
