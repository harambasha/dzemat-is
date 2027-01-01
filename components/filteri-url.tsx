'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Ikona } from './ikone';
import { List, PoljeUnosa, type Polje } from './osnova';
/** Svi filteri žive u adresi, pa se lista može osvježiti, podijeliti i vratiti. */
function useUrl() {
  const r = useRouter(), p = usePathname(), s = useSearchParams();
  return { s, idi: (n: Record<string, string>) => { const q = new URLSearchParams(s); q.delete('str'); q.delete('po'); for (const [k, v] of Object.entries(n)) if (v) q.set(k, v); else q.delete(k); r.replace(`${p}?${q}`, { scroll: false }); } };
}
export function Pretraga({ mjesto, polja, desno }: { mjesto: string; polja: Polje[]; desno?: ReactNode }) {
  const { s, idi } = useUrl(), [q, setQ] = useState(s.get('q') ?? ''), t = useRef<ReturnType<typeof setTimeout>>(undefined), n = polja.filter((p) => s.get(p.n)).length;
  return <div className="pretraga-r"><div className="pretraga"><Ikona n="trazi" v={22} /><input type="search" autoFocus={s.get('trazi') === '1'} value={q} placeholder={mjesto} aria-label={mjesto} autoComplete="off" autoCorrect="off" enterKeyHint="search" onChange={(e) => { const v = e.target.value; setQ(v); clearTimeout(t.current); t.current = setTimeout(() => idi({ q: v }), 300); }} /></div>
    <List dugme={<><Ikona n="filter" v={22} /><span className="desk">Filteri</span>{n > 0 && <i className="znacka placeno" style={{ fontStyle: 'normal' }}>{n}</i>}</>} naslov="Filteri">{(z) => <Filteri polja={polja} s={s} idi={(x) => { idi(x); z(); }} />}</List>{desno}</div>;
}
function Filteri({ polja, s, idi }: { polja: Polje[]; s: URLSearchParams; idi: (o: Record<string, string>) => void }) {
  const [o, setO] = useState<Record<string, string>>(Object.fromEntries(polja.map((p) => [p.n, s.get(p.n) ?? ''])));
  return <form className="obrazac" onSubmit={(e) => { e.preventDefault(); idi(o); }}>{polja.map((p) => <PoljeUnosa key={p.n} p={p} v={p.tip === 'da' ? o[p.n] === '1' : o[p.n]} set={(v) => setO((x) => ({ ...x, [p.n]: p.tip === 'da' ? (v ? '1' : '') : String(v) }))} />)}<div className="red"><button type="button" className="dugme" onClick={() => idi(Object.fromEntries(polja.map((p) => [p.n, ''])))}>Očisti</button><button className="dugme glavno" style={{ flex: 1 }}>Prikaži</button></div></form>;
}
export function Cipovi({ n, izbor }: { n: string; izbor: [string, string][] }) { const { s, idi } = useUrl(), a = s.get(n) ?? ''; return <>{izbor.map(([v, t]) => <button key={v} className="cip" aria-pressed={a === v} onClick={() => idi({ [n]: a === v ? '' : v })}>{t}</button>)}</>; }
export function CipIzbor({ n, sve, izbor }: { n: string; sve: string; izbor: [string, string][] }) { const { s, idi } = useUrl(), a = s.get(n) ?? ''; return <select className={'cip' + (a ? ' ima' : '')} aria-label={sve} value={a} onChange={(e) => idi({ [n]: e.target.value })}><option value="">{sve}</option>{izbor.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>; }
export function IzvFilter({ polja, pocetno }: { polja: Polje[]; pocetno: Record<string, string> }) {
  const { idi } = useUrl(), [o, setO] = useState(pocetno), t = useRef<ReturnType<typeof setTimeout>>(undefined); useEffect(() => () => clearTimeout(t.current), []);
  if (!polja.length) return null;
  return <div className="kartica" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))' }}>{polja.map((p) => <div key={p.n} style={{ display: 'grid', minWidth: 0, ...(p.tip === 'izbor' || p.tip === 'da' ? { gridColumn: '1 / -1' } : {}) }}><PoljeUnosa p={p} v={p.tip === 'da' ? o[p.n] === '1' : o[p.n]} set={(v) => { const n = { ...o, [p.n]: p.tip === 'da' ? (v ? '1' : '') : String(v) }; setO(n); clearTimeout(t.current); t.current = setTimeout(() => idi(n), p.tip === 'broj' ? 600 : 150); }} /></div>)}</div>;
}
