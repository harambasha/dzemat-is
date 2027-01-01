import { traziRadnju } from '@/lib/auth';
import { baza } from '@/lib/db';
import { Greska } from '@/lib/greska';
import { datoteka, odgovor } from '@/lib/http';
import { punoIme } from '@/lib/format';
import { pdfPotvrda } from '@/lib/pdf';
import { postavke } from '@/lib/poslovi/upiti';
export const GET = (_: Request, { params }: { params: Promise<{ id: string }> }) => odgovor(async () => {
  await traziRadnju('pregled');
  const id = Number((await params).id), sql = baza();
  const [u] = Number.isInteger(id) ? await sql`select u.*, r.naziv as racun from uplate u join racuni r on r.id = u.racun_id where u.id = ${id} and u.broj is not null` : [];
  if (!u) throw new Greska('Uplata ne postoji.');
  const [st, p] = await Promise.all([sql`select us.*, z.godina, d.prezime, d.otac, d.supruga, d.ime from uplata_stavke us join domacinstva d on d.id = us.domacinstvo_id left join zaduzenja z on z.id = us.zaduzenje_id where us.uplata_id = ${id} order by us.id`, postavke(sql)]);
  const vise = new Set(st.map((s) => s.domacinstvo_id)).size > 1;
  return datoteka(pdfPotvrda({ ...(u as never as Parameters<typeof pdfPotvrda>[0]), stavke: st.map((s) => ({ iznos: s.iznos, opis: (s.vrsta === 'dobrovoljno' ? 'Dobrovoljna uplata' : `Vazifa za ${s.godina}. godinu`) + (vise ? ` – ${punoIme(s as never)}` : '') })) }, { naziv: p.naziv_dzemata, logo: p.logo }), 'application/pdf', `potvrda-${u.broj}.pdf`);
});
