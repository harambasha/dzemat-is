# Džematski IS

Web aplikacija za vođenje džemata: porodice i vazifa, ostali ulazi (sergije, dobrovoljne uplate, akcije, održavanje), stalni i iznenadni troškovi, slike uplatnica, PDF i Excel izvještaji s dijeljenjem na WhatsApp i Viber. Radi na telefonu i na računaru.

Next.js na Vercelu, PostgreSQL i privatna pohrana slika na Supabaseu (Frankfurt).

## Postavljanje

1. U Vercelu uvezite ovaj repozitorij kao projekat.
2. U projektu otvorite **Storage** i povežite postojeći Supabase projekat `dzemat-is`, samo za okruženje Production. Time se upisuju `POSTGRES_URL`, `SUPABASE_URL` i `SUPABASE_SERVICE_ROLE_KEY`.
3. U **Settings → Environment Variables** dodajte `SETUP_KEY`: dug ključ koji sami izmislite.
4. Pokrenite **Redeploy**. Tabele se prave same.
5. Otvorite aplikaciju i napravite prvog administratora pomoću `SETUP_KEY`. Poslije toga ta stranica više ne radi.
6. **Više → Postavke → Uvoz**: učitajte `vazife_uvoz.json`, uporedite zbirove s papirom i potvrdite. Zatim učitajte 20 fotografija spiskova.
7. Blagajnik rješava ekran **Za provjeru**. Na kraju upišite početna stanja računa i namjena i kliknite **Završi sređivanje**.

Ako ne koristite povezivanje kroz Storage, varijable su opisane u `.env.example`.

## Važno

- Repozitorij držite **privatnim**. Podaci članova, fotografije i ključevi nikad ne idu u Git (`.gitignore` ih blokira).
- Korisnike dodaje administrator u **Postavke → Korisnici**. Aplikacija daje link za lozinku koji se pošalje osobi; vrijedi 7 dana i radi jednom. Isto važi za zaboravljenu lozinku.
- Uloge: **admin** (sve), **unos** (uplate, troškovi, porodice), **pregled** (samo gledanje).
- Ništa novčano se ne briše, nego se stornira s razlogom.

## Rad na računaru

```bash
npm install
cp .env.example .env.local     # DATABASE_URL na lokalni PostgreSQL 16+ sa ICU podrškom
DATABASE_URL=… npm run db:migracije
npm run dev
TEST_DATABASE_URL=postgres://…/dz_test npm test   # briše testnu bazu; ime mora sadržavati „test“
```

`UVOZ_JSON=/putanja/vazife_uvoz.json` uključuje i provjeru stvarnog uvoza, lokalno.

Slike se bez Supabasea čuvaju u `.pohrana/`. Za lokalni `npm start` bez HTTPS-a postavite `LOKALNO=1`.

## Kako je složeno

| Mjesto | Šta je |
| --- | --- |
| `migracije/` | SQL šema; nova promjena je nova datoteka `002_….sql` |
| `lib/poslovi/` | Pravila: porodice, novac, uvoz, provjere, izvještaji, upiti |
| `app/akcije.ts` | Sve izmjene, uz provjeru uloge |
| `app/(app)/` | Ekrani |
| `app/api/` | Slike, PDF, Excel, pretraga |

Baza se koristi samo sa servera. Sve tabele imaju uključen RLS bez ijednog pravila, pa javni Supabase API ne vidi ništa.

## Kopija podataka

Besplatni Supabase plan nema automatske kopije i pauzira neaktivan projekat; za stvarni rad je preporučen Pro. Ručna kopija: `pg_dump "$DATABASE_URL" -Fc -f dzemat.dump`, vraćanje: `pg_restore -d "$NOVA_BAZA" dzemat.dump`. Slike su u kanti `prilozi` i kopiraju se odvojeno.
