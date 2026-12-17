-- Migration: 20261217000001_fix_allowed_emails_delete_policy.sql
-- Fix: RLS policy "Admins can delete non-self allowed emails" previously queried auth.users
-- directly with the caller's (authenticated) privileges, causing "permission denied for table users".
-- Wrap the email lookup in a security definer helper, matching is_admin() / is_allowed_user().

create or replace function public.current_user_email()
returns text
language sql
security definer
stable
set search_path = ''
as $$
  select lower(coalesce(
    auth.jwt()->>'email',
    (select email from auth.users where id = (select auth.uid())),
    ''
  ));
$$;

revoke all on function public.current_user_email() from public, anon;
grant execute on function public.current_user_email() to authenticated;

drop policy if exists "Admins can delete non-self allowed emails" on public.allowed_emails;
create policy "Admins can delete non-self allowed emails"
  on public.allowed_emails for delete to authenticated
  using (
    public.is_admin()
    and email <> public.current_user_email()
  );
