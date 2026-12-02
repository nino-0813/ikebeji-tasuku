import Link from "next/link";
import { getTasks, getProjects } from "@/lib/data";
import { dockAccess } from "@/lib/dock-access";
import { cashOutlook } from "@/lib/dock-cash";
import { dockFinance } from "@/lib/dock-finance-data";
import { dockToday } from "@/lib/dock-project";
import { db } from "@/lib/supabase";
import { money, MonthBars } from "./DockCharts";
import { DockGate } from "./DockGate";
import { JournalDashboard, JournalSection } from "./JournalDashboard";

export async function DockHome() {
  const access = await dockAccess();
  if (!access) return <DockGate />;
  const today = dockToday();
  const month = today.slice(0, 7);
  const [tasks, projects, pending, finance, steps, sync] = await Promise.all([
    getTasks(), getProjects(),
    db.from("dock_proposals").select("kind", { count: "exact" }).eq("state", "pending"),
    access.view_finance ? dockFinance(month) : null,
    db.from("dock_steps").select("id,project_id,title,due_on"),
    db.from("dock_sync_runs").select("succeeded").order("finished_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (pending.error || steps.error || sync.error) throw new Error("ホームを取得できませんでした。");
  const active = projects.filter(p => p.phase !== "sales");
  const withSteps = new Set(steps.data.map(s => s.project_id));
  const overdueProjects = new Set(tasks.filter(t => t.status !== "done" && t.due_date < today && t.project_id).map(t => t.project_id));
  const totals = finance ? cashOutlook(month, finance.targets, finance.payments, finance.sales)[0] : null;
  const cash = totals ? {
    received: money(totals.received),
    remaining: totals.target === null ? "目標未設定" : `目標まで ${money(Math.max(0, totals.target - totals.received))}`,
  } : undefined;
  const breakdown = Object.entries({ customer: "顧客", project: "案件", task: "タスク", improvement: "改善" })
    .map(([key, label]) => label + " " + pending.data.filter(p => p.kind === key).length).join(" / ");
  const checks = [
    { label: "期限超過の作業がある案件", count: overdueProjects.size, href: "/projects" },
    { label: "顧客未紐づけ", count: active.filter(p => !p.dock_customer_id).length, href: "/projects?filter=unlinked" },
    { label: "工程未登録", count: active.filter(p => !withSteps.has(p.id)).length, href: "/projects?filter=no-steps" },
  ].filter(row => row.count > 0);
  return (
    <>
      <JournalDashboard tasks={tasks} today={today} milestones={[
        ...steps.data.filter(s => s.due_on && projects.some(p => p.id === s.project_id)).map(s => ({ id:s.id, title:s.title, date:s.due_on, href:"/projects/" + s.project_id, label:"工程" })),
        ...projects.filter(p => p.dock_finish_on).map(p => ({ id:p.id, title:p.title, date:p.dock_finish_on!, href:"/projects/" + p.id, label:"納期" })),
      ]} dock={{ pending: pending.count ?? 0, breakdown, cash }} />
      <JournalSection id="review" title="案件の確認事項" href="/today" link="今日の作業へ">
        {checks.map(row => <Link className="journal-detail-row" key={row.href} href={row.href}><strong>{row.label}</strong><span>{row.count}件 →</span></Link>)}
        {sync.data?.succeeded === false && <Link className="journal-detail-row" href="/settings#drive-sync"><strong>Drive同期に失敗</strong><span>実行履歴を見る →</span></Link>}
        {!checks.length && sync.data?.succeeded !== false && <p className="journal-detail-row">確認が必要な案件はありません。</p>}
      </JournalSection>
      <JournalSection id="projects" title="進行中の案件" href="/projects" link="すべて見る">
        <div className="journal-projects">{active.slice(0, 6).map(p => <Link key={p.id} href={`/projects/${p.id}`}>
          <span className={`journal-tag ${p.phase === "maintenance" ? "done" : "doing"}`}>{p.phase === "maintenance" ? "伴走中" : "制作中"}</span>
          <strong>{p.title}</strong>
        </Link>)}</div>
        {!active.length && <p className="journal-detail-row">進行中の案件はありません。</p>}
      </JournalSection>
      {totals && <JournalSection id="finance" title="今月の入金" href="/cash" link="目標・入金を開く">
        <div className="journal-finance">
          <div><span>今月の実入金</span><strong>{cash?.received}</strong>
            <p>{cash?.remaining}</p></div>
          <div><MonthBars row={totals} /></div>
        </div>
      </JournalSection>}
    </>
  );
}
