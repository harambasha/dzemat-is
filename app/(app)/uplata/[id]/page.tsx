import Link from 'next/link';
import { notFound } from 'next/navigation';
import { smije, trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import { datumBs, km, punoIme, vrijemeBs } from '@/lib/format';
import type { Param } from '@/lib/filteri';
import { Ikona } from '@/components/ikone';
import { Podijeli } from '@/components/podijeli';
import { Pregled } from '@/components/pregled';
import { Prilog } from '@/components/prilog';
import { Storno } from '@/components/storno';
import { Dio, Traka } from '@/components/ui';
export const metadata = { title: 'Uplata' };
export default async function Str({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Param> }) {
  const k = await trazi(), id = Number((await params).id), nova = (await searchParams).nova === '1', sql = baza();
  if (!Number.isInteger(id)) notFound();
  const [[u], st, pr] = await Promise.all([sql`select u.*, r.naziv as racun, k.ime as unio from uplate u left join racuni r on r.id=u.racun_id left join korisnici k on k.id=u.korisnik_id where u.id=${id}`, sql`select us.*, z.godina, d.prezime, d.otac, d.supruga, d.ime from uplata_stavke us join domacinstva d on d.id=us.domacinstvo_id left join zaduzenja z on z.id=us.zaduzenje_id where us.uplata_id=${id} order by us.id`, sql`select id from prilozi where uplata_id=${id} order by kreiran`]);
  if (!u) notFound();
  const god = [...new Set(st.filter((s) => s.vrsta === 'vazifa').map((s) => s.godina))].join(', '), unos = smije(k, 'unos');
  return <><Traka naslov={u.broj ? `Uplata ${u.broj}` : 'Uplata sa spiska'} nazad={st[0] ? `/clanovi/${st[0].domacinstvo_id}` : '/finansije'} /><div className="sadrzaj uzak">
    <div className="gotovo"><span style={u.stornirana ? { background: 'var(--crvena-s)', color: 'var(--crvena)' } : undefined}><Ikona n={u.stornirana ? 'x' : 'ok'} v={34} /></span><div className="veliko">{km(u.ukupno)}</div><b>{u.stornirana ? 'Stornirano' : u.platio}</b><small>{u.datum ? `${datumBs(u.datum)} · ${u.racun}` : 'Datum nije poznat, podatak je sa papira'}{u.iznos_eur ? ` · ${km(u.iznos_eur, false)} EUR` : ''}</small>{u.stornirana && <small>{u.storno_razlog}</small>}</div>
    {u.broj && !u.stornirana && <Podijeli url={`/api/potvrda/${id}`} tekst={`Potvrda ${u.broj}: ${god ? `vazifa za ${god}` : 'dobrovoljna uplata'}, ${km(u.ukupno)}. Hvala.`} />}
    <div className="redovi">{st.map((s) => <Link key={s.id} className="stavka" href={`/clanovi/${s.domacinstvo_id}`}><div className="t"><b>{s.vrsta === 'dobrovoljno' ? 'Dobrovoljna uplata' : s.vrsta === 'vazifa' ? `Vazifa ${s.godina}.` : `Višak uz ${s.godina}.`}</b><small>{punoIme(s as never)}</small></div><div className="d">{km(s.iznos)}</div></Link>)}</div>
    {(unos || pr.length > 0) && <Dio naslov="Slika uplatnice"><div className="kartica">{unos ? <Prilog ids={pr.map((p) => p.id)} na={{ uplata_id: id }} /> : <div className="red">{pr.map((p) => <Pregled key={p.id} url={`/api/prilozi/${p.id}`} naslov="Slika">Otvori sliku</Pregled>)}</div>}</div></Dio>}
    {u.napomena && <div className="kartica"><p>{u.napomena}</p></div>}
    <div className="red">{unos && nova && <Link className="dugme glavno" href="/uplata"><Ikona n="plus" v={20} />Nova uplata</Link>}{unos && !u.stornirana && <Storno id={id} uplata />}</div><p className="sitno">Upisao {u.unio ?? 'sistem'}, {vrijemeBs(u.kreirana)}</p></div></>;
}
