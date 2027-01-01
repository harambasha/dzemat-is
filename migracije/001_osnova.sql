-- Džematski IS: osnovna šema. Aplikacija pristupa bazi samo sa servera.
create or replace function norm(t text) returns text language sql immutable parallel safe as $$
  select replace(translate(lower(coalesce(t,'')), 'čćšžđ', 'ccszd'), 'dj', 'd')
$$;

create table postavke (kljuc text primary key, vrijednost text not null);
insert into postavke values ('naziv_dzemata','Džemat'),('logo',''),('sredjivanje','ne');

create table korisnici (
  id int generated always as identity primary key,
  ime text not null, email text not null unique, lozinka text,
  uloga text not null check (uloga in ('admin','unos','pregled')),
  aktivan boolean not null default true,
  poziv_hash text unique, poziv_do timestamptz,
  kreiran timestamptz not null default now()
);
create table sesije (
  hash text primary key, korisnik_id int not null references korisnici on delete cascade,
  uredjaj text, kreirana timestamptz not null default now(), istice timestamptz not null
);
create table pokusaji_prijave (kljuc text not null, vrijeme timestamptz not null default now());
create index on pokusaji_prijave (kljuc, vrijeme);

create table podruznice (
  id int generated always as identity primary key, naziv text not null unique,
  red int not null default 0, aktivna boolean not null default true
);

create table domacinstva (
  id int generated always as identity primary key,
  podruznica_id int not null references podruznice,
  redni_broj int not null,
  prezime text not null, otac text not null default '', supruga boolean not null default false,
  ime text not null, nadimak text not null default '', telefon text not null default '', adresa text not null default '',
  status text not null default 'aktivan' check (status in ('aktivan','oslobodjen','ispisan','ugasen')),
  status_od date, napomena text not null default '', raniji text not null default '',
  izvorni_id text unique, verzija int not null default 1,
  kreiran timestamptz not null default now(), izmijenjen timestamptz not null default now(),
  trazi text generated always as (norm(prezime||' '||otac||' '||ime||' '||nadimak||' '||telefon||' '||raniji||' '||redni_broj)) stored
);
create index on domacinstva (podruznica_id, redni_broj);

create table clanovi (
  id int generated always as identity primary key,
  domacinstvo_id int not null references domacinstva on delete cascade,
  prezime text not null, ime text not null, odnos text not null default ''
);
create index on clanovi (domacinstvo_id);

create table iznosi_po_godini (godina int primary key check (godina between 1990 and 2100), iznos numeric(10,2) not null check (iznos >= 0));
insert into iznosi_po_godini values (2026,60),(2027,60),(2028,60);

create table posebni_iznosi (
  id int generated always as identity primary key,
  domacinstvo_id int not null references domacinstva on delete cascade,
  iznos numeric(10,2) not null check (iznos >= 0), od_godine int not null, do_godine int, razlog text not null default ''
);
create index on posebni_iznosi (domacinstvo_id);

create table zaduzenja (
  id int generated always as identity primary key,
  domacinstvo_id int not null references domacinstva on delete cascade,
  godina int not null, iznos numeric(10,2) check (iznos >= 0),
  oznaceno_placeno boolean not null default false,
  otpisano boolean not null default false, razlog_otpisa text not null default '',
  izvor text not null default 'aplikacija',
  unique (domacinstvo_id, godina)
);

create table racuni (
  id int generated always as identity primary key, naziv text not null unique,
  tip text not null check (tip in ('gotovina','banka')), pocetno numeric(12,2) not null default 0, pocetni_datum date not null default '2027-01-01',
  aktivan boolean not null default true
);
insert into racuni (naziv,tip) values ('Blagajna','gotovina'),('Banka','banka');

create table namjene (
  id int generated always as identity primary key, kljuc text unique, naziv text not null unique,
  tip text not null check (tip in ('redovna','akcija')), cilj numeric(12,2), status text not null default 'u_toku' check (status in ('u_toku','zakljucena')),
  pocetno numeric(12,2) not null default 0
);
insert into namjene (kljuc,naziv,tip) values ('redovni','Redovni rad','redovna'),('duznici','Vazife dužnika','redovna'),('unaprijed','Vazife unaprijed','redovna'),
  ('odrzavanje','Održavanje','redovna'),(null,'Ozvučenje džamije','akcija'),(null,'Obnova mekteba','akcija');

create table vrste (
  id int generated always as identity primary key, kljuc text unique,
  smjer text not null check (smjer in ('ulaz','izlaz')), grupa text not null, naziv text not null,
  namjena_id int references namjene, aktivna boolean not null default true, unique (smjer, naziv)
);
insert into vrste (kljuc,smjer,grupa,naziv,namjena_id) select v.k,v.s,v.g,v.n,(select id from namjene where kljuc=v.nk) from (values
  ('vazifa','ulaz','Vazife','Vazifa','redovni'),
  ('dobrovoljno','ulaz','Ostali ulazi','Dobrovoljna uplata','redovni'),
  ('sergija','ulaz','Ostali ulazi','Sergija','redovni'),
  ('akcija','ulaz','Ostali ulazi','Uplata za akciju',null),
  ('odrzavanje','ulaz','Ostali ulazi','Uplata za održavanje','odrzavanje'),
  ('ostalo','ulaz','Ostali ulazi','Ostalo','redovni'),
  (null,'izlaz','Stalni','Plata imama','redovni'),(null,'izlaz','Stalni','Čišćenje džamije','redovni'),(null,'izlaz','Stalni','Struja','redovni'),
  (null,'izlaz','Stalni','Voda i komunalije','redovni'),(null,'izlaz','Stalni','Grijanje','redovni'),
  (null,'izlaz','Povremeni','Regres imama','redovni'),(null,'izlaz','Povremeni','Osiguranje i servis','redovni'),
  (null,'izlaz','Iznenadni','Popravke i kvarovi','odrzavanje'),(null,'izlaz','Iznenadni','Oprema','redovni'),
  (null,'izlaz','Akcije','Trošak akcije',null),(null,'izlaz','Ostalo','Predato medžlisu','redovni'),(null,'izlaz','Ostalo','Ostali troškovi','redovni')
) v(k,s,g,n,nk);

create table brojaci (godina int primary key, zadnji int not null);

create table uplate (
  id int generated always as identity primary key,
  broj text unique, kljuc text unique, datum date, ukupno numeric(12,2) not null check (ukupno >= 0), iznos_eur numeric(12,2),
  racun_id int references racuni, platio text not null default '', napomena text not null default '',
  stornirana boolean not null default false, storno_razlog text not null default '',
  izvor text not null default 'aplikacija' check (izvor in ('aplikacija','uvoz')),
  korisnik_id int references korisnici, kreirana timestamptz not null default now()
);
create index on uplate (datum desc, id desc);
create table uplata_stavke (
  id int generated always as identity primary key,
  uplata_id int not null references uplate on delete cascade,
  domacinstvo_id int not null references domacinstva,
  vrsta text not null check (vrsta in ('vazifa','dobrovoljno','nerasporedjeno')),
  zaduzenje_id int references zaduzenja, iznos numeric(12,2) not null check (iznos >= 0),
  check (vrsta = 'dobrovoljno' or zaduzenje_id is not null)
);
create index on uplata_stavke (uplata_id); create index on uplata_stavke (domacinstvo_id); create index on uplata_stavke (zaduzenje_id);

create table stalni_troskovi (
  id int generated always as identity primary key, vrsta_id int not null references vrste, primalac text not null default '',
  iznos numeric(12,2) not null check (iznos > 0), ucestalost text not null check (ucestalost in ('mjesecno','kvartalno','godisnje')),
  sljedeci date not null, aktivan boolean not null default true
);

create table transakcije (
  id int generated always as identity primary key, kljuc text unique,
  smjer text not null check (smjer in ('ulaz','izlaz')), vrsta_id int not null references vrste,
  racun_id int not null references racuni, namjena_id int not null references namjene,
  datum date not null, iznos numeric(12,2) not null check (iznos > 0), iznos_eur numeric(12,2),
  domacinstvo_id int references domacinstva, naziv text not null default '', opis text not null default '', prilika text not null default '',
  podruznica_id int references podruznice, rok date,
  status text not null default 'placeno' check (status in ('placeno','ceka')),
  stornirana boolean not null default false, storno_razlog text not null default '',
  uplata_id int references uplate, stalni_id int references stalni_troskovi,
  korisnik_id int references korisnici, kreirana timestamptz not null default now()
);
create index on transakcije (datum desc, id desc); create index on transakcije (uplata_id); create index on transakcije (namjena_id);

create table prenosi (
  id int generated always as identity primary key, sa_racuna int not null references racuni, na_racun int not null references racuni,
  iznos numeric(12,2) not null check (iznos > 0), datum date not null, korisnik_id int references korisnici, kreiran timestamptz not null default now(), check (sa_racuna <> na_racun)
);
create table prebacivanja (
  id int generated always as identity primary key, iz_namjene int not null references namjene, u_namjenu int not null references namjene,
  iznos numeric(12,2) not null check (iznos > 0), pozajmica boolean not null default false, vraceno numeric(12,2) not null default 0,
  razlog text not null default '', datum date not null, korisnik_id int references korisnici, kreirano timestamptz not null default now(), check (iz_namjene <> u_namjenu)
);

create table prilozi (
  id uuid primary key default gen_random_uuid(), uplata_id int references uplate on delete cascade, transakcija_id int references transakcije on delete cascade,
  izvorna text unique, putanja text not null, tip text not null, velicina int not null, korisnik_id int references korisnici, kreiran timestamptz not null default now()
);
create index on prilozi (uplata_id); create index on prilozi (transakcija_id);

create table provjere (
  id int generated always as identity primary key, domacinstvo_id int not null references domacinstva on delete cascade,
  vrsta text not null check (vrsta in ('stari_dug_bez_iznosa','visak','moguci_dupli','nejasan_zapis','nejasna_uplata','nedostaje_iznos')),
  grupa int, godina int, iznos numeric(10,2), opis text not null default '', fotografija text,
  rijeseno boolean not null default false, rjesenje text not null default '', korisnik_id int references korisnici, vrijeme timestamptz
);
create index on provjere (rijeseno, vrsta);

create table historija (
  id bigint generated always as identity primary key, korisnik_id int references korisnici, vrijeme timestamptz not null default now(),
  radnja text not null, tabela text not null, zapis_id text, opis text not null default '', staro jsonb, novo jsonb
);
create index on historija (vrijeme desc); create index on historija (tabela, zapis_id);

-- Stanje svakog zaduženja, uvijek izračunato iz uplata.
create view v_zaduzenja as
select z.id, z.domacinstvo_id, z.godina, z.iznos, z.otpisano, z.oznaceno_placeno, z.izvor,
  coalesce(s.uplaceno,0) as uplaceno, coalesce(s.visak,0) as visak,
  case when z.otpisano then 'otpisano'
       when z.oznaceno_placeno or (z.iznos is not null and coalesce(s.uplaceno,0) >= z.iznos) then 'placeno'
       when coalesce(s.uplaceno,0) > 0 then 'djelimicno' else 'neplaceno' end as stanje,
  case when z.otpisano or z.oznaceno_placeno then 0 else greatest(coalesce(z.iznos,0)-coalesce(s.uplaceno,0),0) end as dug
from zaduzenja z left join lateral (
  select sum(us.iznos) filter (where us.vrsta='vazifa') as uplaceno, sum(us.iznos) filter (where us.vrsta='nerasporedjeno') as visak
  from uplata_stavke us join uplate u on u.id=us.uplata_id where us.zaduzenje_id=z.id and not u.stornirana) s on true;

create view v_racuni as
select r.*, r.pocetno
  + coalesce((select sum(case when smjer='ulaz' then iznos else -iznos end) from transakcije t where t.racun_id=r.id and not stornirana and status='placeno'),0)
  + coalesce((select sum(iznos) from prenosi where na_racun=r.id),0) - coalesce((select sum(iznos) from prenosi where sa_racuna=r.id),0) as stanje
from racuni r;

create view v_namjene as
select n.*,
  coalesce((select sum(iznos) from transakcije t where t.namjena_id=n.id and smjer='ulaz' and not stornirana and status='placeno'),0) as uslo,
  coalesce((select sum(iznos) from transakcije t where t.namjena_id=n.id and smjer='izlaz' and not stornirana and status='placeno'),0) as izaslo,
  coalesce((select sum(iznos-vraceno) from prebacivanja where u_namjenu=n.id),0) - coalesce((select sum(iznos-vraceno) from prebacivanja where iz_namjene=n.id),0) as prebaceno,
  n.pocetno + coalesce((select sum(case when smjer='ulaz' then iznos else -iznos end) from transakcije t where t.namjena_id=n.id and not stornirana and status='placeno'),0)
  + coalesce((select sum(iznos-vraceno) from prebacivanja where u_namjenu=n.id),0) - coalesce((select sum(iznos-vraceno) from prebacivanja where iz_namjene=n.id),0) as stanje
from namjene n;

-- Zabrana pristupa preko javnog Supabase API-ja: bez pravila niko osim servera ne vidi ništa.
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname='public' loop execute format('alter table %I enable row level security', t.tablename); end loop;
  for t in select viewname from pg_views where schemaname='public' and viewname like 'v\_%' loop execute format('alter view %I set (security_invoker = true)', t.viewname); end loop;
end $$;
