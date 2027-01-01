// Pokreće nove SQL datoteke iz /migracije, redom i samo jednom.
import fs from 'node:fs';
import postgres from 'postgres';
import { adresaBaze } from '../lib/veza.mjs';
// Probne (preview) verzije ne smiju mijenjati pravu bazu.
if (process.env.VERCEL_ENV === 'preview') { console.log('Probna verzija: migracije se preskaču.'); process.exit(0); }
const url = adresaBaze('DATABASE_URL', 'POSTGRES_URL_NON_POOLING', 'POSTGRES_URL');
if (!url) { console.error('Nedostaje veza s bazom: u Vercelu povežite Supabase (Storage) ili upišite DATABASE_URL.'); process.exit(1); }
const sql = postgres(url, { max: 1, prepare: false, onnotice() {} });
try {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(74231)`;
    await tx`create table if not exists migracije (naziv text primary key, vrijeme timestamptz not null default now())`;
    await tx`alter table migracije enable row level security`;
    const gotove = new Set((await tx`select naziv from migracije`).map((r) => r.naziv));
    for (const f of fs.readdirSync(new URL('../migracije/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort()) {
      if (gotove.has(f)) continue;
      console.log('Migracija', f);
      await tx.unsafe(fs.readFileSync(new URL('../migracije/' + f, import.meta.url), 'utf8'));
      await tx`insert into migracije (naziv) values (${f})`;
    }
  });
  console.log('Baza je spremna.');
} finally { await sql.end(); }
