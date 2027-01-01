'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { veziPrilog } from '@/app/akcije';
import { Ikona } from './ikone';
import { useObavijest } from './osnova';
import { Pregled } from './pregled';

const MAX = 4 * 1024 * 1024, CILJ = 1024 * 1024;
/** Smanjuje sliku na telefonu: duža strana 2000 px, cilj do 1 MB, nikad preko 4 MB. Time se gube i podaci o lokaciji. */
export async function smanji(f: File): Promise<Blob> {
  if (f.size > 25 * 1024 * 1024) throw new Error('Datoteka je veća od 25 MB.');
  if (f.type === 'application/pdf') { if (f.size > MAX) throw new Error('PDF je veći od 4 MB. Uslikajte ga umjesto toga.'); return f; }
  const otvori = (b: Blob) => createImageBitmap(b, { imageOrientation: 'from-image' });
  let s: ImageBitmap;
  try { s = await otvori(f); } catch {
    if (!/hei[cf]/i.test(f.type + f.name)) throw new Error('Ova datoteka nije slika.');
    const { default: h } = await import('heic2any'); s = await otvori((await h({ blob: f, toType: 'image/jpeg', quality: 0.9 })) as Blob);
  }
  let b: Blob | null = null;
  for (const [str, q] of [[2000, 0.8], [2000, 0.7], [2000, 0.6], [1600, 0.6], [1200, 0.5]] as const) {
    const o = Math.min(1, str / Math.max(s.width, s.height)), c = document.createElement('canvas'); c.width = Math.round(s.width * o); c.height = Math.round(s.height * o);
    const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(s, 0, 0, c.width, c.height);
    b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= CILJ) break;
  }
  s.close();
  if (!b || b.size > MAX) throw new Error('Slika se ne može smanjiti. Pokušajte ponovo uslikati.');
  return b;
}
export async function posalji(b: Blob, izvorna = '') {
  const d = new FormData(); d.append('slika', b, b.type === 'application/pdf' ? 'racun.pdf' : 'slika.jpg'); if (izvorna) d.append('izvorna', izvorna);
  const r = await fetch('/api/prilozi', { method: 'POST', body: d }), o = await r.json().catch(() => ({ greska: 'Slanje nije uspjelo.' }));
  if (!r.ok) throw new Error(o.greska); return o as { id: string; tip: string };
}
function Slicica({ id }: { id: string }) { const [pdf, setPdf] = useState(false); return pdf ? <Ikona n="pdf" v={30} /> : <img src={`/api/prilozi/${id}`} alt="Prilog" onError={() => setPdf(true)} />; }
export function Prilog({ ids, set, na }: { ids: string[]; set?: (ids: string[]) => void; na?: { uplata_id?: number; transakcija_id?: number } }) {
  const ref = useRef<HTMLInputElement>(null), [ceka, setCeka] = useState(false), zadnja = useRef<File | null>(null), [greska, setG] = useState(''), javi = useObavijest(), put = useRouter();
  async function uzmi(f?: File | null) {
    if (!f) return; zadnja.current = f; setCeka(true); setG('');
    try { const p = await posalji(await smanji(f)); if (na) { const r = await veziPrilog(p.id, na); if (!r.ok) throw new Error(r.greska); put.refresh(); javi({ tekst: 'Slika je dodana.' }); } else set?.([...ids, p.id]); } catch (e) { setG(e instanceof TypeError ? 'Nema interneta. Unos možete sačuvati i bez slike.' : (e as Error).message); }
    setCeka(false); if (ref.current) ref.current.value = '';
  }
  return <div className="prilog">{ids.map((i) => <div key={i} className="slicica"><Pregled url={`/api/prilozi/${i}`} naslov="Slika" oznaka="Otvori sliku" klasa="slicica-d"><Slicica id={i} /></Pregled>{set && <button type="button" className="krug" aria-label="Ukloni sliku" onClick={() => set(ids.filter((x) => x !== i))}><Ikona n="x" v={16} /></button>}</div>)}
    <button type="button" className="dugme" disabled={ceka} onClick={() => ref.current?.click()}><Ikona n="kamera" v={22} />{ceka ? 'Šaljem sliku…' : ids.length ? 'Još jedna slika' : 'Uslikaj ili izaberi'}</button>
    <input ref={ref} type="file" accept="image/*,application/pdf,.heic" hidden onChange={(e) => uzmi(e.target.files?.[0])} />
    {greska && <p className="greska" role="alert">{greska} <button type="button" className="veza" onClick={() => uzmi(zadnja.current)}>Ponovo</button></p>}</div>;
}
