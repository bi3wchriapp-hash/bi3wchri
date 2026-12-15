-- Allow the new interface languages: German, Spanish, Pulaar, Wolof.
alter table public.profiles drop constraint if exists profiles_lang_check;
alter table public.profiles add constraint profiles_lang_check
  check (lang in ('ar','fr','en','de','es','ff','wo'));
