'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
type Ponuda = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Stanje = 'ceka' | 'spremno' | 'rucno' | 'iphone' | 'drugi' | 'gotovo';
export function Instaliraj() {
  const [s, setS] = useState<Stanje>('ceka'), [p, setP] = useState<Ponuda | null>(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    if (matchMedia('(display-mode: standalone)').matches) { setS('gotovo'); return; }
    if (/iPhone|iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1)) { setS('iphone'); return; }
    if (/Android/.test(ua) && /; wv\)|Viber|WhatsApp|FBAN|FBAV|Instagram/i.test(ua)) { setS('drugi'); return; }
    const ponuda = (e: Event) => { e.preventDefault(); setP(e as Ponuda); setS('spremno'); }, kraj = () => setS('gotovo'), t = setTimeout(() => setS((x) => (x === 'ceka' ? 'rucno' : x)), 4000);
    addEventListener('beforeinstallprompt', ponuda); addEventListener('appinstalled', kraj);
    return () => { clearTimeout(t); removeEventListener('beforeinstallprompt', ponuda); removeEventListener('appinstalled', kraj); };
  }, []);
  const klik = async () => { if (!p) return; await p.prompt(); const r = await p.userChoice; setP(null); setS(r.outcome === 'accepted' ? 'gotovo' : 'rucno'); };
  return <div className="obrazac">
    {s === 'ceka' || s === 'spremno' ? <button className="dugme glavno" style={{ minHeight: 56, fontSize: 18 }} disabled={!p} onClick={klik}>{p ? 'Instaliraj' : 'Pripremam…'}</button>
      : s === 'gotovo' ? <><p><b>Aplikacija je instalirana.</b> Na telefonu potražite zelenu ikonu „Džemat“ i otvorite je.</p><Link className="dugme glavno" href="/">Otvori</Link></>
        : s === 'drugi' ? <><p>Ovaj prozor ne može instalirati aplikaciju. Otvorite stranicu u Chromeu.</p><a className="dugme glavno" href={`intent://${location.host}/instaliraj#Intent;scheme=https;package=com.android.chrome;end`}>Otvori u Chromeu</a></>
          : s === 'iphone' ? <ol className="koraci"><li>Otvorite ovu stranicu u Safariju.</li><li>Dodirnite <b>Podijeli</b> (kvadrat sa strelicom).</li><li>Izaberite <b>Dodaj na početni ekran</b>, pa <b>Dodaj</b>.</li></ol>
            : <><p>Ako je aplikacija već instalirana, otvorite zelenu ikonu „Džemat“. Ako nije:</p><ol className="koraci"><li>U Chromeu dodirnite <b>⋮</b> gore desno.</li><li>Izaberite <b>Instaliraj aplikaciju</b> ili <b>Dodaj na početni ekran</b>.</li></ol></>}
  </div>;
}
