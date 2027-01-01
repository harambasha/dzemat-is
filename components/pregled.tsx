'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Ikona } from './ikone';
/** Podijeli ili preuzmi datoteku, bez napuštanja aplikacije. */
export async function predaj(f: File, tekst = '') {
  const spasi = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); };
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: f.name, text: tekst }); return true; } catch (e) { if ((e as Error).name === 'AbortError') return true; } }
  spasi(); return false;
}
export async function dohvati(url: string) {
  const r = await fetch(url); if (!r.ok) throw new Error((await r.json().catch(() => null))?.greska ?? 'Datoteka se nije učitala.');
  const b = await r.blob(); return new File([b], /filename="(.+?)"/.exec(r.headers.get('content-disposition') ?? '')?.[1] ?? (b.type === 'application/pdf' ? 'dokument.pdf' : 'slika.jpg'), { type: b.type });
}
/** PDF i slike se otvaraju u aplikaciji: instalirana aplikacija na telefonu ne zna prikazati PDF u novom prozoru. */
export function Pregled({ url, datoteka, naslov, children, klasa = 'dugme', oznaka }: { url: string; datoteka?: File | null; naslov: string; children: ReactNode; klasa?: string; oznaka?: string }) {
  const [o, setO] = useState(false);
  useEffect(() => { if (!o) return; history.pushState({ ...history.state, pregled: 1 }, ''); const n = () => setO(false); addEventListener('popstate', n); return () => removeEventListener('popstate', n); }, [o]);
  return <><button type="button" className={klasa} aria-label={oznaka} onClick={() => setO(true)}>{children}</button>{o && <Prozor url={url} datoteka={datoteka} naslov={naslov} zatvori={() => history.back()} />}</>;
}
function Prozor({ url, datoteka, naslov, zatvori }: { url: string; datoteka?: File | null; naslov: string; zatvori: () => void }) {
  const d = useRef<HTMLDialogElement>(null), [f, setF] = useState<File | null>(datoteka ?? null), [g, setG] = useState(''), [z, setZ] = useState(1);
  useEffect(() => { d.current?.showModal(); }, []);
  useEffect(() => { if (!f) dohvati(url).then(setF, (e) => setG(e instanceof TypeError ? 'Nema interneta.' : (e as Error).message)); }, [f, url]);
  return <dialog ref={d} className="pregled" aria-label={naslov} onCancel={(e) => { e.preventDefault(); zatvori(); }}><header><button type="button" className="nazad" aria-label="Nazad" onClick={zatvori}><Ikona n="nazad" /></button><b>{naslov}</b><button type="button" className="nazad" aria-label={z > 1 ? 'Umanji' : 'Uvećaj'} onClick={() => setZ(z > 1 ? 1 : 2)}><Ikona n={z > 1 ? 'minus' : 'plus'} /></button><button type="button" className="nazad" aria-label="Podijeli" disabled={!f} onClick={() => f && predaj(f, naslov)}><Ikona n="podijeli" /></button></header>
    <div className="pregled-t">{g ? <p className="greska" role="alert">{g}</p> : !f ? <p>Učitavam…</p> : f.type === 'application/pdf' ? <Pdf f={f} z={z} greska={setG} /> : <Slika f={f} z={z} naslov={naslov} />}</div></dialog>;
}
function Slika({ f, z, naslov }: { f: File; z: number; naslov: string }) { const [u, setU] = useState(''); useEffect(() => { const x = URL.createObjectURL(f); setU(x); return () => URL.revokeObjectURL(x); }, [f]); return u ? <img src={u} alt={naslov} style={{ width: z * 100 + '%' }} /> : null; }
type Dok = import('pdfjs-dist').PDFDocumentProxy;
function Pdf({ f, z, greska }: { f: File; z: number; greska: (t: string) => void }) {
  const [dok, setDok] = useState<Dok | null>(null), [omjer, setOmjer] = useState(1.414);
  useEffect(() => {
    let ziv = true, x: Dok | undefined;
    (async () => { const p = await import('pdfjs-dist/legacy/build/pdf.mjs'); p.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'; x = await p.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise; const v = (await x.getPage(1)).getViewport({ scale: 1 }); if (ziv) { setOmjer(v.height / v.width); setDok(x as Dok); } })().catch((e) => { console.error(e); if (ziv) greska('PDF se ne može prikazati. Dodirnite Podijeli i otvorite ga u drugoj aplikaciji.'); });
    return () => { ziv = false; x?.loadingTask.destroy().catch(() => {}); };
  }, [f, greska]);
  return dok ? <>{Array.from({ length: dok.numPages }, (_, i) => <Strana key={i + ':' + z} dok={dok} n={i + 1} z={z} omjer={omjer} />)}</> : <p>Učitavam…</p>;
}
/** Crta samo strane blizu ekrana, da dug spisak ne potroši memoriju telefona. */
function Strana({ dok, n, z, omjer }: { dok: Dok; n: number; z: number; omjer: number }) {
  const r = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = r.current!; let posao: { cancel: () => void } | undefined, ziv = true;
    const io = new IntersectionObserver(async ([e]) => {
      posao?.cancel(); posao = undefined;
      if (!e.isIntersecting) { c.width = c.height = 0; return; }
      try { const s = await dok.getPage(n); if (!ziv) return; const v = s.getViewport({ scale: 1 }), m = (c.clientWidth * Math.min(devicePixelRatio, 2.5)) / v.width, w = s.getViewport({ scale: Math.min(m, 2600 / v.width) }); c.width = w.width; c.height = w.height; const t = s.render({ canvas: c, viewport: w }); posao = t; await t.promise; } catch (x) { if ((x as Error).name !== 'RenderingCancelledException') console.error(x); }
    }, { root: c.closest('.pregled-t'), rootMargin: '600px' });
    io.observe(c); return () => { ziv = false; io.disconnect(); posao?.cancel(); };
  }, [dok, n]);
  return <canvas ref={r} aria-label={`Strana ${n}`} role="img" style={{ width: z * 100 + '%', aspectRatio: `1 / ${omjer}` }} />;
}
