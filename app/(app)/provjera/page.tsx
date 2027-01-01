import Link from 'next/link';
import { smije, trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import { km, ovaGodina } from '@/lib/format';
import { upit, type Param } from '@/lib/filteri';
import { VRSTE_PROVJERA } from '@/lib/poslovi/provjere';
import { postavke, rekapitulacija } from '@/lib/poslovi/upiti';
import { Dupli, ProvjeraKartica, SvePodjednako, Zavrsi, type Prov } from '@/components/provjera';
import { Brojka, Napredak, Prazno, Strane, Traka } from '@/components/ui';
export const metadata = { title: 'Za provjeru' };
export default async function Str({ searchParams }: { searchParams: Promise<Param> }) {
  const k = await trazi('unos'), sp = await searchParams, sql = baza(), por = Number(sp.porodica) || 0, str = Math.max(1, Number(sp.str) || 1), po = 15;
  const [br, [uk], ps, rek] = await Promise.all([sql`select vrsta, count(*)::int as n, array_agg(id) as ids, sum(iznos) as iznos from provjere where not rijeseno group by vrsta order by 2 desc`, sql`select count(*)::int as n, count(*) filter (where rijeseno)::int as r from provjere`, postavke(sql), rekapitulacija(sql, ovaGodina() - 1)]);
  const v = por ? '' : br.find((x) => x.vrsta === sp.vrsta)?.vrsta ?? br[0]?.vrsta ?? '', dupli = v === 'moguci_dupli';
  const uslov = por ? sql`and p.domacinstvo_id = ${por}` : sql`and p.vrsta = ${v}`;
  const r = (await sql`select p.*, d.redni_broj, d.prezime, d.otac, d.supruga, d.ime, d.napomena, o.naziv as podruznica, (select id from prilozi where izvorna = p.fotografija) as slika, array(select godina from zaduzenja where domacinstvo_id=d.id and iznos is null and not otpisano and not oznaceno_placeno order by godina) as stare,
    (select coalesce(json_agg(json_build_object('godina', godina, 'stanje', stanje) order by godina), '[]') from v_zaduzenja where domacinstvo_id=d.id and godina >= ${ovaGodina() - 2}) as god
    from provjere p join domacinstva d on d.id=p.domacinstvo_id join podruznice o on o.id=d.podruznica_id where not p.rijeseno ${uslov} order by p.grupa, o.red, d.redni_broj, p.id ${dupli ? sql`` : sql`limit ${po} offset ${(str - 1) * po}`}`) as unknown as Prov[];
  const ost = uk.n - uk.r, vis = br.find((x) => x.vrsta === 'visak'), grupe = Map.groupBy(r.filter((x) => x.vrsta === 'moguci_dupli'), (x) => x.grupa);
  // Kad je otvorena jedna porodica, za par je potrebna cijela grupa.
  return <><Traka naslov="Za provjeru" pod={`Ostalo ${ost} od ${uk.n}`} nazad={por ? `/clanovi/${por}` : undefined} /><div className="sadrzaj" style={{ gap: 14 }}><Napredak a={uk.r} b={uk.n} t="Riješeno" />
    {!por && <div className="cipovi">{br.map((x) => <Link key={x.vrsta} scroll={false} className="cip" aria-current={x.vrsta === v ? 'page' : undefined} href={`/provjera?vrsta=${x.vrsta}`}>{VRSTE_PROVJERA[x.vrsta]} <b>{x.n}</b></Link>)}</div>}
    {v === 'visak' && vis && <SvePodjednako ids={vis.ids} km={vis.iznos} />}
    <div className="dva" style={{ gap: 14 }}>{r.filter((x) => x.vrsta !== 'moguci_dupli').map((p) => <ProvjeraKartica key={p.id} p={p} />)}{por ? grupe.size > 0 && <div className="kartica"><p>Mogući dupli upis.</p><Link className="dugme" href="/provjera?vrsta=moguci_dupli">Uporedi upise</Link></div> : [...grupe].map(([g, x]) => <Dupli key={g} g={x} />)}</div>
    {!r.length && <Prazno t={uk.n ? 'Sve je riješeno.' : 'Nema ništa za provjeru.'} />}{!por && !dupli && v && <Strane str={str} po={po} ukupno={br.find((x) => x.vrsta === v)!.n} href={(s) => '/provjera?' + upit({ vrsta: v, str: s })} />}
    {smije(k, 'admin') && uk.n > 0 && <details className="kartica"><summary>Zbirovi i završetak sređivanja</summary>{rek.map((x) => <div key={x.id} className="brojke"><Brojka o={x.naziv} v={`${x.platilo} / ${x.platilo + x.nije}`} /><Brojka o="Naplaćeno" v={km(x.naplaceno)} /><Brojka o="Nenaplaćeno" v={km(x.nenaplaceno)} /></div>)}<p className="sitno">Vazifa {ovaGodina() - 1}. Uporedite sa papirom prije završetka.</p><Zavrsi ostalo={ost} zavrseno={ps.sredjivanje !== 'da'} /></details>}</div></>;
}
