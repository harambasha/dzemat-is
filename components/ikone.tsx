const P: Record<string, string> = {
  pocetna: 'M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5a2 2 0 0 1 4 0v5', clanovi: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.4c2.2.8 3.5 2.9 3.5 5.6',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', novac: 'M3 7h18v11H3zM3 10.5h18M15.5 14.5h2.5', vise: 'M4 7h16M4 12h16M4 17h16', trazi: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM20 20l-4.7-4.7',
  nazad: 'm14.5 5-7 7 7 7', desno: 'm9.5 5 7 7-7 7', podijeli: 'M12 15V4M8 7.5 12 3.5l4 4M6 11H5v9h14v-9h-1', pdf: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', kamera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z',
  izvjestaj: 'M5 20V10M12 20V4M19 20v-7', provjera: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 8v5M12 16.2v.1', postavke: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  ulaz: 'M12 4v14M6 12l6 6 6-6', izlaz: 'M12 20V6M6 12l6-6 6 6', x: 'M6 6l12 12M18 6 6 18', ok: 'm5 12.5 4.5 4.5L19 7.5', uredi: 'M5 19h3.5L19 8.5 15.5 5 5 15.5zM13.5 7l3.5 3.5', filter: 'M4 6h16M7 12h10M10 18h4', sergija: 'M4 12h16v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM12 3v6M9 6.5 12 9l3-2.5', telefon: 'M6 4h3.5l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5L16 13l4 1.5V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2Z', odjava: 'M14 4H5v16h9M10 12h10M17 8.5l3.5 3.5-3.5 3.5', kalendar: 'M4 6h16v14H4zM4 10.5h16M8 3.5V7M16 3.5V7', excel: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14',
};
export function Ikona({ n, v = 24 }: { n: string; v?: number }) { return <svg className="ik" width={v} height={v} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>; }
/** Znak aplikacije: osmokraka zvijezda i mlađak. Nije znak Islamske zajednice. */
export function Znak({ v = 40 }: { v?: number }) {
  return <svg width={v} height={v} viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="var(--zlato)" strokeWidth="2.6" strokeLinejoin="round"><rect x="13" y="13" width="38" height="38" /><rect x="13" y="13" width="38" height="38" transform="rotate(45 32 32)" /></g><path d="M38.5 41.5A11.5 11.5 0 1 1 38.5 22.5 9.3 9.3 0 1 0 38.5 41.5Z" fill="currentColor" /></svg>;
}
