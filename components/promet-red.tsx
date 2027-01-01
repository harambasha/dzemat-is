import Link from 'next/link';
import { datumBs, km } from '@/lib/format';
export function PrometRed({ x }: { x: Record<string, any> }) { // eslint-disable-line
  return <Link href={x.uplata_id ? `/uplata/${x.uplata_id}` : `/promet/${x.id}`} className={'stavka' + (x.stornirana ? ' storno' : '')}><div className="t"><b>{x.naziv || x.prilika || x.opis || x.vrsta}</b><small>{datumBs(x.datum)} · {x.vrsta}{x.status === 'ceka' ? ' · čeka plaćanje' : ''}{x.stornirana ? ' · stornirano' : ''}</small></div><div className={'d ' + (x.smjer === 'ulaz' ? 'ul' : 'izl')}><span className="iznos">{x.smjer === 'ulaz' ? '+' : '−'}{km(x.iznos)}</span><small>{x.racun}</small></div></Link>;
}
