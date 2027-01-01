import type { Tx } from '../db';
import type { Sifre } from '@/components/unos';
export async function sifre(tx: Tx): Promise<Sifre> {
  const [vrste, namjene, racuni, podruznice, prilike] = await Promise.all([tx`select * from vrste where aktivna order by id`, tx`select id, naziv, tip from namjene where status = 'u_toku' order by tip desc, id`, tx`select id, naziv from racuni where aktivan order by id`, tx`select id, naziv from podruznice order by red`, tx`select prilika from transakcije where prilika <> '' group by prilika order by count(*) desc limit 8`]);
  return { vrste, namjene, racuni, podruznice, prilike: prilike.map((p) => p.prilika) } as never;
}
