import { traziRadnju } from '@/lib/auth';
import { baza } from '@/lib/db';
import { ovaGodina } from '@/lib/format';
import { odgovor } from '@/lib/http';
import { iznosSql } from '@/lib/poslovi/porodice';
import { godineZaUplatu, nadjiPorodice } from '@/lib/poslovi/upiti';
export const GET = (r: Request) => odgovor(async () => {
  await traziRadnju('unos');
  const s = new URL(r.url).searchParams, id = Number(s.get('id'));
  if (Number.isInteger(id) && id > 0) return Response.json(await godineZaUplatu(baza(), id, ovaGodina(), (g) => iznosSql(baza(), id, g) as never));
  return Response.json(await nadjiPorodice(baza(), (s.get('q') ?? '').slice(0, 80)));
});
