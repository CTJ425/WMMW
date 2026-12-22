-- R1: Row Level Security (RLS) & trigger verification suite (pgTAP).
-- Run with: supabase start && supabase test db

create extension if not exists pgtap;

begin;

select plan(31);

-- Helper: switch PostgREST / Supabase auth context to a given user.
create or replace function pg_temp.act_as(p_user_id uuid, p_email text)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', p_user_id::text,
    'email', p_email,
    'role', 'authenticated'
  )::text, true);
  perform set_config('request.jwt.claim.sub', p_user_id::text, true);
  perform set_config('request.jwt.claim.email', p_email, true);
  execute 'set local role authenticated';
end;
$$;

-- Seed 3 whitelisted users (admin + member B + outsider C) as postgres superuser.
insert into public.allowed_emails (email, is_admin) values
  ('admin@test.local', true),
  ('member@test.local', false),
  ('outsider@test.local', false);

-- 1. Non-whitelisted email signup must be rejected by trigger.
select throws_ok(
  $$
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    values (
      '00000000-0000-0000-0000-000000000099',
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated',
      'stranger@test.local', '{}'::jsonb, now(), now()
    );
  $$,
  null,
  'Non-whitelisted email is blocked on signup'
);

-- Create the 3 whitelisted auth.users rows (triggers create profiles + personal ledgers + default categories).
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@test.local', '{"full_name":"Admin"}'::jsonb, now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'member@test.local', '{"full_name":"Member"}'::jsonb, now(), now()),
  ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'outsider@test.local', '{"full_name":"Outsider"}'::jsonb, now(), now());

-- 2. Signup trigger auto-created 3 personal ledgers.
select is(
  (select count(*)::int from public.ledgers where kind = 'personal'),
  3,
  'Each whitelisted user automatically gets a personal ledger'
);

-- Create a shared ledger owned by Admin, and add Member (not Outsider).
select pg_temp.act_as('11111111-1111-1111-1111-111111111111', 'admin@test.local');
select public.create_shared_ledger('家庭');

-- Add Member to the shared ledger as owner.
insert into public.ledger_members (ledger_id, user_id, role)
select id, '22222222-2222-2222-2222-222222222222'::uuid, 'member'
from public.ledgers
where kind = 'shared' and name = '家庭';

-- Insert a transaction in Admin personal ledger and one in Shared ledger.
insert into public.transactions (ledger_id, category_id, amount, occurred_on, note, created_by)
select l.id, c.id, 250, '2026-11-28', 'admin-personal', '11111111-1111-1111-1111-111111111111'::uuid
from public.ledgers l
join public.categories c on c.ledger_id = l.id
where l.kind = 'personal' and l.created_by = '11111111-1111-1111-1111-111111111111'::uuid
limit 1;

insert into public.transactions (ledger_id, category_id, amount, occurred_on, note, created_by)
select l.id, c.id, 500, '2026-11-28', 'family-shared', '11111111-1111-1111-1111-111111111111'::uuid
from public.ledgers l
join public.categories c on c.ledger_id = l.id
where l.kind = 'shared' and l.name = '家庭'
limit 1;

-- 3. Admin sees 2 ledgers (own personal + shared).
select is(
  (select count(*)::int from public.ledgers),
  2,
  'Admin sees own personal ledger and shared ledger only'
);

-- 4. Admin sees 3 ledger_members rows (1 in personal + 2 in shared), never Member/Outsider personal ledgers.
select is(
  (select count(*)::int from public.ledger_members),
  3,
  'fetchLedgers member_count relies on RLS returning only co-members of accessible ledgers'
);

-- 5. Admin can see all 3 allowed_emails.
select is(
  (select count(*)::int from public.allowed_emails),
  3,
  'Admin can select allowed_emails'
);

-- 6. Admin cannot delete own email from allowed_emails (0 rows affected).
delete from public.allowed_emails where email = 'admin@test.local';
select is(
  (select count(*)::int from public.allowed_emails where email = 'admin@test.local'),
  1,
  'Admin cannot delete their own allowed_emails row'
);

-- 7. Max 5 allowed emails enforced by trigger.
insert into public.allowed_emails (email, is_admin) values
  ('fourth@test.local', false),
  ('fifth@test.local', false);
select throws_ok(
  $$ insert into public.allowed_emails (email, is_admin) values ('sixth@test.local', false); $$,
  'Cannot add more than 5 allowed emails',
  'Allowed emails limit of 5 is enforced'
);

-- Switch to Member.
reset role;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222', 'member@test.local');

-- 8. Member cannot select allowed_emails.
select is(
  (select count(*)::int from public.allowed_emails),
  0,
  'Non-admin cannot see allowed_emails'
);

-- 9. Member cannot insert allowed_emails.
select throws_ok(
  $$ insert into public.allowed_emails (email, is_admin) values ('hack@test.local', false); $$,
  null,
  'Non-admin cannot insert into allowed_emails'
);

-- 10. Member sees 2 ledgers (own personal + shared).
select is(
  (select count(*)::int from public.ledgers),
  2,
  'Member sees own personal ledger and shared ledger'
);

-- 11. Member sees only the shared transaction, NOT Admin personal transaction.
select is(
  (select count(*)::int from public.transactions where note = 'admin-personal'),
  0,
  'Member cannot read another user personal transactions'
);

-- 12. Member can read shared ledger transaction.
select is(
  (select count(*)::int from public.transactions where note = 'family-shared'),
  1,
  'Member can read shared ledger transactions'
);

-- 13. Member cannot spoof created_by when inserting into shared ledger.
select throws_ok(
  $$
    insert into public.transactions (ledger_id, category_id, amount, occurred_on, note, created_by)
    select l.id, c.id, 100, '2026-11-28', 'spoof', '11111111-1111-1111-1111-111111111111'::uuid
    from public.ledgers l
    join public.categories c on c.ledger_id = l.id
    where l.kind = 'shared' and l.name = '家庭'
    limit 1;
  $$,
  null,
  'Member cannot spoof created_by on transaction insert'
);

-- 14. Non-owner member cannot rename shared ledger (0 rows updated).
update public.ledgers set name = '劫持' where kind = 'shared';
select is(
  (select name from public.ledgers where kind = 'shared'),
  '家庭',
  'Non-owner member cannot rename shared ledger'
);

-- 15. Non-owner member cannot delete shared ledger (0 rows deleted).
delete from public.ledgers where kind = 'shared';
select is(
  (select count(*)::int from public.ledgers where kind = 'shared'),
  1,
  'Non-owner member cannot delete shared ledger'
);

-- 16. Non-owner member cannot invite Outsider into shared ledger.
select throws_ok(
  $$
    insert into public.ledger_members (ledger_id, user_id, role)
    select id, '33333333-3333-3333-3333-333333333333'::uuid, 'member'
    from public.ledgers where kind = 'shared';
  $$,
  null,
  'Non-owner member cannot add members to shared ledger'
);

-- Switch to Outsider.
reset role;
select pg_temp.act_as('33333333-3333-3333-3333-333333333333', 'outsider@test.local');

-- 17. Outsider sees only 1 ledger (own personal) and 1 ledger_members row.
select is(
  (select count(*)::int from public.ledger_members),
  1,
  'Outsider only sees their own ledger_members row'
);

-- 18. Outsider sees 0 transactions (neither Admin personal nor Family shared).
select is(
  (select count(*)::int from public.transactions),
  0,
  'Outsider cannot see other ledgers transactions'
);

-- 19. Outsider cannot call get_period_series on a ledger they do not belong to.
reset role;
do $$
declare
  v_shared_id uuid;
begin
  select id into v_shared_id from public.ledgers where kind = 'shared' limit 1;
  perform set_config('app.test_shared_id', v_shared_id::text, true);
end $$;
select pg_temp.act_as('33333333-3333-3333-3333-333333333333', 'outsider@test.local');
select throws_ok(
  $$ select * from public.get_period_series(current_setting('app.test_shared_id')::uuid, '2026-11-01', '2026-11-30', 'month'); $$,
  null,
  'Outsider cannot call get_period_series on non-member ledger'
);

-- 21-31. Tags: ledger-scoped labels that never change period totals.
reset role;
do $$
begin
  perform set_config('app.test_personal_id',
    (select id::text from public.ledgers where kind = 'personal' and created_by = '11111111-1111-1111-1111-111111111111'), true);
end $$;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111', 'admin@test.local');

insert into public.tags (id, ledger_id, name, start_on, end_on) values
  ('aaaaaaaa-0000-0000-0000-000000000001', current_setting('app.test_personal_id')::uuid, '個人標籤', null, null),
  ('aaaaaaaa-0000-0000-0000-000000000002', current_setting('app.test_shared_id')::uuid, '東京旅行', '2026-11-27', '2026-11-30');

select throws_ok(
  $$ insert into public.tags (ledger_id, name, start_on) values (current_setting('app.test_shared_id')::uuid, '半個期間', '2026-11-01'); $$,
  '23514', null, 'A tag needs both dates or neither'
);

select throws_ok(
  $$ update public.transactions set tag_id = 'aaaaaaaa-0000-0000-0000-000000000001' where note = 'family-shared'; $$,
  'P0001', null, 'A transaction cannot take a tag from another ledger'
);

update public.transactions set tag_id = 'aaaaaaaa-0000-0000-0000-000000000002' where note = 'family-shared';
select is(
  (select expense_total + income_total from public.get_tag_summary(current_setting('app.test_shared_id')::uuid)
    where tag_id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  500::bigint, 'get_tag_summary totals a tag over all dates'
);
select is(
  (select count(*)::int from public.get_tag_summary(current_setting('app.test_shared_id')::uuid, '2026-12-01', '2026-12-31')),
  0, 'get_tag_summary respects the period'
);
select is(
  (select sum(total_amount)::int from public.get_period_summary(current_setting('app.test_shared_id')::uuid, '2026-11-01', '2026-11-30')),
  500, 'A tagged transaction still counts once in the period total'
);

-- Moving to another ledger drops the tag (also for clients that do not know about tags).
insert into public.transactions (ledger_id, category_id, amount, occurred_on, note, created_by, tag_id)
select c.ledger_id, c.id, 70, '2026-11-29', 'moved', '11111111-1111-1111-1111-111111111111'::uuid, 'aaaaaaaa-0000-0000-0000-000000000002'
from public.categories c where c.ledger_id = current_setting('app.test_shared_id')::uuid limit 1;
update public.transactions set
  ledger_id = current_setting('app.test_personal_id')::uuid,
  category_id = (select id from public.categories where ledger_id = current_setting('app.test_personal_id')::uuid limit 1)
where note = 'moved';
select is(
  (select tag_id from public.transactions where note = 'moved'),
  null::uuid, 'Moving a transaction to another ledger clears its tag'
);

reset role;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222', 'member@test.local');
select results_eq(
  $$ select name from public.tags $$, array['東京旅行'], 'Member sees shared tags but not another personal ledger''s'
);

reset role;
select pg_temp.act_as('33333333-3333-3333-3333-333333333333', 'outsider@test.local');
select is((select count(*)::int from public.tags), 0, 'Outsider sees no tags');
select throws_ok(
  $$ insert into public.tags (ledger_id, name) values (current_setting('app.test_shared_id')::uuid, '入侵'); $$,
  '42501', null, 'Outsider cannot create a tag in a ledger they do not belong to'
);
select throws_ok(
  $$ select * from public.get_tag_summary(current_setting('app.test_shared_id')::uuid); $$,
  null, 'Outsider cannot call get_tag_summary on non-member ledger'
);

reset role;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111', 'admin@test.local');
delete from public.tags where id = 'aaaaaaaa-0000-0000-0000-000000000002';
select is(
  (select count(*)::int from public.transactions where note = 'family-shared' and tag_id is null),
  1, 'Deleting a tag keeps its transactions, untagged'
);

-- 20. Anon role has no permission to read transactions.
reset role;
set local role anon;
select throws_ok(
  $$ select count(*) from public.transactions; $$,
  null,
  'Anon role cannot read transactions'
);

reset role;
select * from finish();

rollback;
