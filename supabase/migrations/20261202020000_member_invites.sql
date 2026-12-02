create table if not exists public.tm_member_invites (
  member_id text primary key references public.tm_members(id) on delete cascade,
  digest text not null unique check (length(digest) = 64),
  expires_at timestamptz not null,
  available_at timestamptz not null default now(),
  claim_id uuid
);
alter table public.tm_member_invites enable row level security;
revoke all on public.tm_member_invites from public, anon, authenticated, service_role;
grant select, update (available_at, claim_id) on public.tm_member_invites to service_role;
notify pgrst, 'reload schema';
