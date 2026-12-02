// Print a single SQL Editor transaction for installing the two team boards in a new destination.
import { readFileSync } from "node:fs";

function sql(file) {
  return readFileSync(new URL("../supabase/" + file, import.meta.url), "utf8");
}

function transactionBody(script) {
  // These source files use standalone transaction delimiters. PL/pgSQL bodies use bare BEGIN.
  return script.replace(/^(?:begin|commit);[ \t]*$/gim, "").trim();
}

const schema = sql("schema.sql");
const base = schema.slice(schema.indexOf("create table if not exists tm_workspaces"));
// schema.sql also seeds two legacy workspaces. This installation uses the two shared boards.
const teamSchema = base.replace(/^  \('00000000-0000-4000-8000-00000000000[24]',[^\n]+\n/gm, "");
const operations = sql("migrations/20261124010000_dock_operations.sql").split("select 'WITH DOCK DB ready'")[0];
const dashboard = sql("migrations/20261127010000_dock_dashboard.sql");
const invites = sql("migrations/20261202020000_member_invites.sql");

const start = `-- イケベジ・with dock の新規セットアップ
begin;
set local search_path = public, pg_temp;
set local lock_timeout = '5s';
select pg_advisory_xact_lock(hashtext('two-team-dashboard-setup'));
do $guard$
begin
  if exists (select from pg_class where relnamespace = 'public'::regnamespace
             and (left(relname, 3) = 'tm_' or left(relname, 5) = 'dock_'))
     or exists (select from pg_proc where pronamespace = 'public'::regnamespace
                and (left(proname, 3) = 'tm_' or left(proname, 5) = 'dock_')) then
    raise exception 'ダッシュボード用のオブジェクトが既にあります。新規セットアップを中止しました。';
  end if;
  if exists (select from storage.buckets where id = 'task-attachments') then
    raise exception '同名の添付ファイル保管場所が既にあります。設定を確認してください。';
  end if;
end $guard$;`;

const finish = `revoke all on tm_members, tm_workspaces, tm_workspace_members, tm_projects,
  tm_tasks, tm_subtasks, tm_comments, tm_goals, tm_goal_logs, tm_meetings,
  tm_inbox_items, tm_task_attachments, tm_team_entries from public, anon, authenticated;
grant select, insert, update, delete on tm_members, tm_workspaces, tm_workspace_members,
  tm_projects, tm_tasks, tm_subtasks, tm_comments, tm_goals, tm_goal_logs, tm_meetings,
  tm_inbox_items, tm_task_attachments to service_role;
grant select, insert on tm_team_entries to service_role;
notify pgrst, 'reload schema';
commit;
select w.name as "ワークスペース", count(m.member_id) as "担当者数"
from public.tm_workspaces w
left join public.tm_workspace_members m on m.workspace_id = w.id
where w.id in ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000005')
group by w.id, w.name order by w.id;`;

console.log([start, ...[teamSchema, operations, dashboard, invites].map(transactionBody), finish].join("\n\n"));
