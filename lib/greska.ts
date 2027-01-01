/** Greška čiji tekst smije vidjeti korisnik. */
export class Greska extends Error { constructor(poruka: string) { super(poruka); this.name = 'Greska'; } }
