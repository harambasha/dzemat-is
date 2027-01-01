-- Vazifa za 2027. i 2028. je 80 KM. Uplata od 80 KM za te godine je cijela vazifa, a ne višak.
insert into iznosi_po_godini values (2027,80),(2028,80) on conflict (godina) do update set iznos = excluded.iznos;

-- 1. Uplate od 80 KM prepisane sa papira: cijeli iznos ide na svoju godinu, i kad je „višak“ već bio raspoređen drugdje.
create temp table pune on commit drop as
select u.id as uplata_id, z.id as zaduzenje_id, z.domacinstvo_id, z.godina
from uplate u
join lateral (select min(s.domacinstvo_id) as dom, count(distinct s.domacinstvo_id) as n from uplata_stavke s where s.uplata_id = u.id) d on d.n = 1
join zaduzenja z on z.domacinstvo_id = d.dom and z.godina = right(u.kljuc, 4)::int
where u.izvor = 'uvoz' and not u.stornirana and u.kljuc ~ '^uvoz:.*:(2027|2028)$' and u.ukupno = 80
  and not exists (select 1 from posebni_iznosi p where p.domacinstvo_id = z.domacinstvo_id and p.od_godine <= z.godina and (p.do_godine is null or p.do_godine >= z.godina))
  and not exists (select 1 from uplata_stavke s join uplate o on o.id = s.uplata_id where s.zaduzenje_id = z.id and o.id <> u.id and not o.stornirana);
delete from uplata_stavke where uplata_id in (select uplata_id from pune);
insert into uplata_stavke (uplata_id, domacinstvo_id, vrsta, zaduzenje_id, iznos) select uplata_id, domacinstvo_id, 'vazifa', zaduzenje_id, 80 from pune;
update zaduzenja set iznos = 80 where id in (select zaduzenje_id from pune);
update provjere p set rijeseno = true, rjesenje = 'vazifa je 80 KM, nema viška', vrijeme = now() from pune x where p.domacinstvo_id = x.domacinstvo_id and p.godina = x.godina and p.vrsta = 'visak' and not p.rijeseno;
-- Prazna zaduženja za narednu godinu, nastala samo zbog prebačenog viška.
delete from zaduzenja z using pune x where z.domacinstvo_id = x.domacinstvo_id and z.godina > greatest(x.godina, extract(year from now())::int) and z.izvor = 'aplikacija' and not z.oznaceno_placeno and not z.otpisano
  and not exists (select 1 from uplata_stavke s where s.zaduzenje_id = z.id);

-- 2. Ko još nije platio, duguje 80 KM. Ko je platio po ranijem iznosu ostaje plaćen; posebni iznosi se ne mijenjaju.
update zaduzenja z set iznos = 80 from v_zaduzenja v where v.id = z.id and z.godina in (2027, 2028) and z.iznos = 60 and (v.stanje in ('neplaceno','djelimicno') or z.oznaceno_placeno)
  and not exists (select 1 from posebni_iznosi p where p.domacinstvo_id = z.domacinstvo_id and p.od_godine <= z.godina and (p.do_godine is null or p.do_godine >= z.godina));

insert into historija (radnja, tabela, zapis_id, opis, novo) select 'iznos vazife', 'iznosi_po_godini', g::text, 'Vazifa za ' || g || '. je 80 KM', '{"iznos":80}'::jsonb from unnest(array[2027,2028]) g;
