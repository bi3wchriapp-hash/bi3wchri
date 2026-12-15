-- 006 · Detailed category fields (brand, model, km, rent or buy…)
-- The details are saved in ads.extra (jsonb), so no new columns are needed.
-- These two indexes keep category pages and detail filters fast as the number of ads grows.
-- Safe to run more than once.

-- Category pages: newest ads of one category
create index if not exists ads_cat_created_idx on public.ads (cat, created_at desc);

-- Detail filters, e.g. extra @> '{"make":"toyota"}'
create index if not exists ads_extra_gin_idx on public.ads using gin (extra jsonb_path_ops);
