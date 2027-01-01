'use client';
import { useEffect, useState } from 'react';
import { Ikona } from './ikone';
import { useObavijest } from './osnova';
import { Pregled, dohvati, predaj } from './pregled';
/** PDF se pripremi unaprijed, jer telefon dozvoljava dijeljenje samo odmah nakon dodira. */
export function Podijeli({ url, tekst, imena, excel }: { url: string; tekst: string; imena?: boolean; excel?: string }) {
  const [f, setF] = useState<File | null>(null), [los, setLos] = useState(false), [ex, setEx] = useState(false), javi = useObavijest();
  useEffect(() => { let ziv = true; setF(null); setLos(false); const t = setTimeout(() => dohvati(url).then((x) => ziv && setF(x), () => ziv && setLos(true)), 250); return () => { ziv = false; clearTimeout(t); }; }, [url]);
  const klik = async () => { if (f && !(await predaj(f, tekst))) javi({ tekst: 'PDF je preuzet. Priložite ga u WhatsApp ili Viber.' }); };
  const tabela = async () => { setEx(true); try { if (!(await predaj(await dohvati(excel!), tekst))) javi({ tekst: 'Excel je preuzet.' }); } catch { javi({ tekst: 'Excel se nije učitao. Pokušajte ponovo.', greska: true }); } setEx(false); };
  return <div className="podijeli"><div className="red"><button type="button" className="dugme glavno" disabled={!f} onClick={klik}><Ikona n="podijeli" v={20} />{f ? 'WhatsApp / Viber' : los ? 'PDF nije uspio' : 'Pripremam PDF…'}</button>
    <Pregled key={url} url={url} datoteka={f} naslov={tekst.split(/[,:]/)[0]}><Ikona n="pdf" v={20} />Otvori PDF</Pregled>{excel && <button type="button" className="dugme" disabled={ex} onClick={tabela}><Ikona n="excel" v={20} />{ex ? 'Pripremam…' : 'Excel'}</button>}</div>
    {imena && <p className="sitno">Sadrži imena i dugovanja. Ne šaljite u javne grupe.</p>}</div>;
}
