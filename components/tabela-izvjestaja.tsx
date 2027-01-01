import { desno, ispisi } from '@/lib/ispis';
import type { Celija, Izvjestaj } from '@/lib/poslovi/izvjestaji';
/** Široki izvještaji se na telefonu prikazuju kao lista, da glavni iznos nikad ne bude odsječen. */
export function TabelaIzvjestaja({ iz, max }: { iz: Izvjestaj; max: number }) {
  const k = iz.kolone, pod = new Set(iz.podebljani), uska = k.length <= 3, redovi = iz.redovi.slice(0, max);
  const tabela = <div className={'tabela' + (uska ? '' : ' desk')}><table><thead><tr>{k.map((x) => <th key={x.naziv} className={desno(x) ? 'd' : ''}>{x.naziv}</th>)}</tr></thead><tbody>{redovi.map((r, i) => <tr key={i} className={pod.has(i) ? 'b' : ''}>{r.map((c, j) => <td key={j} className={desno(k[j]) ? 'd' : ''}>{ispisi(c, k[j])}</td>)}</tr>)}</tbody>{iz.zbir && <tfoot><tr>{iz.zbir.map((c, j) => <td key={j} className={desno(k[j]) ? 'd' : ''}>{ispisi(c, k[j], true)}</td>)}</tr></tfoot>}</table></div>;
  if (uska) return tabela;
  const gl = k.reduce((a, x, i) => ((x.sirina ?? 1.1) > (k[a].sirina ?? 1.1) ? i : a), 0), izn = k.map((x) => x.tip === 'km').lastIndexOf(true);
  const kmKol = k.map((_, j) => j).filter((j) => k[j].tip === 'km');
  const red = (r: Celija[], i: number | string, zbir = false) => {
    // Kad red ima samo jedan iznos (npr. ulaz ili izlaz), taj iznos je glavni.
    const g = zbir || (r[izn] != null && r[izn] !== '') ? izn : kmKol.find((j) => r[j] != null && r[j] !== '') ?? izn, v = g >= 0 ? r[g] : null, prazan = v == null || v === '';
    const naslov = zbir ? String(r[0] || 'Ukupno') : ispisi(r[gl], k[gl]) || ispisi(r[0], k[0]);
    const ostalo = k.map((_, j) => j).filter((j) => j !== g && r[j] != null && r[j] !== '' && !(j === gl && (!zbir || gl === 0)) && !(zbir && (j === 0 || r[j] === 'Ukupno')) && !(r[j] === 0 && k[j].tip === 'km'));
    return <div key={i} className={'stavka' + (zbir || pod.has(i as number) ? ' zbir' : '')}><div className="t"><b>{naslov.trim()}</b><small>{ostalo.map((j) => (k[j].tip && k[j].tip !== 'tekst' ? `${k[j].naziv.toLowerCase()} ${ispisi(r[j], k[j], true)}` : ispisi(r[j], k[j]))).join(' · ')}</small></div>
      {!prazan && <div className="d">{kmKol.length > 1 && <small>{k[g].naziv.toLowerCase()}</small>}<span className="iznos">{ispisi(v, k[g], zbir)}{typeof v === 'number' && v !== 0 ? ' KM' : ''}</span></div>}</div>;
  };
  return <>{tabela}<div className="redovi mob">{iz.zbir && red(iz.zbir, 'z', true)}{redovi.map((r, i) => red(r, i))}</div></>;
}
