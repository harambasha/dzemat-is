export const EUR = 1.95583;
export const zaokruzi = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
export function km(x: number | null | undefined, valuta = true) {
  if (x == null) return '';
  const cijeli = Number.isInteger(zaokruzi(x));
  const [a, b] = Math.abs(zaokruzi(x)).toFixed(cijeli ? 0 : 2).split('.');
  return (x < 0 ? '−' : '') + a.replace(/\B(?=(\d{3})+$)/g, '.') + (b ? ',' + b : '') + (valuta ? ' KM' : '');
}
export const datumBs = (d: string | null | undefined) => (d ? d.slice(0, 10).split('-').reverse().join('.') + '.' : 'nepoznat');
/** Prihvata 60, 60,5 · 60.50 · 1.250 · 1.250,50 */
export function procitajIznos(t: string | number): number {
  if (typeof t === 'number') return zaokruzi(t);
  let s = t.trim().replace(/\s|KM|EUR|€/gi, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d+(\.\d{1,2})?$/.test(s) ? zaokruzi(Number(s)) : NaN;
}
export const danas = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Sarajevo' }).format(new Date());
export const ovaGodina = () => Number(danas().slice(0, 4));
export function vrijemeBs(d: Date | string) {
  return new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Sarajevo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(d)).replace(',', '');
}
export const norm = (t: string) => t.toLowerCase().replace(/[čć]/g, 'c').replace(/š/g, 's').replace(/ž/g, 'z').replace(/đ/g, 'd').replace(/dj/g, 'd');
export function punoIme(d: { prezime: string; otac?: string; supruga?: boolean; ime: string }) {
  return `${d.prezime}${d.otac ? ` (${d.supruga ? 'ž. ' : ''}${d.otac})` : ''} ${d.ime}`;
}
export const STATUSI: Record<string, string> = { aktivan: 'Aktivan', oslobodjen: 'Oslobođen', ispisan: 'Ispisan', ugasen: 'Ugašena porodica' };
export const STANJA: Record<string, string> = { placeno: 'plaćeno', djelimicno: 'djelimično', neplaceno: 'neplaćeno', otpisano: 'otpisano' };
