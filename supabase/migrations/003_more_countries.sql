-- Allow more phone country codes: Senegal, Morocco, Algeria, Tunisia, Germany, Spain.
alter table public.profiles drop constraint if exists profiles_cc_check;
alter table public.profiles add constraint profiles_cc_check
  check (cc in ('222','221','212','213','216','33','49','34','1'));
