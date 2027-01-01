import fs from 'node:fs';
import path from 'node:path';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { datumBs, km, vrijemeBs } from './format';
import { desno, ispisi } from './ispis';
import type { Izvjestaj } from './poslovi/izvjestaji';

const ZEL: [number, number, number] = [11, 93, 68], ZLATO: [number, number, number] = [184, 145, 62], SIVO: [number, number, number] = [95, 105, 100];
const font = (n: string) => fs.readFileSync(path.join(process.cwd(), 'assets', n)).toString('base64');
let f: [string, string] | undefined;
function dokument(orijentacija: 'p' | 'l' = 'p', format: string = 'a4') {
  f ??= [font('LiberationSans-Regular.ttf'), font('LiberationSans-Bold.ttf')];
  const d = new jsPDF({ orientation: orijentacija, unit: 'mm', format, compress: true });
  d.addFileToVFS('r.ttf', f[0]); d.addFont('r.ttf', 'L', 'normal'); d.addFileToVFS('b.ttf', f[1]); d.addFont('b.ttf', 'L', 'bold');
  d.setFont('L', 'normal');
  return d;
}
type Dz = { naziv: string; logo?: string };
function glava(d: jsPDF, dz: Dz, w: number) {
  let x = 14;
  if (dz.logo) try { const p = d.getImageProperties(dz.logo), v = 14, s = Math.min(30, (p.width / p.height) * v); d.addImage(dz.logo, 14, 10, s, v); x += s + 4; } catch { /* neispravan logo ne smije srušiti izvještaj */ }
  d.setFont('L', 'bold').setFontSize(11).setTextColor(...ZEL).text(dz.naziv, x, 18);
  d.setDrawColor(...ZLATO).setLineWidth(0.6).line(14, 27, w - 14, 27);
}
export function pdfIzvjestaj(iz: Izvjestaj, dz: Dz, sredjivanje: boolean): Uint8Array<ArrayBuffer> {
  const d = dokument(iz.kolone.length > 7 ? 'l' : 'p'), w = d.internal.pageSize.getWidth(), h = d.internal.pageSize.getHeight();
  glava(d, dz, w);
  d.setFont('L', 'bold').setFontSize(15).setTextColor(25, 32, 29);
  const nas = d.splitTextToSize(iz.naslov, w - 28) as string[]; d.text(nas, 14, 36);
  let y = 36 + (nas.length - 1) * 6.5 + 6;
  d.setFont('L', 'normal').setFontSize(9.5).setTextColor(...SIVO);
  for (const t of [iz.podnaslov, sredjivanje && 'Podaci sa papirnih spiskova se još sređuju.', iz.napomena]) if (t) { const l = d.splitTextToSize(t, w - 28) as string[]; d.text(l, 14, y); y += l.length * 4.6; }
  const uk = iz.kolone.reduce((a, k) => a + (k.sirina ?? 1.1), 0), pod = new Set(iz.podebljani);
  autoTable(d, {
    startY: y + 1, margin: { left: 14, right: 14, top: 16, bottom: 18 },
    head: [iz.kolone.map((k) => k.naziv + (k.tip === 'km' ? ' (KM)' : ''))], body: iz.redovi.map((r) => r.map((c, i) => ispisi(c, iz.kolone[i]))),
    foot: iz.zbir ? [iz.zbir.map((c, i) => ispisi(c, iz.kolone[i], true))] : undefined, showFoot: 'lastPage',
    theme: 'plain', styles: { font: 'L', fontSize: 9, cellPadding: { top: 1.7, bottom: 1.7, left: 1.6, right: 1.6 }, textColor: [25, 32, 29], lineColor: [222, 226, 220], lineWidth: { bottom: 0.15 }, overflow: 'linebreak' },
    headStyles: { fillColor: ZEL, textColor: 255, fontStyle: 'bold', fontSize: 8.5 }, footStyles: { fontStyle: 'bold', fillColor: [240, 244, 238], lineColor: ZLATO, lineWidth: { top: 0.4 } },
    columnStyles: Object.fromEntries(iz.kolone.map((k, i) => [i, { cellWidth: ((k.sirina ?? 1.1) / uk) * (w - 28) }])),
    didParseCell: (c) => { const i = c.column.index, k = iz.kolone[i]; if (k && desno(k)) c.cell.styles.halign = 'right'; else if (i > 0 && desno(iz.kolone[i - 1])) c.cell.styles.cellPadding = { top: 1.7, bottom: 1.7, left: 5, right: 1.6 }; if (c.section === 'body' && pod.has(c.row.index)) c.cell.styles.fontStyle = 'bold'; },
  });
  const n = d.getNumberOfPages();
  for (let i = 1; i <= n; i++) { d.setPage(i); d.setFont('L', 'normal').setFontSize(8).setTextColor(...SIVO).text(`Izrađeno ${vrijemeBs(new Date())}`, 14, h - 9); d.text(`Strana ${i} od ${n}`, w - 14, h - 9, { align: 'right' }); }
  return new Uint8Array(d.output('arraybuffer'));
}
export type Potvrda = { broj: string; datum: string; platio: string; ukupno: number; iznos_eur: number | null; racun: string; napomena: string; stornirana: boolean; stavke: { opis: string; iznos: number }[] };
export function pdfPotvrda(p: Potvrda, dz: Dz): Uint8Array<ArrayBuffer> {
  const d = dokument('p', 'a5'), w = d.internal.pageSize.getWidth();
  glava(d, dz, w);
  d.setFont('L', 'bold').setFontSize(16).setTextColor(25, 32, 29).text('Potvrda o uplati', 14, 38);
  d.setFont('L', 'normal').setFontSize(10).setTextColor(...SIVO).text(`Broj ${p.broj} · ${datumBs(p.datum)}`, 14, 44);
  d.setTextColor(25, 32, 29).setFontSize(11).text('Platio:', 14, 54); d.setFont('L', 'bold').text(d.splitTextToSize(p.platio, w - 48) as string[], 32, 54);
  autoTable(d, { startY: 61, margin: { left: 14, right: 14 }, body: p.stavke.map((s) => [s.opis, km(s.iznos)]), foot: [['Ukupno', km(p.ukupno)]], theme: 'plain',
    styles: { font: 'L', fontSize: 11, cellPadding: 2.2, textColor: [25, 32, 29], lineColor: [222, 226, 220], lineWidth: { bottom: 0.15 } }, footStyles: { fontStyle: 'bold', fontSize: 13, fillColor: [240, 244, 238] }, columnStyles: { 1: { halign: 'right', cellWidth: 34 } }, didParseCell: (c) => { if (c.column.index === 1) c.cell.styles.halign = 'right'; } });
  let y = (d as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  d.setFont('L', 'normal').setFontSize(10).setTextColor(...SIVO);
  for (const t of [`Način: ${p.racun}${p.iznos_eur ? ` · plaćeno ${km(p.iznos_eur, false)} EUR` : ''}`, p.napomena && `Napomena: ${p.napomena}`]) if (t) { const l = d.splitTextToSize(t, w - 28) as string[]; d.text(l, 14, y); y += l.length * 5 + 1; }
  d.setFont('L', 'bold').setFontSize(11).setTextColor(...ZEL).text('Hvala na uplati.', 14, y + 6);
  if (p.stornirana) d.setFontSize(34).setTextColor(190, 60, 50).text('STORNIRANO', w / 2, 120, { align: 'center', angle: 20 });
  return new Uint8Array(d.output('arraybuffer'));
}
