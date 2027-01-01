'use client';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
import type { Ishod } from '@/app/akcije';
import { Ikona } from './ikone';

type Poruka = { tekst: string; greska?: boolean; ponisti?: () => void };
const K = createContext<(p: Poruka) => void>(() => {});
export const useObavijest = () => useContext(K);
export function Obavijesti({ children }: { children: ReactNode }) {
  const [p, setP] = useState<Poruka | null>(null), t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const javi = useCallback((n: Poruka) => { setP(n); clearTimeout(t.current); t.current = setTimeout(() => setP(null), n.ponisti ? 30000 : n.greska ? 7000 : 3500); }, []);
  return <K.Provider value={javi}>{children}<div className="obavijest" role="status" aria-live="polite">{p && <div className={p.greska ? 'los' : ''}><span>{p.tekst}</span>{p.ponisti && <button onClick={() => { const f = p.ponisti!; setP(null); f(); }}>Poništi</button>}<button aria-label="Zatvori" onClick={() => setP(null)}><Ikona n="x" v={18} /></button></div>}</div></K.Provider>;
}
/** Pokreće serversku radnju: čekanje, greška i poruka na jednom mjestu. */
export function useRadnja() {
  const [ceka, start] = useTransition(), [greska, setGreska] = useState(''), javi = useObavijest();
  const pokreni = <T,>(f: () => Promise<Ishod<T>>, gotovo?: (v: T) => void, poruka?: string) => start(async () => {
    setGreska('');
    let r: Ishod<T>;
    try { r = await f(); } catch { r = { ok: false, greska: 'Nema veze s internetom. Ništa nije izgubljeno, pokušajte ponovo.' }; }
    if (!r.ok) { setGreska(r.greska); javi({ tekst: r.greska, greska: true }); return; }
    if (poruka) javi({ tekst: poruka });
    gotovo?.(r.v);
  });
  return { ceka, greska, pokreni, javi };
}
/** Prozor koji na telefonu klizi odozdo. */
export function List({ dugme, naslov, children, klasa = 'dugme', otvoren, zatvori }: { dugme?: ReactNode; naslov: string; children: (zatvori: () => void) => ReactNode; klasa?: string; otvoren?: boolean; zatvori?: () => void }) {
  const r = useRef<HTMLDialogElement>(null), id = useId(), [o, setO] = useState(false), ot = otvoren ?? o;
  const z = () => { setO(false); zatvori?.(); };
  useEffect(() => { const d = r.current; if (!d) return; if (ot && !d.open) d.showModal(); if (!ot && d.open) d.close(); }, [ot]);
  return <>{dugme && <button type="button" className={klasa} onClick={() => setO(true)}>{dugme}</button>}
    <dialog ref={r} className="list" aria-labelledby={id} onClose={z} onClick={(e) => { if (e.target === r.current) z(); }}>{ot && <div className="list-u"><div className="rucka" /><header><h2 id={id}>{naslov}</h2><button type="button" className="krug" aria-label="Zatvori" onClick={z}><Ikona n="x" v={20} /></button></header>{children(z)}</div>}</dialog></>;
}
type Polje = { n: string; oznaka: string; tip?: 'text' | 'iznos' | 'date' | 'tel' | 'email' | 'password' | 'izbor' | 'da' | 'dugo' | 'broj'; izbor?: { v: string | number; t: string }[]; obavezno?: boolean; pomoc?: string; ac?: string; prazno?: string };
export type { Polje };
export function PoljeUnosa({ p, v, set }: { p: Polje; v: unknown; set: (v: unknown) => void }) {
  const id = useId(), pomoc = p.pomoc && <small id={id + 'p'}>{p.pomoc}</small>;
  if (p.tip === 'da') return <label className="prekidac"><span>{p.oznaka}{pomoc}</span><input type="checkbox" role="switch" checked={!!v} onChange={(e) => set(e.target.checked)} /></label>;
  const z = { id, required: p.obavezno, 'aria-describedby': p.pomoc ? id + 'p' : undefined, value: String(v ?? ''), onChange: (e: { target: { value: string } }) => set(e.target.value) };
  return <div className="polje"><label htmlFor={id}>{p.oznaka}</label>
    {p.tip === 'izbor' ? <select {...z}><option value="" disabled={p.obavezno}>{p.obavezno ? 'Izaberite' : p.prazno ?? '—'}</option>{p.izbor!.map((i) => <option key={i.v} value={i.v}>{i.t}</option>)}</select>
      : p.tip === 'dugo' ? <textarea rows={3} {...z} />
        : <input {...z} type={p.tip === 'iznos' || p.tip === 'broj' ? 'text' : p.tip ?? 'text'} inputMode={p.tip === 'iznos' ? 'decimal' : p.tip === 'broj' ? 'numeric' : undefined} autoComplete={p.ac ?? 'off'} />}{pomoc}</div>;
}
/** Obrazac iz liste polja, za sve jednostavne unose. */
export function Obrazac<T>({ polja, pocetno = {}, radnja, gotovo, dugme = 'Sačuvaj', poruka = 'Sačuvano.' }: { polja: Polje[]; pocetno?: Record<string, unknown>; radnja: (o: Record<string, unknown>) => Promise<Ishod<T>>; gotovo?: (v: T) => void; dugme?: string; poruka?: string }) {
  const [o, setO] = useState<Record<string, unknown>>(pocetno), { ceka, greska, pokreni } = useRadnja();
  return <form className="obrazac" onSubmit={(e) => { e.preventDefault(); pokreni(() => radnja(o), gotovo, poruka); }}>{polja.map((p) => <PoljeUnosa key={p.n} p={p} v={o[p.n]} set={(v) => setO((s) => ({ ...s, [p.n]: v }))} />)}
    {greska && <p className="greska" role="alert">{greska}</p>}<button className="dugme glavno" disabled={ceka}>{ceka ? 'Čuvam…' : dugme}</button></form>;
}
export const kljuc = () => crypto.randomUUID();
