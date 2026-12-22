-- Migration: 20261222000001_tags.sql
-- Tags: an optional label per transaction (e.g. a trip) beside its category. Tagged transactions stay in
-- every period total and budget; a tag only adds a second way to add them up.
-- Safe to re-run (idempotent).

-- 1. Table: public.tags
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 30),
  -- With dates, the app preselects the tag for expenses that fall inside them.
  start_on date null,
  end_on date null,
  archived_at timestamptz null,
  created_at timestamptz not null default now(),
  constraint tags_dates_check check (
    (start_on is null) = (end_on is null) and (start_on is null or end_on >= start_on)
  )
);

create index if not exists idx_tags_ledger on public.tags (ledger_id, created_at desc);

-- 2. transactions.tag_id: at most one tag; deleting a tag keeps its transactions
alter table public.transactions
  add column if not exists tag_id uuid null references public.tags(id) on delete set null;

create index if not exists idx_transactions_tag
  on public.transactions (tag_id, occurred_on desc)
  where tag_id is not null;

-- 3. A transaction's tag belongs to the same ledger. Moving a transaction to another ledger drops its old
--    tag here, so clients that do not send tag_id can still move it.
create or replace function public.check_transaction_tag_ledger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.ledger_id <> old.ledger_id and new.tag_id = old.tag_id then
    new.tag_id := null;
  end if;

  if new.tag_id is not null and not exists (
    select 1 from public.tags where id = new.tag_id and ledger_id = new.ledger_id
  ) then
    raise exception 'Tag % does not belong to ledger %', new.tag_id, new.ledger_id;
  end if;

  return new;
end;
$$;

drop trigger if exists tr_check_transaction_tag_ledger on public.transactions;
create trigger tr_check_transaction_tag_ledger
  before insert or update on public.transactions
  for each row
  execute function public.check_transaction_tag_ledger();

-- 4. Row Level Security: any ledger member manages its tags, like categories
alter table public.tags enable row level security;

drop policy if exists "Members can select tags" on public.tags;
create policy "Members can select tags"
  on public.tags for select to authenticated
  using (public.is_ledger_member(ledger_id));

drop policy if exists "Members can insert tags" on public.tags;
create policy "Members can insert tags"
  on public.tags for insert to authenticated
  with check (public.is_ledger_member(ledger_id));

drop policy if exists "Members can update tags" on public.tags;
create policy "Members can update tags"
  on public.tags for update to authenticated
  using (public.is_ledger_member(ledger_id))
  with check (public.is_ledger_member(ledger_id));

drop policy if exists "Members can delete tags" on public.tags;
create policy "Members can delete tags"
  on public.tags for delete to authenticated
  using (public.is_ledger_member(ledger_id));

-- 5. Totals per tag, over one period or (without dates) over everything
create or replace function public.get_tag_summary(
  p_ledger_id uuid,
  p_start date default null,
  p_end date default null
)
returns table (
  tag_id uuid,
  tag_name text,
  expense_total bigint,
  income_total bigint,
  tx_count bigint
)
language plpgsql
security definer
stable
set search_path = ''
as $$
begin
  if not public.is_ledger_member(p_ledger_id) then
    raise exception 'Not a member of ledger %', p_ledger_id;
  end if;

  return query
  select
    g.id,
    g.name,
    coalesce(sum(t.amount) filter (where cg.kind = 'expense'), 0)::bigint,
    coalesce(sum(t.amount) filter (where cg.kind = 'income'), 0)::bigint,
    count(*)::bigint
  from public.transactions t
  join public.tags g on g.id = t.tag_id
  join public.categories c on c.id = t.category_id
  join public.category_groups cg on cg.id = c.group_id
  where t.ledger_id = p_ledger_id
    and (p_start is null or t.occurred_on >= p_start)
    and (p_end is null or t.occurred_on <= p_end)
  group by g.id, g.name
  order by 3 desc, g.name asc;
end;
$$;

-- 6. Permissions. ledger_id is not updatable: a tag never moves between ledgers.
revoke all on table public.tags from public, anon, authenticated;
grant select, insert, delete on table public.tags to authenticated;
grant update (name, start_on, end_on, archived_at) on table public.tags to authenticated;

revoke all on function public.get_tag_summary(uuid, date, date) from public, anon;
grant execute on function public.get_tag_summary(uuid, date, date) to authenticated;
revoke all on function public.check_transaction_tag_ledger() from public, anon, authenticated;
