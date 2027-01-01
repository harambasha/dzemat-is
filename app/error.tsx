'use client';
export default function Greska({ reset }: { reset: () => void }) { return <div className="sadrzaj uzak"><div className="prazno"><p>Stranica se nije učitala. Provjerite internet pa pokušajte ponovo.</p><button className="dugme glavno" onClick={reset}>Pokušaj ponovo</button></div></div>; }
