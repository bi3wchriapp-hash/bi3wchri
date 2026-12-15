// App switches. Change a value, commit, and the site updates by itself.

// Paid promotion (featured ads, business banners, "Advertise" buttons).
// Off: the app shows none of it and asks the database nothing about it.
// To switch it on: 1) run supabase/migrations/011_promotions.sql once in Supabase (SQL Editor),
//                  2) change false to true below.
export const PROMO_ON = false;
