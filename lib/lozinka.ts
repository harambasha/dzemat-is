import { createHash, randomBytes, scrypt as s, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Greska } from './greska';
const scrypt = promisify(s) as (p: string, salt: Buffer, n: number) => Promise<Buffer>;
export const hash = (t: string) => createHash('sha256').update(t).digest('hex');
export const noviToken = () => randomBytes(32).toString('base64url');
export async function napraviLozinku(p: string) { const so = randomBytes(16); return so.toString('hex') + ':' + (await scrypt(p.normalize(), so, 64)).toString('hex'); }
export async function provjeriLozinku(p: string, zapis: string | null | undefined) {
  // I kad korisnik ne postoji, računa se isto vrijeme.
  const [so, h] = (zapis ?? '00'.repeat(16) + ':' + '00'.repeat(64)).split(':');
  return timingSafeEqual(await scrypt(p.normalize(), Buffer.from(so, 'hex'), 64), Buffer.from(h, 'hex')) && !!zapis;
}
export function dovoljna(p: string) { if (p.length < 10) throw new Greska('Lozinka treba imati najmanje 10 znakova.'); if (p.length > 200) throw new Greska('Lozinka je preduga.'); }
export function isto(a: string, b: string) { return timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b))); }
