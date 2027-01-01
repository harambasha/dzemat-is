'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { grupno, izmijeniPorodicu, vratiGrupno } from '@/app/akcije';
import { STATUSI, km, punoIme } from '@/lib/format';
import type { RedClana } from '@/lib/poslovi/upiti';
import { List, Obrazac, useRadnja } from './osnova';
import { Stanje, Status } from './ui';
export function ListaClanova({ alat, redovi, ukupno, filter, god, podruznice, unos, uredi, sredjivanje }: { alat: ReactNode; redovi: RedClana[]; ukupno: number; filter: string; god: number; podruznice: { id: number; naziv: string }[]; unos: boolean; uredi: boolean; sredjivanje: boolean }) {
  const [biram, setBiram] = useState(false), [iz, setIz] = useState<Set<number>>(new Set()), [svi, setSvi] = useState(false), { ceka, pokreni, javi } = useRadnja(), r = useRouter();
  const n = svi ? ukupno : iz.size, kraj = () => { setIz(new Set()); setSvi(false); setBiram(false); };
  const obrni = (id: number) => { setSvi(false); setIz((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; }); };
  const radi = (o: Parameters<typeof grupno>[1], t: string) => pokreni(() => grupno(svi ? filter : [...iz], o), (v) => { kraj(); r.refresh(); javi({ tekst: `${t}: ${v.n}`, ponisti: v.staro.length ? () => pokreni(() => vratiGrupno(v.staro), () => r.refresh(), 'Vraćeno.') : undefined }); });
  if (uredi) return <><div className="red">{alat}</div><Uredi redovi={redovi} /></>;
  return <><div className="dio-g" style={{ padding: 0 }}>{biram ? <span className="sitno">Izabrano: {n}</span> : <div className="red">{alat}</div>}{unos && <div className="red" style={{ gap: 18 }}>{biram && <button className="veza" onClick={() => { setSvi(!svi); setIz(new Set(!svi ? redovi.map((x) => x.id) : [])); }}>{svi ? 'Nijedna' : `Svih ${ukupno}`}</button>}<button className="veza" onClick={() => (biram ? kraj() : setBiram(true))}>{biram ? 'Gotovo' : 'Izaberi više'}</button></div>}</div>
    <div className="redovi">{redovi.map((x) => { const u = <><span className="rb">{x.redni_broj}</span><div className="t"><b>{punoIme(x)}</b><small>{x.podruznica}{x.nadimak ? ` · ${x.nadimak}` : ''}{x.telefon ? ` · ${x.telefon}` : ''}{x.provjera ? ' · za provjeru' : ''}</small></div><div className="d">{x.status === 'aktivan' || x.stanje === 'placeno' ? <Stanje s={x.stanje} /> : <Status s={x.status} />}{x.dug > 0 || x.nepoznato > 0 ? <small>duguje {km(x.dug)}{x.nepoznato > 0 ? ' +' : ''}</small> : null}</div></>;
      return biram ? <label key={x.id} className="stavka"><span className="kvad-o"><input type="checkbox" className="kvadrat" checked={svi || iz.has(x.id)} onChange={() => obrni(x.id)} aria-label={punoIme(x)} /></span>{u}</label> : <Link key={x.id} href={`/clanovi/${x.id}`} className="stavka">{u}</Link>; })}</div>
    {biram && n > 0 && <div className="grupno"><b>{n} izabrano</b>{sredjivanje && <List dugme={`Plaćeno ${god}.`} naslov={`Označi kao plaćeno za ${god}.`} klasa="dugme malo">{(z) => <><p>{n} porodica će biti označeno kao plaćeno sa papira. Ovo ne mijenja stanje blagajne.</p><button className="dugme glavno" disabled={ceka} onClick={() => { radi({ oznaci: god }, 'Označeno plaćeno'); z(); }}>Označi</button></>}</List>}
      <List dugme="Status" naslov="Promijeni status" klasa="dugme malo">{(z) => <div className="obrazac">{Object.entries(STATUSI).map(([k, t]) => <button key={k} className="dugme" disabled={ceka} onClick={() => { radi({ status: k }, t); z(); }}>{t}</button>)}</div>}</List>
      <List dugme="Podružnica" naslov="Premjesti u podružnicu" klasa="dugme malo">{(z) => <div className="obrazac">{podruznice.map((p) => <button key={p.id} className="dugme" disabled={ceka} onClick={() => { radi({ podruznica_id: p.id }, `Premješteno u ${p.naziv}`); z(); }}>{p.naziv}</button>)}</div>}</List></div>}</>;
}
const POLJA = ['prezime', 'otac', 'ime', 'nadimak', 'telefon', 'napomena'] as const;
function Uredi({ redovi }: { redovi: RedClana[] }) {
  const { pokreni, javi } = useRadnja(), r = useRouter();
  return <><p className="sitno">Promjena se čuva čim pređete na drugo polje.</p><div className="tabela uredi"><table><thead><tr><th>Br.</th><th>Prezime</th><th>Ime oca</th><th>Ime</th><th>Nadimak</th><th>Telefon</th><th>Napomena</th></tr></thead><tbody>{redovi.map((x) => <tr key={x.id + ':' + x.verzija}><td style={{ padding: 12 }}>{x.redni_broj}</td>{POLJA.map((p) => <td key={p}><input defaultValue={x[p]} aria-label={`${p}, ${punoIme(x)}`} className={p === 'napomena' ? 'uk' : ''} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} onBlur={(e) => { const v = e.target.value.trim(), polje = e.target; if (v === x[p]) return; pokreni(() => izmijeniPorodicu(x.id, { [p]: v }), (staro) => { r.refresh(); javi({ tekst: 'Sačuvano.', ponisti: () => pokreni(() => izmijeniPorodicu(x.id, staro), () => { polje.value = String(x[p]); r.refresh(); }, 'Vraćeno.') }); }); }} /></td>)}</tr>)}</tbody></table></div></>;
}
export function PoljaPorodice(podruznice: { id: number; naziv: string }[], stara = false) {
  return [{ n: 'podruznica_id', oznaka: 'Podružnica', tip: 'izbor' as const, obavezno: true, izbor: podruznice.map((p) => ({ v: p.id, t: p.naziv })) }, { n: 'prezime', oznaka: 'Prezime', obavezno: true }, { n: 'otac', oznaka: 'Ime oca' }, { n: 'supruga', oznaka: 'U zagradi je muž, ne otac', tip: 'da' as const }, { n: 'ime', oznaka: 'Ime nosioca', obavezno: true }, { n: 'nadimak', oznaka: 'Nadimak' }, { n: 'telefon', oznaka: 'Telefon', tip: 'tel' as const }, { n: 'adresa', oznaka: 'Adresa' },
    ...(stara ? [{ n: 'redni_broj', oznaka: 'Redni broj', tip: 'broj' as const, obavezno: true }, { n: 'status', oznaka: 'Status', tip: 'izbor' as const, obavezno: true, izbor: Object.entries(STATUSI).map(([v, t]) => ({ v, t })) }] : []), { n: 'napomena', oznaka: 'Napomena', tip: 'dugo' as const }];
}
