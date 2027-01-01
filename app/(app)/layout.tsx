import { smije, trazi } from '@/lib/auth';
import { baza } from '@/lib/db';
import { postavke } from '@/lib/poslovi/upiti';
import { Navigacija } from '@/components/nav';
import { Obavijesti } from '@/components/osnova';
export default async function Okvir({ children }: { children: React.ReactNode }) {
  const k = await trazi(), [p, [n]] = await Promise.all([postavke(baza()), baza()`select count(*)::int as n from provjere where not rijeseno`]);
  return <Obavijesti><Navigacija naziv={p.naziv_dzemata} unos={smije(k, 'unos')} admin={smije(k, 'admin')} provjera={smije(k, 'unos') ? n.n : 0} /><div className="okvir"><main>{children}</main></div></Obavijesti>;
}
