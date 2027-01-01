import { trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import { danas } from '@/lib/format';
import type { Param } from '@/lib/filteri';
import { sifre } from '@/lib/poslovi/sifre';
import { Traka } from '@/components/ui';
import { Unos } from '@/components/unos';
export const metadata = { title: 'Novi unos' };
export default async function Str({ searchParams }: { searchParams: Promise<Param> }) {
  await trazi('unos'); const p = await searchParams, vr = String(p.vrsta ?? ''), smjer = p.smjer === 'izlaz' ? 'izlaz' : 'ulaz';
  return <><Traka naslov={vr === 'sergija' ? 'Sergija' : smjer === 'izlaz' ? 'Trošak' : 'Drugi ulaz'} nazad="/novo" /><div className="sadrzaj uzak"><Unos key={vr + smjer} s={await sifre(baza())} smjer={smjer} vrsta={vr} danas={danas()} /></div></>;
}
