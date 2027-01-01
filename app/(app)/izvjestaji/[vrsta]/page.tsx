import { notFound } from 'next/navigation';
import { trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import { danas, ovaGodina } from '@/lib/format';
import { filterIzvjestaja, upit, type Param } from '@/lib/filteri';
import { ispisi } from '@/lib/ispis';
import { IZVJESTAJI, izvjestaj } from '@/lib/poslovi/izvjestaji';
import { postavke } from '@/lib/poslovi/upiti';
import { IzvFilter } from '@/components/filteri-url';
import { Podijeli } from '@/components/podijeli';
import { Prazno, Traka } from '@/components/ui';
import type { Polje } from '@/components/osnova';
export default async function Str({ params, searchParams }: { params: Promise<{ vrsta: string }>; searchParams: Promise<Param> }) {
  await trazi(); const { vrsta } = await params, d = Object.hasOwn(IZVJESTAJI, vrsta) ? IZVJESTAJI[vrsta] : null; if (!d?.grupa) notFound();
  const f = filterIzvjestaja(await searchParams, ovaGodina(), danas()), sql = baza(), [iz, pod, ps] = await Promise.all([izvjestaj(sql, vrsta, f), sql`select id as v, naziv as t from podruznice order by red`, postavke(sql)]);
  const sve: Record<string, Polje> = { god: { n: 'god', oznaka: 'Godina', tip: 'broj' }, od: { n: 'od', oznaka: 'Od', tip: 'date' }, do: { n: 'do', oznaka: vrsta === 'dnevni' ? 'Datum' : 'Do', tip: 'date' }, pod: { n: 'pod', oznaka: 'Podružnica', tip: 'izbor', izbor: pod as never }, min: { n: 'min', oznaka: 'Najmanje neplaćenih godina', tip: 'broj' }, zbir: { n: 'zbir', oznaka: 'Samo zbirovi, bez imena', tip: 'da' } };
  const v = { god: f.god, od: f.od, do: f.do, pod: f.pod || '', min: f.min, zbir: f.zbir ? '1' : '' } as Record<string, unknown>, q = upit(Object.fromEntries(d.polja.map((p) => [p, v[p]]))), pod2 = new Set(iz.podebljani), max = 300;
  return <><Traka naslov={d.naziv} nazad="/izvjestaji" /><div className="sadrzaj" style={{ gap: 14 }}><IzvFilter polja={d.polja.map((p) => sve[p])} pocetno={Object.fromEntries(d.polja.map((p) => [p, String(v[p])]))} />
    <Podijeli url={`/api/izvjestaj/${vrsta}?${q}`} excel={`/api/izvjestaj/${vrsta}?${q}${q ? '&' : ''}format=xlsx`} tekst={`${iz.naslov}, ${iz.podnaslov}`} imena={iz.imena} />
    <div><h2>{iz.naslov}</h2><p className="sitno">{iz.podnaslov}{ps.sredjivanje === 'da' ? ' · podaci se još sređuju' : ''}</p>{iz.napomena && <p className="sitno">{iz.napomena}</p>}</div>
    {iz.redovi.length ? <div className="tabela"><table><thead><tr>{iz.kolone.map((k) => <th key={k.naziv} className={k.tip ? 'd' : ''}>{k.naziv}</th>)}</tr></thead><tbody>{iz.redovi.slice(0, max).map((r, i) => <tr key={i} className={pod2.has(i) ? 'b' : ''}>{r.map((c, j) => <td key={j} className={iz.kolone[j].tip ? 'd' : ''}>{ispisi(c, iz.kolone[j])}</td>)}</tr>)}</tbody>{iz.zbir && <tfoot><tr>{iz.zbir.map((c, j) => <td key={j} className={iz.kolone[j].tip ? 'd' : ''}>{ispisi(c, iz.kolone[j])}</td>)}</tr></tfoot>}</table></div> : <Prazno t="Nema podataka za ovaj izbor." />}{iz.redovi.length > max && <p className="sitno">Prikazano prvih {max} od {iz.redovi.length} redova. PDF i Excel sadrže sve.</p>}</div></>;
}
