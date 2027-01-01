'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { dodajTransakciju, izmijeniTransakciju, stornirajTransakciju } from '@/app/akcije';
import { EUR, km, procitajIznos, punoIme } from '@/lib/format';
import { Ikona } from './ikone';
import { List, PoljeUnosa, kljuc, useRadnja, type Polje } from './osnova';
import { Prilog } from './prilog';
import { TraziPorodicu, type Por } from './trazi-porodicu';
export type Sifre = { vrste: { id: number; kljuc: string | null; smjer: string; grupa: string; naziv: string; namjena_id: number | null }[]; namjene: { id: number; naziv: string; tip: string }[]; racuni: { id: number; naziv: string }[]; podruznice: { id: number; naziv: string }[]; prilike: string[] };
const PRILIKE = ['Džuma', 'Teravija', 'Ramazanski bajram', 'Kurban-bajram', 'Mevlud', 'Lejletul-kadr', 'Dženaza'];
export function Unos({ s, smjer, vrsta, danas, postojeci }: { s: Sifre; smjer: string; vrsta?: string; danas: string; postojeci?: Record<string, any> }) { // eslint-disable-line
  const vr = s.vrste.filter((v) => v.smjer === smjer && v.kljuc !== 'vazifa'), poc = vr.find((v) => v.kljuc === vrsta) ?? (smjer === 'ulaz' ? vr[0] : undefined);
  const [o, setO] = useState<Record<string, unknown>>(postojeci ?? { vrsta_id: poc?.id ?? '', namjena_id: poc?.namjena_id ?? '', racun_id: s.racuni[0]?.id, datum: danas, iznos: '', naziv: '', opis: '', prilika: '' }), [por, setPor] = useState<Por | null>(null), [pril, setPril] = useState<string[]>([]);
  const { ceka, greska, pokreni, javi } = useRadnja(), r = useRouter(), kl = useRef(''), zad = useRef('');
  const set = (n: string) => (v: unknown) => setO((x) => ({ ...x, [n]: v, ...(n === 'vrsta_id' ? { namjena_id: s.vrste.find((q) => q.id === Number(v))?.namjena_id ?? '' } : {}) }));
  const v = vr.find((x) => x.id === Number(o.vrsta_id)), P = (p: Polje) => <PoljeUnosa p={p} v={o[p.n]} set={set(p.n)} />;
  const grupe = [...new Set(vr.map((x) => x.grupa))], ser = v?.kljuc === 'sergija', akc = !v?.namjena_id && !!v, iz = procitajIznos(String(o.iznos ?? ''));
  const sacuvaj = () => { const d = { ...o, domacinstvo_id: por?.id, prilozi: pril }, j = JSON.stringify(d); if (zad.current !== j) { zad.current = j; kl.current = kljuc(); }
    if (postojeci) pokreni(() => izmijeniTransakciju(postojeci.id, o), () => r.refresh(), 'Sačuvano.');
    else pokreni(() => dodajTransakciju({ ...d, kljuc: kl.current }), (id) => { r.replace(`/promet/${id}`); javi({ tekst: 'Sačuvano.', ponisti: () => pokreni(() => stornirajTransakciju(id, 'Poništeno odmah'), () => r.refresh(), 'Poništeno.') }); }); };
  return <form className="obrazac" onSubmit={(e) => { e.preventDefault(); sacuvaj(); }}>
    {!(vrsta && poc) && <div className="obrazac">{grupe.map((g) => <div key={g} className="obrazac" style={{ gap: 7 }}>{grupe.length > 1 && <span className="oznaka">{g}</span>}<div className="red">{vr.filter((x) => x.grupa === g).map((x) => <button type="button" key={x.id} className="cip" aria-pressed={v?.id === x.id} onClick={() => set('vrsta_id')(x.id)}>{x.naziv}</button>)}</div></div>)}</div>}
    {v && <><div className="kartica">{P({ n: 'iznos', oznaka: o.eur ? `Iznos u EUR${iz > 0 ? ` (${km(iz * EUR)})` : ''}` : 'Iznos u KM', tip: 'iznos', obavezno: true })}
      {ser && <div className="obrazac"><div className="cipovi">{[...new Set([...PRILIKE, ...s.prilike])].map((p) => <button type="button" key={p} className="cip" aria-pressed={o.prilika === p} onClick={() => set('prilika')(p)}>{p}</button>)}</div>{P({ n: 'prilika', oznaka: 'Prilika', obavezno: true })}</div>}
      {!ser && P({ n: 'naziv', oznaka: smjer === 'ulaz' ? 'Od koga' : 'Kome je plaćeno' })}
      {smjer === 'ulaz' && !ser && !postojeci && (por ? <div className="por-g"><Ikona n="clanovi" v={22} /><div>{punoIme(por)}</div><button type="button" className="veza" onClick={() => setPor(null)}>Ukloni</button></div> : <List dugme="Poveži s porodicom" naslov="Porodica" klasa="veza">{(z) => <TraziPorodicu fokus izaberi={(p) => { setPor(p); if (!o.naziv) set('naziv')(punoIme(p)); z(); }} />}</List>)}
      {P({ n: 'opis', oznaka: 'Opis', obavezno: v.kljuc === 'ostalo' })}{ser && P({ n: 'podruznica_id', oznaka: 'Mjesto sakupljanja', tip: 'izbor', izbor: s.podruznice.map((p) => ({ v: p.id, t: p.naziv })) })}</div>
      <div className="kartica">{P({ n: 'namjena_id', oznaka: akc ? 'Za koju akciju' : 'Namjena', tip: 'izbor', obavezno: true, izbor: s.namjene.filter((n) => !akc || n.tip === 'akcija').map((n) => ({ v: n.id, t: n.naziv })) })}
        <div className="segment" role="group" aria-label="Račun">{s.racuni.map((x) => <button type="button" key={x.id} aria-pressed={Number(o.racun_id) === x.id} onClick={() => set('racun_id')(x.id)}>{x.naziv}</button>)}</div>{P({ n: 'datum', oznaka: 'Datum', tip: 'date', obavezno: true })}
        {!postojeci && smjer === 'ulaz' && P({ n: 'eur', oznaka: 'Iznos je u eurima', tip: 'da' })}{!postojeci && smjer === 'izlaz' && P({ n: 'ceka', oznaka: 'Još nije plaćeno', tip: 'da', pomoc: 'Račun je stigao, platićete kasnije' })}{!!o.ceka && P({ n: 'rok', oznaka: 'Rok plaćanja', tip: 'date' })}</div>
      {!postojeci && <div className="kartica"><Prilog ids={pril} set={setPril} /></div>}{greska && <p className="greska" role="alert">{greska}</p>}<button className="dugme glavno" disabled={ceka} style={{ minHeight: 52 }}>{ceka ? 'Čuvam…' : 'Sačuvaj'}</button></>}
  </form>;
}
