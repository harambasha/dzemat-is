import { trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import { danas } from '@/lib/format';
import type { Param } from '@/lib/filteri';
import { Traka } from '@/components/ui';
import { Uplata } from '@/components/uplata';
export const metadata = { title: 'Uplata vazife' };
export default async function Str({ searchParams }: { searchParams: Promise<Param> }) {
  await trazi('unos'); const id = Number((await searchParams).porodica), sql = baza();
  const [r, [d]] = await Promise.all([sql`select id as v, naziv as t from racuni where aktivan order by id`, Number.isInteger(id) ? sql`select d.id, d.redni_broj, d.prezime, d.otac, d.supruga, d.ime, d.nadimak, d.status, p.naziv as podruznica, 0 as dug from domacinstva d join podruznice p on p.id=d.podruznica_id where d.id=${id}` : []]);
  return <><Traka naslov="Uplata vazife" nazad={d ? `/clanovi/${d.id}` : '/novo'} /><div className="sadrzaj uzak"><Uplata key={id || 0} racuni={r as never} danas={danas()} pocetna={d as never} /></div></>;
}
