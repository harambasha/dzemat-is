import type { Tx } from '../db';
import { Greska } from '../greska';
import { zapisi } from './porodice';

type God = { godina: number; zaduzenje: number | null; uplaceno: number | null; placeno: boolean };
export type Red = {
  izvorni_id: string; podruznica: string; redni_broj: number; prezime: string; ime_roditelja_ili_muza: string | null; odnos: string | null; ime: string; status: string;
  godine: God[]; stari_dug: { zapis: string; placeno: boolean } | null; napomena: string | null; fotografija: string; moguci_dupli_grupa: number | null; premjesten_u?: string;
  provjere: { vrsta: string; godina?: number; iznos?: number; opis?: string }[];
};
export function provjeriDatoteku(x: unknown): Red[] {
  if (!Array.isArray(x) || !x.length || x.some((r) => !r || typeof r.izvorni_id !== 'string' || typeof r.podruznica !== 'string' || typeof r.prezime !== 'string' || !Array.isArray(r.godine) || !Array.isArray(r.provjere)))
    throw new Greska('Ovo nije ispravna datoteka vazife_uvoz.json.');
  return x as Red[];
}
/**
 * Spisak je prepisan dok je za sve godine pisalo 60 KM. Ovdje se usklađuje s iznosima iz postavki:
 * ko nije platio duguje važeći iznos, ko je platio ostaje plaćen, a višak je samo ono preko važećeg iznosa.
 */
export function uskladi(redovi: Red[], cijene: Map<number, number>): Red[] {
  const osnova = cijene.get(2026) ?? 60;
  return redovi.map((r) => {
    if (r.godine.some((g) => g.zaduzenje != null && g.zaduzenje !== osnova)) return r; // poseban iznos
    const godine = r.godine.map((g) => { const c = cijene.get(g.godina) ?? osnova; return c === osnova ? g : { ...g, zaduzenje: g.placeno && g.uplaceno && g.uplaceno >= (g.zaduzenje ?? osnova) ? Math.min(g.uplaceno, c) : c }; });
    const visak = (god?: number) => { const g = godine.find((x) => x.godina === god); return (g?.uplaceno ?? 0) - (g?.zaduzenje ?? 0); };
    return { ...r, godine, provjere: r.provjere.filter((p) => p.vrsta !== 'visak' || visak(p.godina) > 0).map((p) => (p.vrsta === 'visak' ? { ...p, iznos: visak(p.godina) } : p)) };
  });
}
export const cijene = async (tx: Tx) => new Map((await tx`select godina, iznos from iznosi_po_godini`).map((x) => [x.godina as number, Number(x.iznos)]));
/** Zbirovi za provjeru prije uvoza, isti račun kao u kontrolnoj tabeli. */
export function sazetak(redovi: Red[], godina = 2026) {
  const m = new Map<string, { podruznica: string; redova: number; platilo: number; nije: number; naplaceno: number; nenaplaceno: number }>();
  for (const r of redovi) {
    const s = m.get(r.podruznica) ?? { podruznica: r.podruznica, redova: 0, platilo: 0, nije: 0, naplaceno: 0, nenaplaceno: 0 };
    m.set(r.podruznica, s); s.redova++;
    if (r.status === 'premjesten' || r.status === 'precrtan') continue;
    const g = r.godine.find((x) => x.godina === godina);
    if (g?.placeno) { s.platilo++; s.naplaceno += g.uplaceno ?? 0; } else if (g && r.status === 'aktivan') { s.nije++; s.nenaplaceno += g.zaduzenje ?? 0; }
  }
  return [...m.values()];
}
const STATUS: Record<string, string> = { aktivan: 'aktivan', ispisan: 'ispisan', oslobodjen: 'oslobodjen' };
/** „2024/25“ → 2024 i 2025. Bez godine → 2025. */
export function godineDuga(zapis: string): number[] {
  const g = new Set<number>();
  for (const m of zapis.matchAll(/\b(20\d\d)(?:\s*[/-]\s*(20)?(\d\d))?\b/g)) {
    const a = Number(m[1]), b = m[3] ? 2000 + Number(m[3]) : a;
    for (let i = a; i <= b && i - a < 20; i++) g.add(i);
  }
  return g.size ? [...g] : [2025];
}
async function umetni(tx: Tx, tabela: string, redovi: Record<string, unknown>[]) {
  const out: Record<string, never>[] = [];
  for (let i = 0; i < redovi.length; i += 500) out.push(...((await tx`insert into ${tx(tabela)} ${tx(redovi.slice(i, i + 500) as never)} returning *`) as never as Record<string, never>[]));
  return out as unknown as Record<string, any>[]; // eslint-disable-line
}
export async function uvezi(tx: Tx, k: number, spisak: Red[]) {
  const svi = uskladi(spisak, await cijene(tx));
  await tx`select pg_advisory_xact_lock(91827)`;
  const nazivi = [...new Set(svi.map((r) => r.podruznica))];
  for (const [i, n] of nazivi.entries()) await tx`insert into podruznice (naziv, red) values (${n}, ${i + 1}) on conflict do nothing`;
  const pod = new Map((await tx`select id, naziv from podruznice`).map((p) => [p.naziv, p.id]));
  const ima = new Set((await tx`select izvorni_id from domacinstva where izvorni_id is not null`).map((r) => r.izvorni_id));
  const novi = svi.filter((r) => r.status in STATUS && !ima.has(r.izvorni_id));
  if (!novi.length) return { dodano: 0, preskoceno: svi.length };
  const odavde = new Map(svi.filter((r) => r.premjesten_u).map((r) => [r.premjesten_u!, r]));
  const zauzeti = new Set((await tx`select podruznica_id, redni_broj from domacinstva`).map((r) => r.podruznica_id + ':' + r.redni_broj));
  for (const r of novi) if (zauzeti.has(pod.get(r.podruznica) + ':' + r.redni_broj)) throw new Greska(`Redni broj ${r.redni_broj} u podružnici ${r.podruznica} je već zauzet. Prvo uvezite spisak, pa dodajite nove porodice.`);
  const dom = await umetni(tx, 'domacinstva', novi.map((r) => ({
    izvorni_id: r.izvorni_id, podruznica_id: pod.get(r.podruznica), redni_broj: r.redni_broj, prezime: r.prezime, otac: r.ime_roditelja_ili_muza ?? '', supruga: r.odnos === 'supruga', ime: r.ime,
    status: STATUS[r.status], napomena: r.napomena ?? '',
  })));
  const id = new Map(dom.map((d) => [d.izvorni_id as string, d.id as number]));
  const zad: Record<string, unknown>[] = [], posebni: Record<string, unknown>[] = [], upl: { kljuc: string; dom: number; godina: number; v: number; n: number }[] = [], prov: Record<string, unknown>[] = [], izlaz: [number, string][] = [];
  const [osn] = await tx`select iznos from iznosi_po_godini where godina = 2026`;
  const base = Number(osn?.iznos ?? 60);
  for (const r of novi) {
    const d = id.get(r.izvorni_id)!;
    const star = odavde.get(r.izvorni_id);
    const god = new Map<number, { iznos: number | null; oz: boolean }>();
    const pos = spisak.find((x) => x.izvorni_id === r.izvorni_id)!.godine.find((g) => g.zaduzenje != null && g.zaduzenje !== base);
    if (pos) posebni.push({ domacinstvo_id: d, iznos: pos.zaduzenje, od_godine: Math.min(...r.godine.map((g) => g.godina)), razlog: 'Sa spiska' });
    for (const g of r.godine) {
      const bez = g.placeno && g.uplaceno == null;
      god.set(g.godina, { iznos: g.zaduzenje ?? base, oz: bez });
      if (g.placeno && g.uplaceno) { const v = Math.min(g.uplaceno, g.zaduzenje ?? g.uplaceno); upl.push({ kljuc: `uvoz:${r.izvorni_id}:${g.godina}`, dom: d, godina: g.godina, v, n: g.uplaceno - v }); }
    }
    for (const s of [r.stari_dug, star?.stari_dug]) if (s) for (const g of godineDuga(s.zapis)) if (!god.has(g)) god.set(g, { iznos: null, oz: s.placeno });
    for (const [g, z] of god) zad.push({ domacinstvo_id: d, godina: g, iznos: z.iznos, oznaceno_placeno: z.oz, izvor: 'uvoz' });
    for (const p of r.provjere) prov.push({ domacinstvo_id: d, vrsta: p.vrsta, grupa: p.vrsta === 'moguci_dupli' ? r.moguci_dupli_grupa : null, godina: p.godina ?? null, iznos: p.iznos ?? null, opis: p.opis ?? '', fotografija: r.fotografija });
    if (star) izlaz.push([d, `Premješten iz ${star.podruznica}, br. ${star.redni_broj}`]);
  }
  const z = await umetni(tx, 'zaduzenja', zad);
  const zid = new Map(z.map((x) => [x.domacinstvo_id + ':' + x.godina, x.id as number]));
  if (posebni.length) await umetni(tx, 'posebni_iznosi', posebni);
  const u = await umetni(tx, 'uplate', upl.map((x) => ({ kljuc: x.kljuc, ukupno: x.v + x.n, izvor: 'uvoz', platio: 'Sa papirnog spiska', korisnik_id: k })));
  const uid = new Map(u.map((x) => [x.kljuc as string, x.id as number]));
  await umetni(tx, 'uplata_stavke', upl.flatMap((x) => {
    const s = { uplata_id: uid.get(x.kljuc), domacinstvo_id: x.dom, zaduzenje_id: zid.get(x.dom + ':' + x.godina) };
    return [{ ...s, vrsta: 'vazifa', iznos: x.v }, ...(x.n > 0 ? [{ ...s, vrsta: 'nerasporedjeno', iznos: x.n }] : [])];
  }));
  if (prov.length) await umetni(tx, 'provjere', prov);
  for (const [d, o] of izlaz) await zapisi(tx, k, 'premještaj', 'domacinstva', d, o);
  await tx`insert into postavke values ('sredjivanje','da') on conflict (kljuc) do update set vrijednost = 'da'`;
  await zapisi(tx, k, 'uvoz', 'domacinstva', null, `Uvezeno ${novi.length} porodica`);
  return { dodano: novi.length, preskoceno: svi.length - novi.length };
}
