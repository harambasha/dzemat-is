import { trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import type { Param } from '@/lib/filteri';
import { NovaPorodica } from '@/components/nova-porodica';
import { Traka } from '@/components/ui';
export const metadata = { title: 'Nova porodica' };
export default async function Str({ searchParams }: { searchParams: Promise<Param> }) { await trazi('unos'); return <><Traka naslov="Nova porodica" nazad="/clanovi" /><div className="sadrzaj uzak"><NovaPorodica podruznice={(await baza()`select id, naziv from podruznice order by red`) as never} pod={String((await searchParams).pod ?? '')} /></div></>; }
