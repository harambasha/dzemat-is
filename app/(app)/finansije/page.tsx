import Link from 'next/link';
import { smije, trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import { danas, datumBs, km, ovaGodina } from '@/lib/format';
import { filterNovca, upit, type Param } from '@/lib/filteri';
import { listaNovca } from '@/lib/poslovi/upiti';
import { Cipovi, Pretraga } from '@/components/filteri-url';
import { Prebaci, Prenos, Stalni, Vrati } from '@/components/finansije';
import { PrometRed } from '@/components/promet-red';
import { Brojka, Dio, Napredak, Prazno, Strane, Traka } from '@/components/ui';
export const metadata = { title: 'Finansije' };
const D = [['', 'Promet'], ['namjene', 'Namjene'], ['racuni', 'Računi'], ['stalni', 'Stalni']];
export default async function Str({ searchParams }: { searchParams: Promise<Param> }) {
  const k = await trazi(), sp = await searchParams, dio = String(sp.dio ?? ''), unos = smije(k, 'unos'), sql = baza();
  return <><Traka naslov="Finansije" /><div className="sadrzaj" style={{ gap: 14 }}><div className="segment">{D.map(([v, t]) => <Link key={v} href={'/finansije' + (v ? '?dio=' + v : '')} aria-current={dio === v ? 'page' : undefined}>{t}</Link>)}</div>{dio === 'namjene' ? <Namjene unos={unos} /> : dio === 'racuni' ? <Racuni unos={unos} /> : dio === 'stalni' ? <St unos={unos} /> : <Promet sp={sp} />}</div></>;
  async function Promet({ sp }: { sp: Param }) {
    const f = filterNovca(sp, `${ovaGodina()}-01-01`, danas()), [l, v, n, r] = await Promise.all([listaNovca(sql, f), sql`select id, naziv from vrste order by smjer desc, id`, sql`select id, naziv from namjene order by id`, sql`select id, naziv from racuni order by id`]), i = (x: typeof v) => x.map((q) => ({ v: q.id, t: q.naziv }));
    return <><Pretraga mjesto="Ko, opis ili broj potvrde" polja={[{ n: 'od', oznaka: 'Od datuma', tip: 'date' }, { n: 'do', oznaka: 'Do datuma', tip: 'date' }, { n: 'vrsta', oznaka: 'Vrsta', tip: 'izbor', izbor: i(v) }, { n: 'namjena', oznaka: 'Namjena', tip: 'izbor', izbor: i(n) }, { n: 'racun', oznaka: 'Račun', tip: 'izbor', izbor: i(r) }, { n: 'storno', oznaka: 'Prikaži stornirano', tip: 'da' }]} />
      <div className="cipovi"><Cipovi n="smjer" izbor={[['ulaz', 'Ulazi'], ['izlaz', 'Troškovi']]} /><Cipovi n="ceka" izbor={[['1', 'Čeka plaćanje']]} /><Cipovi n="prilog" izbor={[['ne', 'Bez slike']]} /></div>
      <div className="brojke"><Brojka o="Ulazi" v={km(l.zbir.ulaz)} boja="ze" /><Brojka o="Troškovi" v={km(l.zbir.izlaz)} boja="cr" /><Brojka o="Razlika" v={km(l.zbir.ulaz - l.zbir.izlaz)} /></div><p className="sitno">{f.ceka ? 'Svi neplaćeni računi' : `${datumBs(f.od)} – ${datumBs(f.do)}`}</p>
      {l.redovi.length ? <div className="redovi">{l.redovi.map((x) => <PrometRed key={x.id} x={x} />)}</div> : <Prazno t="Nema zapisa za ovaj izbor." />}<Strane str={f.str} po={f.po} ukupno={l.zbir.ukupno} href={(s) => '/finansije?' + upit({ ...f, po: '', str: s })} /></>;
  }
  async function Namjene({ unos }: { unos: boolean }) {
    const [n, p] = await Promise.all([sql`select * from v_namjene order by tip desc, id`, sql`select p.*, a.naziv as iz, b.naziv as u from prebacivanja p join namjene a on a.id=p.iz_namjene join namjene b on b.id=p.u_namjenu order by p.id desc limit 20`]);
    return <><Dio naslov="Redovno" desno={unos && <Prebaci danas={danas()} namjene={n.map((x) => ({ v: x.id, t: x.naziv }))} />}><div className="redovi">{n.filter((x) => x.tip === 'redovna').map((x) => <Link key={x.id} className="stavka" href={`/finansije?namjena=${x.id}`}><div className="t"><b>{x.naziv}</b><small>ušlo {km(x.uslo)} · izašlo {km(x.izaslo)}</small></div><div className="d">{km(x.stanje)}</div></Link>)}</div></Dio>
      <Dio naslov="Akcije"><div className="redovi">{n.filter((x) => x.tip === 'akcija').map((x) => <Link key={x.id} className="stavka" href={`/finansije?namjena=${x.id}`}><div className="t"><b>{x.naziv}</b><small>{x.status === 'zakljucena' ? 'zaključena · ' : ''}prikupljeno {km(x.pocetno + x.uslo)}{x.cilj ? ` od ${km(x.cilj)}` : ''}</small>{x.cilj > 0 && <div style={{ marginTop: 7 }}><Napredak a={x.pocetno + x.uslo} b={x.cilj} t={x.naziv} /></div>}</div><div className="d"><small>na stanju</small>{km(x.stanje)}</div></Link>)}</div></Dio>
      {p.length > 0 && <Dio naslov="Prebacivanja"><div className="redovi">{p.map((x) => <div key={x.id} className="stavka"><div className="t"><b>{x.iz} → {x.u}</b><small>{datumBs(x.datum)} · {x.razlog}{x.pozajmica ? ` · pozajmica, vraćeno ${km(x.vraceno)}` : ''}</small></div><div className="d">{km(x.iznos)}</div>{unos && x.pozajmica && x.vraceno < x.iznos && <Vrati id={x.id} />}</div>)}</div></Dio>}</>;
  }
  async function Racuni({ unos }: { unos: boolean }) {
    const [r, p] = await Promise.all([sql`select * from v_racuni order by id`, sql`select p.*, a.naziv as sa, b.naziv as na from prenosi p join racuni a on a.id=p.sa_racuna join racuni b on b.id=p.na_racun order by p.id desc limit 20`]);
    return <><Dio naslov="Stanje" desno={unos && <Prenos danas={danas()} racuni={r.map((x) => ({ v: x.id, t: x.naziv }))} />}><div className="redovi">{r.map((x) => <Link key={x.id} className="stavka" href={`/finansije?racun=${x.id}`}><div className="t"><b>{x.naziv}</b><small>početno {km(x.pocetno)}</small></div><div className="d">{km(x.stanje)}</div></Link>)}</div></Dio>{p.length > 0 && <Dio naslov="Prenosi"><div className="redovi">{p.map((x) => <div key={x.id} className="stavka"><div className="t"><b>{x.sa} → {x.na}</b><small>{datumBs(x.datum)}</small></div><div className="d">{km(x.iznos)}</div></div>)}</div></Dio>}</>;
  }
  async function St({ unos }: { unos: boolean }) {
    const [s, v, r] = await Promise.all([sql`select s.*, v.naziv as vrsta from stalni_troskovi s join vrste v on v.id=s.vrsta_id where s.aktivan order by s.sljedeci`, sql`select id as v, naziv as t from vrste where smjer='izlaz' and aktivna and namjena_id is not null order by id`, sql`select id as v, naziv as t from racuni where aktivan order by id`]), z = { vrste: v as never, racuni: r as never, danas: danas() };
    return <Dio naslov="Stalni troškovi" desno={unos && <Stalni {...z} />}>{s.length ? <div className="redovi">{s.map((x) => <div key={x.id} className="stavka" style={{ flexWrap: 'wrap' }}><div className="t"><b>{x.vrsta}</b><small>{x.primalac ? x.primalac + ' · ' : ''}{x.sljedeci < danas() ? 'kasni od ' : 'sljedeće '}{datumBs(x.sljedeci)}</small></div><div className="d">{km(x.iznos)}</div>{unos && <Stalni {...z} s={{ id: x.id, vrsta_id: x.vrsta_id, primalac: x.primalac, iznos: x.iznos, ucestalost: x.ucestalost, sljedeci: x.sljedeci }} />}</div>)}</div> : <Prazno t="Dodajte platu, struju i druge redovne troškove. Aplikacija će vas podsjetiti kad dođu na red." />}</Dio>;
  }
}
