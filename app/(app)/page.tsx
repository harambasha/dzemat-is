import Link from 'next/link';
import { smije, trazi } from '@/lib/auth';
import { baza, transakcija } from '@/lib/db';
import { danas, datumBs, km, ovaGodina } from '@/lib/format';
import { otvoriGodinu } from '@/lib/poslovi/porodice';
import { listaNovca, postavke, rekapitulacija } from '@/lib/poslovi/upiti';
import { filterNovca } from '@/lib/filteri';
import { Ikona, Znak } from '@/components/ikone';
import { PrometRed } from '@/components/promet-red';
import { Brojka, Dio, Napredak, Prazno } from '@/components/ui';
export default async function Pocetna() {
  const k = await trazi(), sql = baza(), g = ovaGodina(), p = await postavke(sql);
  // Nova godina se otvara sama, pri prvoj posjeti.
  if (p.otvorena !== String(g)) await transakcija(async (tx) => { await tx`select pg_advisory_xact_lock(7713)`; await otvoriGodinu(tx, null, g); await tx`insert into postavke values ('otvorena', ${String(g)}) on conflict (kljuc) do update set vrijednost = excluded.vrijednost`; });
  const [rek, rac, l, [pr], stalni, [n]] = await Promise.all([rekapitulacija(sql, g), sql`select * from v_racuni where aktivan order by id`, listaNovca(sql, { ...filterNovca({}, '1990-01-01', danas()), po: 6 }), sql`select count(*)::int as n from provjere where not rijeseno`,
    sql`select s.*, v.naziv as vrsta from stalni_troskovi s join vrste v on v.id = s.vrsta_id where s.aktivan and s.sljedeci <= ${danas()}::date + 14 order by s.sljedeci limit 5`, sql`select count(*)::int as n from domacinstva`]);
  const s = (f: (x: typeof rek[number]) => number) => rek.reduce((a, x) => a + f(x), 0), nap = s((x) => x.naplaceno), nen = s((x) => x.nenaplaceno), pl = s((x) => x.platilo), ni = s((x) => x.nije), unos = smije(k, 'unos');
  return <><div className="hero"><div className="hero-g"><Znak v={44} /><div>{p.naziv_dzemata}<small>Selam, {k.ime.split(' ')[0]}</small></div></div>
    <div><p>Vazifa za {g}. godinu</p><div className="veliko">{km(nap)}</div></div><div style={{ display: 'grid', gap: 8 }}><Napredak a={pl} b={pl + ni} t="Platilo" /><p>Platilo {pl} od {pl + ni} porodica. Preostaje {km(nen)}.</p></div><Link className="hero-t" href="/clanovi?trazi=1"><Ikona n="trazi" v={22} />Nađi porodicu</Link></div>
    <div className="sadrzaj">{unos && <div className="precice"><Link href="/uplata"><span><Ikona n="ok" v={28} /></span>Uplata vazife</Link><Link href="/unos?vrsta=sergija"><span><Ikona n="sergija" v={28} /></span>Sergija</Link><Link href="/unos?smjer=izlaz"><span><Ikona n="izlaz" v={28} /></span>Trošak</Link><Link href="/izvjestaji"><span><Ikona n="izvjestaj" v={28} /></span>Izvještaji</Link></div>}
      {n.n === 0 && <Prazno t="Još nema porodica.">{smije(k, 'admin') ? <Link className="dugme glavno" href="/postavke?dio=uvoz">Uvezi spiskove</Link> : unos && <Link className="dugme glavno" href="/clanovi/nova">Dodaj porodicu</Link>}</Prazno>}
      {pr.n > 0 && unos && <Link href="/provjera" className="upozorenje"><Ikona n="provjera" /><span><b>{pr.n} stavki za provjeru</b>Nejasno sa papirnih spiskova</span><Ikona n="desno" v={20} /></Link>}
      <div className="dva"><div className="sadrzaj" style={{ padding: 0, width: '100%' }}>
        <Dio naslov="Računi"><div className="brojke">{rac.map((r) => <Brojka key={r.id} o={r.naziv} v={km(r.stanje)} />)}<Brojka o="Ukupno" v={km(rac.reduce((a, r) => a + r.stanje, 0))} boja="ze" /></div></Dio>
        {stalni.length > 0 && <Dio naslov="Uskoro za platiti"><div className="redovi">{stalni.map((x) => <Link key={x.id} className="stavka" href="/finansije?dio=stalni"><div className="t"><b>{x.vrsta}</b><small>{x.primalac ? x.primalac + ' · ' : ''}{x.sljedeci < danas() ? 'kasni od ' : ''}{datumBs(x.sljedeci)}</small></div><div className="d">{km(x.iznos)}</div></Link>)}</div></Dio>}
        <Dio naslov="Podružnice" desno={<Link className="veza" href="/izvjestaji/rekapitulacija">Rekapitulacija</Link>}><div className="redovi">{rek.map((x) => <Link key={x.id} className="stavka" href={`/clanovi?pod=${x.id}&stanje=neplaceno`}><div className="t"><b>{x.naziv}</b><small>Platilo {x.platilo} od {x.platilo + x.nije}</small><div style={{ marginTop: 7 }}><Napredak a={x.platilo} b={x.platilo + x.nije} t={x.naziv} /></div></div><div className="d"><small>nenaplaćeno</small>{km(x.nenaplaceno)}</div></Link>)}{!rek.length && <Prazno t="Nema podružnica." />}</div></Dio></div>
        <Dio naslov="Zadnji unosi" desno={<Link className="veza" href="/finansije">Svi</Link>}><div className="redovi">{l.redovi.map((x) => <PrometRed key={x.id} x={x} />)}{!l.redovi.length && <Prazno t="Prva uplata će se pojaviti ovdje." />}</div></Dio></div></div></>;
}
