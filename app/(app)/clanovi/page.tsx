import Link from 'next/link';
import { smije, trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import { STATUSI, km, ovaGodina } from '@/lib/format';
import { filterClanova, upit, type Param } from '@/lib/filteri';
import { listaClanova, postavke } from '@/lib/poslovi/upiti';
import { ListaClanova } from '@/components/clanovi';
import { CipIzbor, Cipovi, Pretraga } from '@/components/filteri-url';
import { Ikona } from '@/components/ikone';
import { Brojka, Prazno, Strane, Traka } from '@/components/ui';
import { DijeliList } from '@/components/dijeli-list';
export const metadata = { title: 'Članovi' };
export default async function Str({ searchParams }: { searchParams: Promise<Param> }) {
  const k = await trazi(), sp = await searchParams, f = filterClanova(sp, ovaGodina()), sql = baza(), unos = smije(k, 'unos');
  const [l, pod, god, ps] = await Promise.all([listaClanova(sql, f), sql`select id, naziv from podruznice order by red`, sql`select distinct godina from zaduzenja union select ${ovaGodina()}::int order by 1 desc`, postavke(sql)]);
  const { str: _s, po: _p, ...bez } = f, q = upit(bez), href = (s: number, po = f.po) => `/clanovi?${upit({ ...bez, str: s, po, uredi: sp.uredi === '1' })}`;
  const alat = <><DijeliList url={`/api/izvjestaj/clanovi?${q}`} excel={`/api/izvjestaj/clanovi?${q}&format=xlsx`} />{unos && <Link className="dugme malo desk" style={{ alignContent: 'center' }} href={`/clanovi?${q}${sp.uredi === '1' ? '' : '&uredi=1'}`}>{sp.uredi === '1' ? 'Završi uređivanje' : 'Uredi u tabeli'}</Link>}</>;
  return <><Traka naslov="Članovi" desno={unos && <Link className="dugme" href={`/clanovi/nova${f.pod ? '?pod=' + f.pod : ''}`}><Ikona n="plus" v={20} />Dodaj</Link>} /><div className="sadrzaj" style={{ gap: 12 }}>
    <Pretraga mjesto="Ime, nadimak, broj, telefon" polja={[{ n: 'pod', oznaka: 'Podružnica', tip: 'izbor', izbor: pod.map((p) => ({ v: p.id, t: p.naziv })) }, { n: 'god', oznaka: 'Godina', tip: 'izbor', izbor: god.map((g) => ({ v: g.godina, t: g.godina + '.' })) }, { n: 'stanje', oznaka: 'Vazifa', tip: 'izbor', izbor: [{ v: 'placeno', t: 'Plaćeno' }, { v: 'neplaceno', t: 'Neplaćeno' }, { v: 'djelimicno', t: 'Djelimično' }, { v: 'otpisano', t: 'Otpisano' }, { v: 'bez', t: 'Nije zaduženo' }] }, { n: 'status', oznaka: 'Status', tip: 'izbor', izbor: [...Object.entries(STATUSI).map(([v, t]) => ({ v, t })), { v: 'svi', t: 'Svi' }] }, { n: 'sort', oznaka: 'Poredaj', tip: 'izbor', izbor: [{ v: 'redni', t: 'Po rednom broju' }, { v: 'ime', t: 'Po abecedi' }, { v: 'dug', t: 'Najveći dug' }] }]} />
    <div className="cipovi"><CipIzbor n="pod" sve="Sve podružnice" izbor={pod.map((p) => [String(p.id), p.naziv])} /><Cipovi n="stanje" izbor={[['neplaceno', 'Neplaćeno'], ['placeno', 'Plaćeno']]} /><Cipovi n="brzi" izbor={[['stari', 'Stari dug'], ['pet', '5+ godina'], ['provjera', 'Za provjeru'], ['telefon', 'Bez telefona']]} /></div>
    <div className="brojke"><Brojka o={`Platilo ${f.god}.`} v={`${l.zbir.platilo} / ${l.zbir.ukupno}`} boja="ze" /><Brojka o="Naplaćeno" v={km(l.zbir.naplaceno)} /><Brojka o="Ukupan dug" v={km(l.zbir.dug)} boja="cr" /></div>
    {l.redovi.length ? <ListaClanova alat={alat} redovi={l.redovi} ukupno={l.zbir.ukupno} filter={q} god={f.god} podruznice={pod as never} unos={unos} uredi={unos && sp.uredi === '1'} sredjivanje={ps.sredjivanje === 'da'} /> : <Prazno t="Nema porodica za ove filtere."><Link className="dugme" href="/clanovi">Očisti filtere</Link></Prazno>}
    {l.zbir.ukupno > l.redovi.length && f.str === 1 && f.po < 1000 && <Link className="dugme mob" style={{ textAlign: 'center', alignContent: 'center' }} scroll={false} replace href={href(1, f.po + 50)}>Učitaj još ({l.zbir.ukupno - l.redovi.length})</Link>}
    <div className="desk"><Strane str={f.str} po={f.po} ukupno={l.zbir.ukupno} href={href} /></div></div></>;
}
