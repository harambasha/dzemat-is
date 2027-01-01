import { km } from './format';
import type { Celija, Kolona } from './poslovi/izvjestaji';
export const ispisi = (c: Celija, k: Kolona, zbir = false) => (typeof c === 'number' ? (c === 0 && !zbir ? '–' : k.tip === 'km' ? km(c, false) : String(c)) : c ?? '');
export const desno = (k: Kolona) => !!k.tip && k.tip !== 'tekst' || !!k.desno;
