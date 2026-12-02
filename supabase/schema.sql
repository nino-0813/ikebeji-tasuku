-- ============================================================
-- イケベジ 進行ボード / スキーマ
-- Supabase → SQL Editor に丸ごと貼り付けて Run してください。
-- 何度流しても壊れません（作成済みならスキップされます）。
--
-- 階層:  目標（長期 → 短期） → プロジェクト → タスク → サブタスク
-- ============================================================

-- ---------- ページ ----------
create table if not exists tm_workspaces (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 40),
  color      text not null default '#15803d',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into tm_workspaces (id, name, color, sort_order) values
  ('00000000-0000-4000-8000-000000000001', 'イケベジweb', '#15803d', 1),
  ('00000000-0000-4000-8000-000000000002', 'naco',         '#2563eb', 2),
  ('00000000-0000-4000-8000-000000000004', '本間 個人',    '#7c3aed', 3),
  ('00000000-0000-4000-8000-000000000005', 'with dock',    '#0891b2', 4)
on conflict (id) do update set name = excluded.name, color = excluded.color, sort_order = excluded.sort_order;

-- ---------- メンバー ----------
create table if not exists tm_members (
  id          text primary key,
  name        text not null,
  color       text not null,
  sort_order  int  not null default 0
);

-- ---------- 目標 / KPI ----------
-- horizon で長期・短期を分ける。短期は parent_goal_id で長期にぶら下げる
-- （例: 長期「12月までに定期購入者100人」の下に 短期「9月末までに40人」）。
create table if not exists tm_goals (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  category      text not null check (category in ('marketing','system')),
  unit          text not null default '円',
  target_value  numeric not null,
  current_value numeric not null default 0,
  start_date    date not null default current_date,
  deadline      date not null,
  memo          text,
  archived      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table tm_goals add column if not exists horizon text not null default 'long';
alter table tm_goals add column if not exists parent_goal_id uuid references tm_goals(id) on delete set null;

do $$ begin
  alter table tm_goals add constraint tm_goals_horizon_check check (horizon in ('long','short'));
exception when duplicate_object then null; end $$;

create index if not exists tm_goals_parent_idx on tm_goals(parent_goal_id);

create table if not exists tm_goal_logs (
  id          uuid primary key default gen_random_uuid(),
  goal_id     uuid not null references tm_goals(id) on delete cascade,
  recorded_on date not null default current_date,
  value       numeric not null,
  memo        text,
  created_at  timestamptz not null default now()
);
create index if not exists tm_goal_logs_goal_idx on tm_goal_logs(goal_id, recorded_on desc);

-- ---------- プロジェクト（大タスク） ----------
-- 中のタスクが全部終わっても消さない。同じプロジェクトから次のタスクが出てくるため。
-- 畳むときは archived を true にする。
create table if not exists tm_projects (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  detail     text,
  category   text not null check (category in ('marketing','system')),
  goal_id    uuid references tm_goals(id) on delete set null,
  color      text not null default '#15803d',
  archived   boolean not null default false,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tm_projects_goal_idx  on tm_projects(goal_id);
create index if not exists tm_projects_order_idx on tm_projects(archived, sort_order);

alter table tm_projects add column if not exists phase text not null default 'production';
do $$ begin
  alter table tm_projects add constraint tm_projects_phase_check
    check (phase in ('sales','production','maintenance'));
exception when duplicate_object then null; end $$;

-- Web制作案件の顧客・収支情報
alter table tm_projects add column if not exists client_name text;
alter table tm_projects add column if not exists client_contact_name text;
alter table tm_projects add column if not exists client_email text;
alter table tm_projects add column if not exists client_phone text;
alter table tm_projects add column if not exists client_website text;
alter table tm_projects add column if not exists contract_amount numeric not null default 0;
alter table tm_projects add column if not exists invoiced_amount numeric not null default 0;
alter table tm_projects add column if not exists paid_amount numeric not null default 0;
alter table tm_projects add column if not exists maintenance_monthly_fee numeric not null default 0;
alter table tm_projects add column if not exists payment_due_date date;

-- ---------- 打ち合わせ ----------
create table if not exists tm_meetings (
  id         uuid primary key default gen_random_uuid(),
  held_on    date not null default current_date,
  title      text not null,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tm_meetings_held_idx on tm_meetings(held_on desc);

-- ---------- タスク ----------
-- owner_id と due_date を NOT NULL にしているのが肝。
-- 「誰かがいつかやる」タスクをDBレベルで作れなくしている。
create table if not exists tm_tasks (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  detail            text,
  category          text not null check (category in ('marketing','system')),
  status            text not null default 'todo' check (status in ('todo','doing','waiting','done')),
  owner_id          text not null references tm_members(id),
  start_date        date not null default current_date,
  due_date          date not null,
  priority          text not null default 'mid' check (priority in ('high','mid','low')),
  waiting_on        text,
  goal_id           uuid references tm_goals(id) on delete set null,
  meeting_id        uuid references tm_meetings(id) on delete set null,
  sort_order        double precision not null default 0,
  status_changed_at timestamptz not null default now(),
  done_at           timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table tm_tasks add column if not exists project_id uuid references tm_projects(id) on delete set null;
alter table tm_tasks add column if not exists start_date date;
update tm_tasks set start_date = least(created_at::date, due_date) where start_date is null;
alter table tm_tasks alter column start_date set default current_date;
alter table tm_tasks alter column start_date set not null;

do $$ begin
  alter table tm_tasks add constraint tm_tasks_date_order_check check (start_date <= due_date);
exception when duplicate_object then null; end $$;

create index if not exists tm_tasks_status_idx  on tm_tasks(status, sort_order);
create index if not exists tm_tasks_owner_idx   on tm_tasks(owner_id);
create index if not exists tm_tasks_due_idx     on tm_tasks(due_date);
create index if not exists tm_tasks_meeting_idx on tm_tasks(meeting_id);
create index if not exists tm_tasks_project_idx on tm_tasks(project_id);
create index if not exists tm_tasks_start_date_idx on tm_tasks(start_date);

-- ---------- タスクのやり取り ----------
create table if not exists tm_comments (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references tm_tasks(id) on delete cascade,
  author_id  text not null references tm_members(id),
  body       text not null,
  created_at timestamptz not null default now()
);
create index if not exists tm_comments_task_idx on tm_comments(task_id, created_at);

-- ---------- Inbox / あとで整理するメモ ----------
create table if not exists tm_inbox_items (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  detail     text,
  created_by text references tm_members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists tm_inbox_items_created_idx on tm_inbox_items(created_at desc);

-- ---------- サブタスク ----------
create table if not exists tm_subtasks (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references tm_tasks(id) on delete cascade,
  title      text not null,
  done       boolean not null default false,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists tm_subtasks_task_idx on tm_subtasks(task_id, sort_order, created_at);

-- ---------- ページ所属 ----------
alter table tm_goals       add column if not exists workspace_id uuid references tm_workspaces(id) on delete restrict;
alter table tm_projects    add column if not exists workspace_id uuid references tm_workspaces(id) on delete restrict;
alter table tm_meetings    add column if not exists workspace_id uuid references tm_workspaces(id) on delete restrict;
alter table tm_tasks       add column if not exists workspace_id uuid references tm_workspaces(id) on delete restrict;
alter table tm_inbox_items add column if not exists workspace_id uuid references tm_workspaces(id) on delete restrict;

update tm_goals       set workspace_id = '00000000-0000-4000-8000-000000000001' where workspace_id is null;
update tm_projects    set workspace_id = '00000000-0000-4000-8000-000000000001' where workspace_id is null;
update tm_meetings    set workspace_id = '00000000-0000-4000-8000-000000000001' where workspace_id is null;
update tm_tasks       set workspace_id = '00000000-0000-4000-8000-000000000001' where workspace_id is null;
update tm_inbox_items set workspace_id = '00000000-0000-4000-8000-000000000001' where workspace_id is null;

alter table tm_goals       alter column workspace_id set default '00000000-0000-4000-8000-000000000001', alter column workspace_id set not null;
alter table tm_projects    alter column workspace_id set default '00000000-0000-4000-8000-000000000001', alter column workspace_id set not null;
alter table tm_meetings    alter column workspace_id set default '00000000-0000-4000-8000-000000000001', alter column workspace_id set not null;
alter table tm_tasks       alter column workspace_id set default '00000000-0000-4000-8000-000000000001', alter column workspace_id set not null;
alter table tm_inbox_items alter column workspace_id set default '00000000-0000-4000-8000-000000000001', alter column workspace_id set not null;

create index if not exists tm_goals_workspace_idx    on tm_goals(workspace_id);
create index if not exists tm_projects_workspace_idx on tm_projects(workspace_id);
create index if not exists tm_projects_phase_idx on tm_projects(workspace_id, phase, sort_order);
create index if not exists tm_meetings_workspace_idx on tm_meetings(workspace_id);
create index if not exists tm_tasks_workspace_idx    on tm_tasks(workspace_id);
create index if not exists tm_inbox_workspace_idx    on tm_inbox_items(workspace_id);

-- ---------- タスク添付ファイル ----------
create table if not exists tm_task_attachments (
  id           uuid primary key default gen_random_uuid(),
  task_id      uuid not null references tm_tasks(id) on delete cascade,
  file_name    text not null,
  storage_path text not null unique,
  content_type text,
  size_bytes   bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  uploaded_by  text references tm_members(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists tm_task_attachments_task_idx on tm_task_attachments(task_id, created_at);

insert into storage.buckets (id, name, public, file_size_limit)
values ('task-attachments', 'task-attachments', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

-- ---------- 自動更新 ----------
create or replace function tm_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ステータスが変わった時刻を記録する。これが「何日止まっているか」の基準になる。
create or replace function tm_touch_task() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if new.status is distinct from old.status then
    new.status_changed_at := now();
    if new.status = 'done' then
      new.done_at := now();
    else
      new.done_at := null;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists tm_tasks_touch    on tm_tasks;
drop trigger if exists tm_goals_touch    on tm_goals;
drop trigger if exists tm_meetings_touch on tm_meetings;
drop trigger if exists tm_projects_touch on tm_projects;
drop trigger if exists tm_workspaces_touch on tm_workspaces;

create trigger tm_tasks_touch    before update on tm_tasks    for each row execute function tm_touch_task();
create trigger tm_goals_touch    before update on tm_goals    for each row execute function tm_touch_updated_at();
create trigger tm_meetings_touch before update on tm_meetings for each row execute function tm_touch_updated_at();
create trigger tm_projects_touch before update on tm_projects for each row execute function tm_touch_updated_at();
create trigger tm_workspaces_touch before update on tm_workspaces for each row execute function tm_touch_updated_at();

-- ---------- RLS ----------
-- 公開ポリシーは作らない。アクセスは全てアプリのサーバー側（service_role）経由。
alter table tm_members     enable row level security;
alter table tm_workspaces  enable row level security;
alter table tm_goals       enable row level security;
alter table tm_goal_logs   enable row level security;
alter table tm_projects    enable row level security;
alter table tm_meetings    enable row level security;
alter table tm_tasks       enable row level security;
alter table tm_comments    enable row level security;
alter table tm_inbox_items enable row level security;
alter table tm_subtasks    enable row level security;
alter table tm_task_attachments enable row level security;

-- ---------- メンバー登録 ----------
insert into tm_members (id, name, color, sort_order) values
  ('ninomiya', '二宮',   '#2563eb', 1),
  ('honma',    '本間',   '#059669', 2),
  ('goda',     'ゴーダ', '#d97706', 3),
  ('toru',     'とおるさん', '#0891b2', 4)
on conflict (id) do update
  set name = excluded.name, color = excluded.color, sort_order = excluded.sort_order;

-- ---------- ページ構成員 ----------
create table if not exists tm_workspace_members (
  workspace_id uuid not null references tm_workspaces(id) on delete cascade,
  member_id    text not null references tm_members(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (workspace_id, member_id)
);
create index if not exists tm_workspace_members_member_idx on tm_workspace_members(member_id);

insert into tm_workspace_members (workspace_id, member_id) values
  ('00000000-0000-4000-8000-000000000001', 'ninomiya'),
  ('00000000-0000-4000-8000-000000000001', 'honma'),
  ('00000000-0000-4000-8000-000000000001', 'goda'),
  ('00000000-0000-4000-8000-000000000002', 'honma'),
  ('00000000-0000-4000-8000-000000000002', 'goda'),
  ('00000000-0000-4000-8000-000000000004', 'honma'),
  ('00000000-0000-4000-8000-000000000005', 'honma'),
  ('00000000-0000-4000-8000-000000000005', 'ninomiya'),
  ('00000000-0000-4000-8000-000000000005', 'toru')
on conflict (workspace_id, member_id) do nothing;

alter table tm_workspace_members enable row level security;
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
