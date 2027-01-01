export type Param = Record<string, string | string[] | undefined>;
export type FClan = { q: string; pod: number; god: number; stanje: string; status: string; brzi: string; sort: string; str: number; po: number };
const jedan = (p: Param, k: string) => { const v = p[k]; return (Array.isArray(v) ? v[0] : v) ?? ''; };
const cijeli = (t: string, d: number, min = 0, max = 1e6) => { const n = Number(t); return t !== '' && Number.isInteger(n) && n >= min && n <= max ? n : d; };
const datum = (t: string, d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)) ? t : d);
export function filterClanova(p: Param, godina: number): FClan {
  const po = cijeli(jedan(p, 'po'), 50);
  return {
    q: jedan(p, 'q').slice(0, 80), pod: cijeli(jedan(p, 'pod'), 0), god: cijeli(jedan(p, 'god'), godina, 1990, 2100), stanje: jedan(p, 'stanje'),
    status: jedan(p, 'status') || 'aktivan', brzi: jedan(p, 'brzi'), sort: jedan(p, 'sort') || 'redni', str: cijeli(jedan(p, 'str'), 1, 1), po: po % 25 === 0 && po >= 25 && po <= 1000 ? po : 50,
  };
}
export type FNovac = { q: string; od: string; do: string; smjer: string; vrsta: number; namjena: number; racun: number; storno: boolean; prilog: string; ceka: boolean; str: number; po: number };
export function filterNovca(p: Param, od: string, doD: string): FNovac {
  return { q: jedan(p, 'q').slice(0, 80), od: datum(jedan(p, 'od'), od), do: datum(jedan(p, 'do'), doD), smjer: jedan(p, 'smjer'), vrsta: cijeli(jedan(p, 'vrsta'), 0), namjena: cijeli(jedan(p, 'namjena'), 0), racun: cijeli(jedan(p, 'racun'), 0),
    storno: jedan(p, 'storno') === '1', prilog: jedan(p, 'prilog'), ceka: jedan(p, 'ceka') === '1', str: cijeli(jedan(p, 'str'), 1, 1), po: 50 };
}
export type FIzv = { god: number; dog: number; od: string; do: string; pod: number; id: number; min: number; zbir: boolean; clan: FClan };
export function filterIzvjestaja(p: Param, godina: number, danas: string): FIzv {
  return { god: cijeli(jedan(p, 'god'), godina, 1990, 2100), dog: cijeli(jedan(p, 'dog'), godina - 1, 1990, 2100), od: datum(jedan(p, 'od'), `${godina}-01-01`), do: datum(jedan(p, 'do'), danas), pod: cijeli(jedan(p, 'pod'), 0), id: cijeli(jedan(p, 'id'), 0), min: cijeli(jedan(p, 'min'), 1, 1, 50), zbir: jedan(p, 'zbir') === '1', clan: filterClanova(p, godina) };
}
export const upit = (o: Record<string, unknown>) => { const s = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v !== '' && v != null && v !== false && v !== 0) s.set(k, v === true ? '1' : String(v)); return s.toString(); };
