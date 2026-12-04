import { dockAccess } from "@/lib/dock-access";
import { legacyProjectField } from "@/lib/dock-project";
import { db } from "@/lib/supabase";
import { dockDeadline } from "@/lib/dock-deadline";
import Link from "next/link";
import {
  getActiveWorkspaceId,
  getAllProjects,
  getCurrentWorkspace,
  getGoals,
  getProjects,
  getTasks,
  getWorkspaceMembers,
} from "@/lib/data";
import { WITH_DOCK_ID } from "@/lib/meeting-inbox";
import { ProjectAccordion, NewProjectButton } from "@/components/ProjectParts";

export const dynamic = "force-dynamic";

export default async function ProjectsPage({
  searchParams,
}: PageProps<"/projects">) {
  if ((await getActiveWorkspaceId()) === WITH_DOCK_ID) {
    const access = await dockAccess();
    if (!access) return null;
    const query = await searchParams;
    const tab = ["production", "maintenance", "archive"].includes(String(query.tab)) ? String(query.tab) : "active";
    const filter = query.filter === "unlinked" || query.filter === "no-steps" ? query.filter : null;
    const [all, tasks, members, steps, customers, goals] = await Promise.all([
      getAllProjects(),
      getTasks(),
      getWorkspaceMembers(),
      db
        .from("dock_steps")
        .select("id,project_id,title,position,completed_on,due_on,owner_id")
        .order("position").order("id"),
      db.from("dock_customers").select("id,name"),
      getGoals(),
    ]);
    if (steps.error || customers.error)
      throw new Error("案件の工程を取得できませんでした。");
    const filtered = all.filter(p => {
      if (tab === "archive") return p.archived;
      if (p.archived || (tab !== "active" && tab !== p.phase)) return false;
      if (filter === "unlinked") return !p.dock_customer_id;
      if (filter === "no-steps") return !steps.data.some(s => s.project_id === p.id);
      return true;
    });
    const showAll = tab === "active" && !filter;
    const cards = filtered.map(p => {
      const mine = tasks.filter((t) => t.project_id === p.id),
        stages = steps.data!.filter((s) => s.project_id === p.id),
        unfinished = stages.filter(s => !s.completed_on),
        [current, following] = unfinished;
      const owners = members.filter(m => p.dock_owner_ids?.includes(m.id) || current?.owner_id === m.id)
        .map(m => m.name).join(" / ");
      const next = mine
        .filter((t) => t.status !== "done")
        .sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
      const date = [next?.due_date, current?.due_on, p.dock_finish_on || legacyProjectField(p.detail, "完了予定日")]
          .filter(Boolean)
          .sort()[0],
        risk = !p.archived && date ? dockDeadline(date) : null;
      return {
        id: p.id, title: p.title, workspace_id: p.workspace_id, phase: p.phase,
        archived: p.archived, color: p.color, category: p.category, goal_id: p.goal_id,
        operations: {
          customer: customers.data!.find(c => c.id === p.dock_customer_id)?.name || p.client_name || "未登録",
          step: current?.title || (stages.length ? "全工程完了" : "工程未登録"),
          nextStep: following?.title || "—",
          owners: owners || legacyProjectField(p.detail, "担当") || members.find(m => m.id === next?.owner_id)?.name || "未設定",
          deadline: risk?.label,
          archive: [p.dock_archived_on, p.dock_archive_reason].filter(Boolean).join(" ・ ") || "終了理由未登録",
        },
      };
    });
    return (
      <section className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold">プロジェクト</h1>
          {access.edit_operations && <Link href="/projects/new" className="wd-primary">＋ プロジェクトを追加</Link>}
        </header>
        <nav className="wd-tabs">
          {Object.entries({
            active: "すべて",
            production: "制作中",
            maintenance: "伴走中",
            archive: "完了・アーカイブ",
          }).map(([key, label]) => (
            <Link
              aria-current={key === tab ? "page" : undefined}
              key={key}
              href={"/projects?tab=" + key}
            >
              {label}
            </Link>
          ))}
          <span className="grow" />
          <Link href="/customers?stage=negotiation">商談中の顧客 →</Link>
        </nav>
        {filter && <div className="wd-note">{filter === "unlinked" ? "顧客未紐づけ" : "工程未登録"}の案件 <Link className="underline" href="/projects">フィルターを解除</Link></div>}
        {cards.length > 0 || showAll ? (
          <ProjectAccordion projects={cards} tasks={showAll ? tasks : tasks.filter(t => t.project_id)}
            members={members} goals={goals} boardMode={tab === "active"} />
        ) : <p className="wd-panel wd-empty">該当する案件はありません。</p>}
      </section>
    );
  }
  const [projects, tasks, members, goals, workspace] = await Promise.all([
    getProjects(), getTasks(), getWorkspaceMembers(), getGoals(), getCurrentWorkspace(),
  ]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">プロジェクト</h1>
          <p className="mt-0.5 text-xs text-ink-mute">
            仕事の塊。中のタスクが全部終わっても消えません。次のタスクがまた出てくるからです。
          </p>
        </div>
        <NewProjectButton goals={goals} />
      </div>

      <ProjectAccordion
        projects={projects}
        tasks={tasks}
        members={members}
        goals={goals}
        boardMode={workspace?.name.trim().toLowerCase() === "with dock"}
      />
    </div>
  );
}
