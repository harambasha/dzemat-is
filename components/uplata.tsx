'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { dodajUplatu, stornirajUplatu } from '@/app/akcije';
import { EUR, km, procitajIznos, punoIme, zaokruzi } from '@/lib/format';
import { Ikona } from './ikone';
import { PoljeUnosa, kljuc, useRadnja } from './osnova';
import { Prilog } from './prilog';
import { TraziPorodicu, type Por } from './trazi-porodicu';
type God = { godina: number; iznos: number | null; uplaceno: number; stanje: string; dug: number };
type Dom = Por & { god: God[] | null; izbor: Record<number, string>; dobr: string; los?: boolean };
export function Uplata({ racuni, danas, pocetna }: { racuni: { v: number; t: string }[]; danas: string; pocetna?: Por }) {
  const [dom, setDom] = useState<Dom[]>([]), [datum, setDatum] = useState(danas), [racun, setRacun] = useState(String(racuni[0]?.v ?? '')), [eur, setEur] = useState(false), [platio, setPlatio] = useState(''), [nap, setNap] = useState(''), [pril, setPril] = useState<string[]>([]), [jos, setJos] = useState(!pocetna);
  const { ceka, greska, pokreni, javi } = useRadnja(), r = useRouter(), kl = useRef(''), ova = Number(danas.slice(0, 4));
  const u = (x: number) => String(eur ? zaokruzi(x / EUR) : x).replace('.', ',');
  const mijenjaj = (id: number, f: (d: Dom) => Partial<Dom>) => setDom((s) => s.map((d) => (d.id === id ? { ...d, ...f(d) } : d)));
  async function ucitaj(p: Por) {
    try { const x = await fetch('/api/porodice?id=' + p.id); if (!x.ok) throw 0; const god = (await x.json()) as God[];
      const prva = god.find((g) => g.godina === ova && !['placeno', 'otpisano'].includes(g.stanje)) ?? god.find((g) => g.godina > ova && g.stanje !== 'placeno');
      mijenjaj(p.id, () => ({ god, los: false, izbor: prva ? { [prva.godina]: u(prva.dug) } : {} })); } catch { mijenjaj(p.id, () => ({ los: true })); }
  }
  const dodaj = (p: Por) => { setDom((s) => [...s, { ...p, god: null, izbor: {}, dobr: '' }]); setJos(false); ucitaj(p); };
  const prvi = useRef(false); useEffect(() => { if (pocetna && !prvi.current) { prvi.current = true; dodaj(pocetna); } }); // samo jednom
  const promijeniValutu = (e: boolean) => { const f = (t: string) => { const n = procitajIznos(t); return Number.isNaN(n) ? t : String(zaokruzi(e ? n / EUR : n * EUR)).replace('.', ','); }; setDom((s) => s.map((d) => ({ ...d, dobr: d.dobr && f(d.dobr), izbor: Object.fromEntries(Object.entries(d.izbor).map(([g, v]) => { const z = d.god!.find((x) => x.godina === Number(g))!; return [g, !e && Math.abs(procitajIznos(f(v)) - z.dug) < 0.02 ? String(z.dug).replace('.', ',') : f(v)]; })) }))); setEur(e); };
  const stavke = dom.flatMap((d) => [...Object.entries(d.izbor).map(([g, v]) => ({ domacinstvo_id: d.id, vrsta: 'vazifa' as const, godina: Number(g), iznos: procitajIznos(v) })), ...(d.dobr ? [{ domacinstvo_id: d.id, vrsta: 'dobrovoljno' as const, iznos: procitajIznos(d.dobr) }] : [])]);
  const uk = zaokruzi(stavke.reduce((a, s) => a + (Number.isNaN(s.iznos) ? 0 : s.iznos), 0)), ok = stavke.length > 0 && stavke.every((s) => s.iznos > 0);
  // Ključ vrijedi za isti sadržaj: ponovljen pokušaj ne pravi drugu uplatu.
  const sad = JSON.stringify([stavke, datum, racun, eur, platio, nap]), zad = useRef('');
  const sacuvaj = () => { if (zad.current !== sad) { zad.current = sad; kl.current = kljuc(); } pokreni(() => dodajUplatu({ kljuc: kl.current, datum, racun_id: Number(racun), eur, platio, napomena: nap, stavke, prilozi: pril }), (v) => { r.replace(`/uplata/${v.id}?nova=1`); javi({ tekst: 'Uplata je sačuvana.', ponisti: () => pokreni(() => stornirajUplatu(v.id, 'Poništeno odmah'), () => { r.replace('/uplata'); }, 'Uplata je poništena.') }); }); };
  return <form className="obrazac" onSubmit={(e) => { e.preventDefault(); if (ok) sacuvaj(); }}>
    {dom.map((d) => <div className="kartica por" key={d.id}><div className="por-g"><span className="rb">{d.redni_broj}</span><div><b>{punoIme(d)}</b><br /><small>{d.podruznica}</small></div><button type="button" className="krug" aria-label="Ukloni porodicu" onClick={() => { const n = dom.filter((x) => x.id !== d.id); setDom(n); if (!n.length) setJos(true); }}><Ikona n="x" v={18} /></button></div>
      {d.los ? <p className="greska">Godine se nisu učitale. <button type="button" className="veza" onClick={() => ucitaj(d)}>Ponovo</button></p> : !d.god ? <div className="kostur" /> : <><div className="godine">{d.god.map((g) => { const pl = g.stanje === 'placeno' || g.stanje === 'otpisano', iz = g.godina in d.izbor; return <button type="button" key={g.godina} className="godina" disabled={pl} aria-pressed={iz} onClick={() => mijenjaj(d.id, (x) => { const n = { ...x.izbor }; if (iz) delete n[g.godina]; else n[g.godina] = g.iznos == null ? '' : u(g.dug); return { izbor: n }; })}><b>{g.godina}.</b><small>{pl ? (g.stanje === 'placeno' ? 'plaćeno' : 'otpisano') : g.iznos == null ? 'iznos?' : km(g.dug)}</small></button>; })}</div>
        {Object.entries(d.izbor).map(([g, v]) => <div key={g} className="redi"><label htmlFor={`i${d.id}${g}`}>Vazifa {g}.</label><input id={`i${d.id}${g}`} inputMode="decimal" value={v} placeholder={eur ? 'EUR' : 'KM'} onFocus={(e) => e.target.select()} onChange={(e) => mijenjaj(d.id, (x) => ({ izbor: { ...x.izbor, [g]: e.target.value } }))} style={{ textAlign: 'right' }} /></div>)}
        <div className="redi"><label htmlFor={'d' + d.id}>Dobrovoljno uz vazifu</label><input id={'d' + d.id} inputMode="decimal" value={d.dobr} placeholder="0" onChange={(e) => mijenjaj(d.id, () => ({ dobr: e.target.value }))} style={{ textAlign: 'right' }} /></div></>}</div>)}
    {jos ? <TraziPorodicu izaberi={dodaj} bez={dom.map((d) => d.id)} fokus /> : <button type="button" className="dugme" onClick={() => setJos(true)}><Ikona n="plus" v={20} />Još jedna porodica</button>}
    {dom.length > 0 && <><div className="kartica"><div className="segment" role="group" aria-label="Način plaćanja">{racuni.map((x) => <button type="button" key={x.v} aria-pressed={racun === String(x.v)} onClick={() => setRacun(String(x.v))}>{x.t}</button>)}</div><Prilog ids={pril} set={setPril} /></div>
      <details className="kartica"><summary>Datum, valuta i napomena</summary><div className="obrazac"><PoljeUnosa p={{ n: 'datum', oznaka: 'Datum uplate', tip: 'date' }} v={datum} set={(v) => setDatum(String(v))} /><PoljeUnosa p={{ n: 'eur', oznaka: 'Plaćeno u eurima', tip: 'da', pomoc: '1 EUR = 1,95583 KM' }} v={eur} set={(v) => promijeniValutu(!!v)} /><PoljeUnosa p={{ n: 'platio', oznaka: 'Platio, ako je neko drugi' }} v={platio} set={(v) => setPlatio(String(v))} /><PoljeUnosa p={{ n: 'nap', oznaka: 'Napomena' }} v={nap} set={(v) => setNap(String(v))} /></div></details>
      {greska && <p className="greska" role="alert">{greska}</p>}
      <div className="ukupno"><div><small>Ukupno</small><b>{eur ? `${km(uk, false)} €` : km(uk)}</b></div><button className="dugme glavno" disabled={!ok || ceka}>{ceka ? 'Čuvam…' : 'Sačuvaj uplatu'}</button></div></>}
  </form>;
}
