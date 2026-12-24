-- Scenario test for supabase/places-1-user.sql (Nr. 68, search layer 3: users add missing places).
-- Local copy only — never against production. One transaction, rolled back. Prints PASS / FAIL.
\set QUIET 1
reset role;
create or replace function pg_temp.ok(n text, c boolean) returns void language plpgsql as $$ begin raise notice '%: %', case when c then 'PASS' else 'FAIL' end, n; end $$;
create or replace function pg_temp.as_user(u uuid, q text, r text default 'authenticated') returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), true);
  execute 'set local role ' || r;
  execute q;
  reset role;
  return null;
exception when others then
  reset role;
  return sqlerrm;
end $$;
create temp table res (j jsonb);
grant all on res to authenticated, anon;
create temp table near_res (id uuid, name text, kind text, lat float8, lng float8, addr text, status text, mine boolean);
grant all on near_res to authenticated, anon;
create or replace function pg_temp.add(u uuid, nm text, k text default 'food', la float8 default 56.95, lo float8 default 24.10, ad text default '')
  returns jsonb language plpgsql as $$
begin
  delete from res;
  perform pg_temp.as_user(u, format('insert into res select user_place_add(%L, %L, %s, %s, %L)', nm, k, la, lo, ad));
  return (select j from res limit 1);
end $$;
create or replace function pg_temp.vote(u uuid, id uuid, v text, la float8 default 56.95, lo float8 default 24.10) returns jsonb language plpgsql as $$
begin
  delete from res;
  perform pg_temp.as_user(u, format('insert into res select user_place_vote(%L, %L, %s, %s)', id, v, la, lo));
  return (select j from res limit 1);
end $$;
create or replace function pg_temp.near(u uuid, la float8 default 56.9, lo float8 default 24.1, r text default 'authenticated') returns int language plpgsql as $$
begin
  delete from near_res;
  perform pg_temp.as_user(u, format('insert into near_res select * from user_places_near(%s, %s)', la, lo), r);
  return (select count(*) from near_res);
end $$;

begin;
-- u01..u08 — īsti konti (apstiprināts e-pasts, 30 dienas veci); u09 — anonīms; u10 — 2 dienas vecs; u11 — admins
insert into auth.users (id, is_anonymous, email, email_confirmed_at, created_at)
  select ('9a000000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid, false, 'up' || i || '@example.test', now() - interval '30 days',
    now() - interval '30 days' from generate_series(1, 8) i;
insert into auth.users (id, is_anonymous, created_at) values ('9a000000-0000-0000-0000-000000000009', true, now() - interval '30 days');
insert into auth.users (id, is_anonymous, email, email_confirmed_at, created_at) values
  ('9a000000-0000-0000-0000-000000000010', false, 'new@example.test', now(), now() - interval '2 days'),
  ('9a000000-0000-0000-0000-000000000011', false, 'adm@example.test', now() - interval '30 days', now() - interval '30 days');
insert into app_admins (user_id) values ('9a000000-0000-0000-0000-000000000011') on conflict do nothing;

-- ---------- Tiesības ----------
select pg_temp.ok('tabulas lietotnei nav pieejamas (anon / authenticated)',
  not has_table_privilege('authenticated', 'public.user_places', 'select') and not has_table_privilege('anon', 'public.user_places', 'select')
  and not has_table_privilege('authenticated', 'public.user_place_votes', 'select') and not has_table_privilege('authenticated', 'public.user_places', 'insert'));
select pg_temp.ok('anon: tikai user_places_near',
  has_function_privilege('anon', 'public.user_places_near(double precision, double precision)', 'execute')
  and not has_function_privilege('anon', 'public.user_place_add(text, text, double precision, double precision, text)', 'execute')
  and not has_function_privilege('anon', 'public.user_place_vote(uuid, text, double precision, double precision)', 'execute')
  and not has_function_privilege('anon', 'public.admin_user_places(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.cz_user_places_cleanup()', 'execute'));

-- ---------- Pievienot: kas drīkst ----------
select pg_temp.ok('bez konta — need_account', pg_temp.add(null, 'Vincents') ->> 'error' = 'need_account');
select pg_temp.ok('anonīms konts — need_account', pg_temp.add('9a000000-0000-0000-0000-000000000009', 'Vincents') ->> 'error' = 'need_account');
select pg_temp.ok('konts jaunāks par 7 dienām — account_too_new', pg_temp.add('9a000000-0000-0000-0000-000000000010', 'Vincents') ->> 'error' = 'account_too_new');
select pg_temp.ok('nosaukums ar saiti / e-pastu / tālruni / rupjību — bad_name',
  pg_temp.add('9a000000-0000-0000-0000-000000000001', 'Labākā kafija www.example.lv') ->> 'error' = 'bad_name'
  and pg_temp.add('9a000000-0000-0000-0000-000000000001', 'Raksti man x@y.lv') ->> 'error' = 'bad_name'
  and pg_temp.add('9a000000-0000-0000-0000-000000000001', 'Zvani 2912 3456') ->> 'error' = 'bad_name'
  and pg_temp.add('9a000000-0000-0000-0000-000000000001', 'Fucking place') ->> 'error' = 'bad_name'
  and pg_temp.add('9a000000-0000-0000-0000-000000000001', 'X') ->> 'error' = 'bad_name');
select pg_temp.ok('nederīgs veids / punkts / adrese',
  pg_temp.add('9a000000-0000-0000-0000-000000000001', 'Vincents', 'casino') ->> 'error' = 'bad_kind'
  and pg_temp.add('9a000000-0000-0000-0000-000000000001', 'Vincents', 'food', 95, 24) ->> 'error' = 'bad_point'
  and pg_temp.add('9a000000-0000-0000-0000-000000000001', 'Vincents', 'food', 56.95, 24.10, 'https://x.lv') ->> 'error' = 'bad_addr');
select pg_temp.ok('pēc atteikumiem nekas nav ierakstīts', not exists (select 1 from user_places));

-- ---------- Pievienot: derīgs ----------
select pg_temp.add('9a000000-0000-0000-0000-000000000001', '  Vincents   restorāns ', 'food', 56.9550, 24.1100, 'Elizabetes iela 19');
select pg_temp.ok('derīgs → pending, nosaukums sakārtots, autors',
  (select status = 'pending' and name = 'Vincents restorāns' and addr = 'Elizabetes iela 19' and author = '9a000000-0000-0000-0000-000000000001'
   from user_places where name = 'Vincents restorāns'));
select pg_temp.ok('tas pats nosaukums ≤ 150 m (cits lietotājs, cits reģistrs) — exists, tā pati vieta',
  (pg_temp.add('9a000000-0000-0000-0000-000000000002', 'vincents RESTORĀNS', 'food', 56.9555, 24.1105) ->> 'exists')::boolean
  and (select count(*) from user_places) = 1);
select pg_temp.add('9a000000-0000-0000-0000-000000000002', 'Vincents restorāns', 'food', 56.97, 24.11);
select pg_temp.ok('tas pats nosaukums 2 km tālāk — jauna vieta', (select j ->> 'status' from res) = 'pending' and (select count(*) from user_places) = 2);
-- Limits: 5 diennaktī
select pg_temp.add('9a000000-0000-0000-0000-000000000003', 'Vieta ' || i, 'other', 56.90 + i / 100.0, 24.0) from generate_series(1, 5) i;
select pg_temp.ok('≤ 5 vietas diennaktī no konta — 6. limit', pg_temp.add('9a000000-0000-0000-0000-000000000003', 'Vieta sestā', 'other', 56.5, 24.0) ->> 'error' = 'limit');

-- ---------- Redzamība ----------
select pg_temp.near('9a000000-0000-0000-0000-000000000001');
select pg_temp.ok('gaidoša — autors redz savu (mine, pending)', (select count(*) from near_res) = 1 and (select mine and status = 'pending' from near_res limit 1));
select pg_temp.ok('gaidoša — citi neredz', pg_temp.near('9a000000-0000-0000-0000-000000000004') = 0 and pg_temp.near(null, 56.9, 24.1, 'anon') = 0);
select pg_temp.ok('apgabals: ±0,5° platums — Tallina neredz Rīgas vietas', pg_temp.near('9a000000-0000-0000-0000-000000000001', 59.4, 24.7) = 0);

-- ---------- Balsis uz vietas ----------
create temp table pid as select id from user_places where name = 'Vincents restorāns' and lat = 56.9550;
select pg_temp.ok('autors nevar apstiprināt savu', pg_temp.vote('9a000000-0000-0000-0000-000000000001', (select id from pid), 'yes', 56.9550, 24.1100) ->> 'error' = 'own_place');
select pg_temp.ok('tālāk par 200 m — not_nearby; anonīms — need_account',
  pg_temp.vote('9a000000-0000-0000-0000-000000000004', (select id from pid), 'yes', 56.9600, 24.1100) ->> 'error' = 'not_nearby'
  and pg_temp.vote('9a000000-0000-0000-0000-000000000009', (select id from pid), 'yes', 56.9550, 24.1100) ->> 'error' = 'need_account');
select pg_temp.ok('1 apstiprinājums — vēl pending', pg_temp.vote('9a000000-0000-0000-0000-000000000004', (select id from pid), 'yes', 56.9551, 24.1101) ->> 'status' = 'pending');
select pg_temp.ok('tas pats lietotājs otrreiz — skaitās vienreiz',
  pg_temp.vote('9a000000-0000-0000-0000-000000000004', (select id from pid), 'yes', 56.9551, 24.1101) ->> 'status' = 'pending'
  and (select yes_n from user_places where id = (select id from pid)) = 1);
select pg_temp.ok('2 dažādi lietotāji apstiprina → visible (bez īpašnieka)',
  pg_temp.vote('9a000000-0000-0000-0000-000000000005', (select id from pid), 'yes', 56.9549, 24.1099) ->> 'status' = 'visible');
select pg_temp.near(null, 56.9, 24.1, 'anon');
select pg_temp.ok('redzama visiem, arī bez konta; bez autora datiem',
  (select count(*) from near_res) = 1 and (select not mine and name = 'Vincents restorāns' from near_res limit 1)
  and pg_temp.near('9a000000-0000-0000-0000-000000000006') = 1);
select pg_temp.ok('atrašanās vieta netiek glabāta (balsīs nav koordinātu)',
  not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_place_votes' and column_name in ('lat', 'lng')));
-- 3 „vietas vairs nav” (vairāk nekā apstiprinājumu) → hidden
select pg_temp.vote(('9a000000-0000-0000-0000-00000000000' || i)::uuid, (select id from pid), 'gone', 56.9550, 24.1100) from generate_series(6, 8) i;
select pg_temp.ok('3 × „vietas vairs nav” > 2 apstiprinājumi → hidden, neredz neviens',
  (select status from user_places where id = (select id from pid)) = 'hidden' and pg_temp.near(null, 56.9, 24.1, 'anon') = 0);
select pg_temp.vote('9a000000-0000-0000-0000-000000000008', (select id from pid), 'yes', 56.9550, 24.1100);
select pg_temp.ok('balsi var mainīt (gone → yes): 3 jā pret 2 nē → atkal visible',
  (select j ->> 'status' from res) = 'visible' and (select yes_n = 3 and no_n = 2 from user_places where id = (select id from pid)));

-- ---------- Īpašnieks ----------
select pg_temp.ok('admin saraksts — tikai adminam',
  pg_temp.as_user('9a000000-0000-0000-0000-000000000001', 'select * from admin_user_places(''pending'')') like '%forbidden%'
  and pg_temp.as_user('9a000000-0000-0000-0000-000000000011', 'select * from admin_user_places(''pending'')') is null);
create temp table p2 as select id from user_places where name = 'Vincents restorāns' and lat = 56.97;
select pg_temp.ok('admin apstiprina — bez kļūdas',
  pg_temp.as_user('9a000000-0000-0000-0000-000000000011', format('select admin_user_place_review(%L, ''visible'')', (select id from p2))) is null);
select pg_temp.ok('admin apstiprina → visible ar vienu klikšķi', (select status = 'visible' and admin_ok from user_places where id = (select id from p2)));
-- Noraidītas 3 vietas → autors vairs nevar pievienot
select pg_temp.as_user('9a000000-0000-0000-0000-000000000011', format('select admin_user_place_review(%L, ''rejected'')', id))
  from user_places where author = '9a000000-0000-0000-0000-000000000003' and name in ('Vieta 1', 'Vieta 2', 'Vieta 3');
update user_places set created_at = now() - interval '3 days' where author = '9a000000-0000-0000-0000-000000000003';
select pg_temp.ok('≥ 3 noraidītas 90 dienās → blocked', pg_temp.add('9a000000-0000-0000-0000-000000000003', 'Jauna vieta', 'other', 56.3, 24.0) ->> 'error' = 'blocked');

-- ---------- Konta dzēšana un tīrīšana ----------
delete from auth.users where id = '9a000000-0000-0000-0000-000000000002';
select pg_temp.ok('konta dzēšana: apstiprinātā vieta paliek bez autora',
  (select author is null and status = 'visible' from user_places where id = (select id from p2)));
delete from auth.users where id = '9a000000-0000-0000-0000-000000000003';
create temp table cl as select public.cz_user_places_cleanup() n;
select pg_temp.ok('konta dzēšana: gaidošās / noraidītās pēc tīrīšanas — prom, apstiprinātās paliek',
  (select n from cl) >= 5 and not exists (select 1 from user_places where name like 'Vieta %')
  and exists (select 1 from user_places where id = (select id from p2)));
delete from auth.users where id = '9a000000-0000-0000-0000-000000000006';
select pg_temp.ok('balsotāja konta dzēšana — viņa balss dzēsta uzreiz (cascade)', not exists (select 1 from user_place_votes where user_id = '9a000000-0000-0000-0000-000000000006'));
update user_place_votes set at = now() - interval '31 days';
select public.cz_user_places_cleanup();
select pg_temp.ok('balsis — ne ilgāk par 30 dienām; skaits vietā paliek',
  not exists (select 1 from user_place_votes) and (select yes_n from user_places where id = (select id from pid)) = 3);
select pg_temp.ok('nakts tīrīšana ieplānota', exists (select 1 from cron.job where jobname = 'cz-user-places'));
rollback;
