'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { rijesi, spoji, zavrsiSredjivanje } from '@/app/akcije';
import type { Odluka } from '@/lib/poslovi/provjere';
import { km, punoIme } from '@/lib/format';
import { Ikona } from './ikone';
import { List, useRadnja } from './osnova';
import { Pregled } from './pregled';
import { Stanje } from './ui';
export type Prov = { id: number; vrsta: string; grupa: number | null; godina: number | null; iznos: number | null; opis: string; domacinstvo_id: number; redni_broj: number; podruznica: string; prezime: string; otac: string; supruga: boolean; ime: string; napomena: string; slika: string | null; stare: number[]; god: { godina: number; stanje: string }[] };
function Papir({ id }: { id: string | null }) { return id ? <Pregled url={`/api/prilozi/${id}`} naslov="Papirni spisak" klasa="veza"><Ikona n="kamera" v={18} />Papir</Pregled> : null; }
const Glava = ({ p }: { p: Prov }) => <div className="por-g"><span className="rb">{p.redni_broj}</span><div><Link href={`/clanovi/${p.domacinstvo_id}`}><b>{punoIme(p)}</b></Link><br /><small>{p.podruznica}{p.napomena ? ` · ${p.napomena}` : ''}</small></div><Papir id={p.slika} /></div>;
export function ProvjeraKartica({ p }: { p: Prov }) {
  const { pokreni, ceka, greska } = useRadnja(), r = useRouter(), [iz, setIz] = useState(p.vrsta === 'nedostaje_iznos' ? '60' : '');
  const B = ({ o, t, g }: { o: Odluka; t: string; g?: boolean }) => <button className={'dugme malo' + (g ? ' glavno' : '')} disabled={ceka} onClick={() => pokreni(() => rijesi([p.id], o, o === 'iznos' ? iz : undefined), () => r.refresh(), 'Riješeno.')}>{t}</button>;
  const unos = (mj: string) => <input inputMode="decimal" aria-label={mj} placeholder={mj} value={iz} onChange={(e) => setIz(e.target.value)} style={{ flex: '1 1 130px', width: 'auto', minHeight: 40 }} />;
  return <div className="kartica" style={ceka ? { opacity: .5 } : undefined}><Glava p={p} /><p>{p.vrsta === 'visak' ? <>Za {p.godina}. je plaćeno <b>{km(p.iznos)}</b> više od vazife.</> : p.opis}{p.vrsta === 'stari_dug_bez_iznosa' && p.stare.length > 0 && <>. Dug za: <b>{p.stare.join(', ')}</b>.</>}</p>
    <div className="red">{p.vrsta === 'visak' ? <><B o="sljedeca" t="Za sljedeću godinu" g /><B o="dobrovoljno" t="Dobrovoljno" /><B o="pogresno" t="Pogrešan iznos" /></> : p.vrsta === 'stari_dug_bez_iznosa' ? <>{unos('KM po godini')}<B o="iznos" t="Upiši dug" g /><B o="placeno" t="Plaćeno" /><B o="otpis" t="Otpiši" /></> : p.vrsta === 'nejasna_uplata' ? <><B o="placeno" t="Plaćeno" g /><B o="nije" t="Nije plaćeno" /></> : p.vrsta === 'nedostaje_iznos' ? <>{unos('Plaćeno KM')}<B o="iznos" t="Sačuvaj" g /><B o="nije" t="Nije plaćeno" /></> : <><B o="potvrdi" t="Tačno je" g /><Link className="dugme malo" href={`/clanovi/${p.domacinstvo_id}`}>Ispravi</Link></>}</div>{greska && <p className="greska">{greska}</p>}</div>;
}
export function Dupli({ g }: { g: Prov[] }) {
  const { pokreni, ceka } = useRadnja(), r = useRouter();
  return <div className="kartica" style={ceka ? { opacity: .5 } : undefined}>{g.map((p) => <div key={p.id} style={{ display: 'grid', gap: 8 }}><Glava p={p} /><div className="red" style={{ alignItems: 'center' }}>{p.god.map((x) => <span key={x.godina} className="sitno">{x.godina}. <Stanje s={x.stanje} /></span>)}</div>{g.length > 1 && <List dugme="Zadrži ovaj upis" naslov="Spoji porodice" klasa="dugme malo">{(z) => <div className="obrazac"><p>Ostaje <b>{punoIme(p)}</b>, {p.podruznica} br. {p.redni_broj}. Uplate se spajaju, a višak ide na provjeru. Ovo se ne može vratiti.</p>{g.filter((x) => x.id !== p.id).map((x) => <button key={x.id} className="dugme glavno" style={{ whiteSpace: 'normal' }} onClick={() => pokreni(() => spoji(p.domacinstvo_id, x.domacinstvo_id), () => { z(); r.refresh(); }, 'Spojeno.')}>Spoji s {punoIme(x)}, {x.podruznica} br. {x.redni_broj}</button>)}</div>}</List>}</div>)}
    <button className="dugme" disabled={ceka} onClick={() => pokreni(() => rijesi(g.map((x) => x.id), 'potvrdi'), () => r.refresh(), 'Riješeno.')}>Ovo su različite porodice</button></div>;
}
export function SvePodjednako({ ids, km: iznos }: { ids: number[]; km: number }) { const { pokreni, ceka } = useRadnja(), r = useRouter(); return <List dugme={`Svih ${ids.length}: za sljedeću godinu`} naslov="Višak za sljedeću godinu">{(z) => <><p>{km(iznos)} viška kod {ids.length} porodica ubraja se u vazifu za narednu godinu.</p><button className="dugme glavno" disabled={ceka} onClick={() => pokreni(() => rijesi(ids, 'sljedeca'), () => { z(); r.refresh(); }, 'Sve je raspoređeno.')}>Potvrdi</button></>}</List>; }
export function Zavrsi({ ostalo, zavrseno }: { ostalo: number; zavrseno: boolean }) { const { pokreni, ceka } = useRadnja(), r = useRouter(); return <List dugme={zavrseno ? 'Ponovo otvori sređivanje' : 'Završi sređivanje'} naslov={zavrseno ? 'Ponovo otvori sređivanje' : 'Završi sređivanje'} klasa="dugme">{(z) => <><p>{zavrseno ? 'Ponovo će se moći mijenjati oznake sa papira.' : `${ostalo ? `Ostaje ${ostalo} neriješenih stavki; i dalje ćete ih moći rješavati. ` : ''}Izvještaji više neće imati napomenu da se podaci sređuju, a oznake sa papira se više neće moći mijenjati bez uplate.`}</p><button className="dugme glavno" disabled={ceka} onClick={() => pokreni(() => zavrsiSredjivanje(!zavrseno), () => { z(); r.refresh(); }, 'Sačuvano.')}>Potvrdi</button></>}</List>; }
