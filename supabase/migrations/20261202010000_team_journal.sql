begin;
insert into tm_workspace_members (workspace_id, member_id)
select w.id, m.id from tm_workspaces w cross join tm_members m
where w.id in ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005')
and m.id in ('ninomiya', 'honma', 'goda', 'toru')
on conflict do nothing;

create table if not exists tm_team_entries (
  id uuid primary key,
  workspace_id uuid not null references tm_workspaces,
  project_id uuid references tm_projects on delete set null,
  project_title text not null,
  author_id text not null references tm_members,
  kind text not null check (kind in ('need','decision','next','sale')),
  customer text not null check (char_length(customer) between 1 and 160),
  body text not null check (char_length(body) between 1 and 3000),
  entry_date date not null,
  amount bigint,
  created_at timestamptz not null default now(),
  check ((kind = 'sale' and amount is not null and amount <> 0 and abs(amount::numeric) <= 999999999999)
    or (kind <> 'sale' and amount is null))
);
alter table tm_team_entries enable row level security;
create index if not exists tm_team_entries_workspace_date on tm_team_entries(workspace_id, entry_date desc, id);
commit;
