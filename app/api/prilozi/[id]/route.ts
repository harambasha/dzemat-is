import { traziRadnju } from '@/lib/auth';
import { baza } from '@/lib/db';
import { Greska } from '@/lib/greska';
import { odgovor } from '@/lib/http';
import { procitaj } from '@/lib/pohrana';
export const GET = (_: Request, { params }: { params: Promise<{ id: string }> }) => odgovor(async () => {
  await traziRadnju('pregled');
  const { id } = await params;
  const [p] = /^[0-9a-f-]{36}$/.test(id) ? await baza()`select * from prilozi where id = ${id}` : [];
  if (!p) throw new Greska('Slika ne postoji.');
  return new Response(await procitaj(p.putanja), { headers: { 'content-type': p.tip, 'cache-control': 'private, max-age=86400', 'content-disposition': 'inline' } });
});
