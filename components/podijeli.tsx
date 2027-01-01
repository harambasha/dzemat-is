'use client';
import { useEffect, useRef, useState } from 'react';
import { Ikona } from './ikone';
import { useObavijest } from './osnova';
/** PDF se pripremi unaprijed, jer telefon dozvoljava dijeljenje samo odmah nakon dodira. */
export function Podijeli({ url, tekst, imena, excel }: { url: string; tekst: string; imena?: boolean; excel?: string }) {
  const [f, setF] = useState<File | null>(null), [los, setLos] = useState(false), javi = useObavijest(), zadnji = useRef('');
  useEffect(() => {
    let ziv = true; zadnji.current = url; setF(null); setLos(false);
    const t = setTimeout(() => fetch(url).then(async (r) => { if (!r.ok) throw 0; const n = /filename="(.+?)"/.exec(r.headers.get('content-disposition') ?? '')?.[1] ?? 'izvjestaj.pdf', b = await r.blob(); if (ziv) setF(new File([b], n, { type: 'application/pdf' })); }).catch(() => ziv && setLos(true)), 250);
    return () => { ziv = false; clearTimeout(t); };
  }, [url]);
  const spasi = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(f!); a.download = f!.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  async function klik() {
    if (!f) return;
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: f.name, text: tekst }); } catch (e) { if ((e as Error).name !== 'AbortError') spasi(); } } else { spasi(); javi({ tekst: 'PDF je preuzet. Priložite ga u WhatsApp ili Viber.' }); }
  }
  return <div className="podijeli"><div className="red"><button type="button" className="dugme glavno" disabled={!f} onClick={klik}><Ikona n="podijeli" v={20} />{f ? 'WhatsApp / Viber' : los ? 'PDF nije uspio' : 'Pripremam PDF…'}</button>
    <a className="dugme" href={url} target="_blank" rel="noreferrer"><Ikona n="pdf" v={20} />Otvori PDF</a>{excel && <a className="dugme" href={excel}><Ikona n="excel" v={20} />Excel</a>}</div>
    {imena && <p className="sitno">Sadrži imena i dugovanja. Ne šaljite u javne grupe.</p>}</div>;
}
