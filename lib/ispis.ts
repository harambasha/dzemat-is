import { km } from './format';
import type { Celija, Kolona } from './poslovi/izvjestaji';
export const ispisi = (c: Celija, k: Kolona) => (typeof c === 'number' ? (k.tip === 'km' ? km(c, false) : String(c)) : c ?? '');
