-- 008: new category "beauty" (perfume, oud, incense, make-up, hygiene).
-- Widens the allowed values of ads.cat. Safe to run more than once.
do $$
declare r record;
begin
  for r in select conname from pg_constraint
           where conrelid = 'public.ads'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%cat%fashion%'
  loop execute format('alter table public.ads drop constraint %I', r.conname); end loop;
end $$;
alter table public.ads add constraint ads_cat_check
  check (cat in ('cars','realestate','phones','electronics','house','fashion','beauty','animals','jobs','services','parts','other'));
