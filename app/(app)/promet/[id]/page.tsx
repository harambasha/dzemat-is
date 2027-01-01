import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { smije, trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import { danas, datumBs, km, vrijemeBs } from '@/lib/format';
import { sifre } from '@/lib/poslovi/sifre';
import { Ikona } from '@/components/ikone';
import { Pregled } from '@/components/pregled';
import { Prilog } from '@/components/prilog';
import { Plati } from '@/components/finansije';
import { Storno } from '@/components/storno';
import { Dio, Traka } from '@/components/ui';
import { Unos } from '@/components/unos';
export const metadata = { title: 'Zapis' };
export default async function Str({ params }: { params: Promise<{ id: string }> }) {
  const k = await trazi(), id = Number((await params).id), sql = baza(); if (!Number.isInteger(id)) notFound();
  const [[t], pr, s] = await Promise.all([sql`select t.*, v.naziv as vrsta, n.naziv as namjena, r.naziv as racun, k.ime as unio, p.naziv as podruznica from transakcije t join vrste v on v.id=t.vrsta_id join namjene n on n.id=t.namjena_id join racuni r on r.id=t.racun_id left join podruznice p on p.id=t.podruznica_id left join korisnici k on k.id=t.korisnik_id where t.id=${id}`, sql`select id from prilozi where transakcija_id=${id} order by kreiran`, sifre(sql)]);
  if (!t) notFound(); if (t.uplata_id) redirect(`/uplata/${t.uplata_id}`);
  const u = smije(k, 'unos'), red = ([['Vrsta', t.vrsta], ['Namjena', t.namjena], ['Račun', t.racun], ['Prilika', t.prilika], ['Podružnica', t.podruznica], ['Opis', t.opis], ['Rok', t.rok && datumBs(t.rok)]] as const).filter(([, v]) => v);
  return <><Traka naslov={t.smjer === 'ulaz' ? 'Ulaz' : 'Trošak'} nazad="/finansije" /><div className="sadrzaj uzak"><div className="gotovo"><div className="veliko">{t.smjer === 'ulaz' ? '+' : '−'}{km(t.iznos)}</div><b>{t.naziv || t.prilika || t.vrsta}</b><small>{datumBs(t.datum)}{t.status === 'ceka' ? ' · čeka plaćanje' : ''}{t.iznos_eur ? ` · ${km(t.iznos_eur, false)} EUR` : ''}</small>{t.stornirana && <b style={{ color: 'var(--crvena)' }}>Stornirano: {t.storno_razlog}</b>}{t.status === 'ceka' && u && !t.stornirana && <Plati id={id} danas={danas()} />}</div>
    <div className="redovi">{red.map(([n, v]) => <div key={n} className="stavka"><div className="t"><small>{n}</small><b>{v}</b></div></div>)}{t.domacinstvo_id && <Link className="stavka" href={`/clanovi/${t.domacinstvo_id}`}><div className="t"><b>Otvori porodicu</b></div><Ikona n="desno" v={20} /></Link>}</div>
    {(u || pr.length > 0) && <Dio naslov="Slika računa"><div className="kartica">{u ? <Prilog ids={pr.map((p) => p.id)} na={{ transakcija_id: id }} /> : <div className="red">{pr.map((p) => <Pregled key={p.id} url={`/api/prilozi/${p.id}`} naslov="Slika">Otvori sliku</Pregled>)}</div>}</div></Dio>}
    {u && !t.stornirana && <><details className="kartica"><summary>Izmijeni podatke</summary><Unos s={s} smjer={t.smjer} danas={danas()} postojeci={{ id, vrsta_id: t.vrsta_id, namjena_id: t.namjena_id, racun_id: t.racun_id, podruznica_id: t.podruznica_id ?? '', datum: t.datum, iznos: String(t.iznos).replace('.', ','), naziv: t.naziv, opis: t.opis, prilika: t.prilika }} /></details><div className="red"><Storno id={id} /></div></>}<p className="sitno">Upisao {t.unio ?? 'sistem'}, {vrijemeBs(t.kreirana)}</p></div></>;
}
