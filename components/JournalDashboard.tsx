"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import {
  ArrowRight, ArrowUpRight, BookMarked, CalendarDays, CalendarRange, CheckCheck, CheckSquare,
  ChevronLeft, ChevronRight, CircleAlert, ClipboardList, Flag, FolderClosed, Inbox, Layers,
  ListFilter, ListTodo, NotebookPen, Plus, RotateCcw, Search, Target, Users, Wallet, X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { ProjectRegister, StickyBoard, WeekRegister, type Milestone } from "./TeamBoard";
import { useTaskUI } from "./TaskUI";
import { nudgeTask, setTaskStatus } from "@/lib/actions";
import { dockToday } from "@/lib/dock-project";
import { formatDateLong } from "@/lib/format";
import { STATUSES, STALL_DAYS, type Task } from "@/lib/types";

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const views = [
  { key: "all", label: "すべて", icon: ClipboardList },
  { key: "mine", label: "自分の担当", icon: Users },
  { key: "follow", label: "要フォロー", icon: Flag },
  { key: "done", label: "完了", icon: CheckCheck },
] as const;
type View = typeof views[number]["key"];
const pageSize = 5;
const priority = { high: 0, mid: 1, low: 2 };
const day = 86_400_000;
function age(today: string, timestamp: string) {
  return (Date.parse(today) - Date.parse(dockToday(new Date(timestamp)))) / day;
}

function TaskLine({ task, today, follow }: { task: Task; today: string; follow: boolean }) {
  const { canEdit, openTask, members, projects } = useTaskUI();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const project = projects.find(p => p.id === task.project_id);
  const done = task.status === "done";
  const late = !done && task.due_date < today;
  const stalled = !done && age(today, task.status_changed_at) >= STALL_DAYS;
  const status = STATUSES.find(s => s.key === task.status);
  const note = late ? `${(Date.parse(today) - Date.parse(task.due_date)) / day}日超過` : stalled ? `${age(today, task.status_changed_at)}日停滞` : "";
  function update(action: () => Promise<{ error?: string }>) {
    start(async () => {
      setError("");
      try {
        const result = await action();
        if (result.error) setError(result.error);
        else router.refresh();
      } catch {
        setError("更新できませんでした。もう一度お試しください。");
      }
    });
  }
  return (
    <li className="journal-task">
      <time dateTime={task.due_date} className={late ? "late" : ""} title={formatDateLong(task.due_date)}>{task.due_date.slice(5).replace("-", "/")}</time>
      <div className="journal-task-name">
        <i className={`journal-dot ${task.status}`} aria-hidden="true" />
        <div>
          {canEdit ? <button onClick={() => openTask(task)}>{task.title}</button> : project ? <Link href={`/projects/${project.id}`}>{task.title}</Link> : <span>{task.title}</span>}
          <small>{[project?.title, task.status === "waiting" && task.waiting_on, note].filter(Boolean).join(" · ")}</small>
        </div>
      </div>
      <span className={`journal-tag ${task.status}`}>{status?.label}</span>
      <span className="journal-owner">{members.find(m => m.id === task.owner_id)?.name || "未設定"}</span>
      {canEdit && <button type="button" className="journal-check" role="checkbox" aria-checked={done}
        aria-label={`${task.title}を完了${done ? "から戻す" : "にする"}`} disabled={pending}
        onClick={() => update(() => setTaskStatus(task.id, done ? "todo" : "done"))}>{done && <CheckCheck size={13} />}</button>}
      {follow && canEdit && stalled && <button className="journal-nudge" disabled={pending} onClick={() => update(() => nudgeTask(task.id))}><RotateCcw size={12} />仕切り直す</button>}
      {error && <p className="journal-row-error" role="alert">{error}</p>}
    </li>
  );
}

type DockReview = {
  pending: number;
  breakdown: string;
  cash?: { received: string; remaining: string };
};
export function JournalDashboard({ tasks, today, dock, milestones = [], initialMonth }: {
  tasks: Task[]; today: string; dock?: DockReview; milestones?: Milestone[]; initialMonth?: string;
}) {
  const { me, canEdit, openNew, projects, members } = useTaskUI();
  const [panel, setPanel] = useState<"projects" | "week" | "tasks">("projects");
  const [view, setView] = useState<View>("all");
  const [dueOnly, setDueOnly] = useState(false);
  const [month, setMonth] = useState(initialMonth ?? "");
  const router = useRouter();
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [year, setYear] = useState(Number((initialMonth ?? today).slice(0, 4)));
  const register = useRef<HTMLElement>(null);
  const open = tasks.filter(t => t.status !== "done");
  const due = (t: Task) => t.status !== "done" && (dock ? t.owner_id === me?.id && t.due_date <= today : t.due_date === today);
  const follow = (t: Task) => t.status !== "done" && (t.due_date < today || age(today, t.status_changed_at) >= STALL_DAYS);
  const term = query.trim().toLocaleLowerCase();
  const projectNames = new Map(projects.map(p => [p.id, p.title]));
  const memberNames = new Map(members.map(m => [m.id, m.name]));
  const filtered = tasks.filter(t => {
    if (month && !t.due_date.startsWith(month)) return false;
    if (dueOnly && !due(t)) return false;
    if (view === "mine" && (t.owner_id !== me?.id || t.status === "done")) return false;
    if (view === "follow" && !follow(t)) return false;
    if (view === "done" && t.status !== "done") return false;
    return !term || [t.title, projectNames.get(t.project_id ?? ""), memberNames.get(t.owner_id)].some(v => v?.toLocaleLowerCase().includes(term));
  }).sort((a, b) => {
    if (a.status === "done" && b.status === "done") return (b.done_at ?? b.due_date).localeCompare(a.done_at ?? a.due_date);
    return Number(a.status === "done") - Number(b.status === "done") || a.due_date.localeCompare(b.due_date) || priority[a.priority] - priority[b.priority];
  });
  const lastPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  const start = currentPage * pageSize;
  const counts = new Map<string, number>();
  for (const t of tasks) {
    const key = t.due_date.slice(0, 7);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const weekDone = tasks.filter(t => t.status === "done" && t.done_at && age(today, t.done_at) >= 0 && age(today, t.done_at) < 7).length;
  function selectView(next: View) {
    setView(next);
    setDueOnly(false);
    setPage(0);
  }
  function focus(next: View, dueFilter = false, selectedMonth = "") {
    setPanel("tasks");
    selectView(next);
    setDueOnly(dueFilter);
    setMonth(selectedMonth);
    setQuery("");
    register.current?.focus({ preventScroll: true });
    register.current?.scrollIntoView({ block: "nearest" });
  }
  const dueTitle = dock ? "期限を迎えた担当作業" : "今日が期限のタスク";
  function chooseMonth(key: string) {
    if (!initialMonth) { router.push("/months?month=" + key); return; }
    setMonth(key);
    setPage(0);
  }
  function changeYear(next: number) {
    setYear(next);
    if (initialMonth) chooseMonth(String(next) + month.slice(4));
  }
  const taskList = <>
          <div className="journal-views" role="group" aria-label="タスクの表示切替">
            {views.map(({ key, icon: Icon, label }) => <button key={key} aria-pressed={view === key} onClick={() => selectView(key)}><Icon size={14} />{label}</button>)}
          </div>
          <div className="journal-list-heading">
            <h2 id="register-heading"><ArrowUpRight />{initialMonth && Number(month.slice(5)) + "月の"}タスク一覧</h2>
            {!initialMonth && month && <button className="journal-filter" onClick={() => { setMonth(""); setPage(0); }}>{month.replace("-", "/")}<X size={12} aria-label="月の絞り込みを解除" /></button>}
            {dueOnly && <button className="journal-filter" onClick={() => { setDueOnly(false); setPage(0); }}>期限{dock ? "到来" : "が今日"}<X size={12} aria-label="期限の絞り込みを解除" /></button>}
            <button className="journal-search" aria-label="タスクを検索" aria-expanded={search} onClick={() => { setSearch(!search); setQuery(""); setPage(0); }}><Search size={17} /></button>
          </div>
          {view === "follow" && <p className="journal-hint">期限を過ぎたタスクと、{STALL_DAYS}日以上ステータスが変わっていないタスク</p>}
          {search && <label className="journal-search-field"><Search size={15} /><input autoFocus type="search" aria-label="タスク名・案件名・担当者名で検索" placeholder="タスク名・案件名・担当者名で検索" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} /></label>}
          <div className="journal-columns"><span>期限</span><span>タスク / 案件</span><span>状態</span><span>担当</span>{canEdit && <CheckSquare size={13} aria-label="完了" />}</div>
          <ul className="journal-task-list">
            {filtered.slice(start, start + pageSize).map(t => <TaskLine key={t.id} task={t} today={today} follow={view === "follow"} />)}
          </ul>
          {!filtered.length && <p className="journal-empty"><ListFilter size={24} />該当するタスクはありません。</p>}
          <footer className="journal-list-footer">
            <div className="journal-legend"><b>全体</b>{STATUSES.filter(s => s.key !== "done").map(s => <span key={s.key}><i className={`journal-dot ${s.key}`} />{s.label} {open.filter(t => t.status === s.key).length}</span>)}<span><i className="journal-dot done" />直近7日で完了 {weekDone}</span></div>
            <div className="journal-pagination"><span aria-live="polite">{filtered.length ? `${start + 1}–${Math.min(start + pageSize, filtered.length)} / ${filtered.length}` : "0件"}</span>
              <button aria-label="前のタスク" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}><ChevronLeft /></button>
              <button aria-label="次のタスク" disabled={currentPage >= lastPage} onClick={() => setPage(currentPage + 1)}><ChevronRight /></button>
            </div>
          </footer>
  </>;
  const monthShelf = (
      <section className="journal-months" id="months">
        <header className="journal-section-heading"><h2><CalendarRange />{initialMonth ? year + "年" : "月別ビュー"}</h2>
          <div className="journal-range"><button aria-label="前年の月別ビュー" onClick={() => changeYear(year - 1)}><ChevronLeft /></button><span>{year}年</span><button aria-label="翌年の月別ビュー" onClick={() => changeYear(year + 1)}><ChevronRight /></button></div>
        </header>
        <div className="journal-covers">
          {months.map((name, index) => {
            const key = `${year}-${String(index + 1).padStart(2, "0")}`;
            return <button className="journal-month" key={key} aria-pressed={month === key} aria-label={`${year}年${index + 1}月のタスクを表示`} onClick={() => chooseMonth(key)}>
              <span className={`journal-cover month-${index + 1}`}>{name}</span>
              <span className="journal-month-meta"><b>{index + 1}月</b>{today.startsWith(key) && <em>今月</em>}<small>{counts.get(key) ?? 0}件</small></span>
            </button>;
          })}
        </div>
      </section>
  );
  if (initialMonth) return <div className="desk-monthly">
    <header className="desk-heading"><CalendarRange/><h1>月別ビュー</h1><p>期限の月を選んで、チームの作業を振り返る。</p></header>
    {monthShelf}
    <section className="journal-register monthly-register" aria-label="選択した月のタスク">{taskList}</section>
  </div>;
  return (
    <>
      <header className="journal-heading">
        <div>
          {dock ? <Layers className="journal-book" aria-hidden="true" /> : <BookMarked className="journal-book" aria-hidden="true" />}
          <h1>{dock ? "案件 × 運営ダッシュボード" : "タスク × 進行ボード"}</h1>
          <p><CalendarDays size={14} />{formatDateLong(today)}</p>
        </div>
        {canEdit && (dock
          ? <Link className="journal-primary" href="/projects/new"><Plus size={16} />案件を追加</Link>
          : <button className="journal-primary" onClick={() => openNew()}><Plus size={16} />タスクを追加</button>)}
      </header>
      <div className="journal-grid">
        <aside className="journal-aside">
          <section className="journal-focus">
            <h2><NotebookPen size={15} />今日のフォーカス</h2>
            <button className="journal-ticket butter" onClick={() => focus("all", true)}>
              <span><CalendarDays size={15} />{dueTitle}</span><strong>{tasks.filter(due).length}<small>件</small></strong><ArrowUpRight className="ticket-arrow" size={15} />
            </button>
            {dock ? <Link className="journal-ticket" href="/inbox" title={dock.breakdown}><span><Inbox size={15} />承認待ちの提案</span><strong>{dock.pending}<small>件</small></strong><small className="journal-breakdown">{dock.breakdown}</small><ArrowUpRight className="ticket-arrow" size={15} /></Link>
              : <button className="journal-ticket" onClick={() => focus("follow")}><span><CircleAlert size={15} />要フォロー</span><strong>{open.filter(follow).length}<small>件</small></strong><ArrowUpRight className="ticket-arrow" size={15} /></button>}
          </section>
          {dock?.cash && <a href="#finance" className="journal-cash-summary">
            <span><Wallet size={14} />今月の実入金</span><strong>{dock.cash.received}</strong><small>{dock.cash.remaining}</small>
          </a>}
          <nav className="journal-index" aria-label="ホーム内の目次">
            <Link href="/stickies"><Users />作業付箋</Link>
            <Link href="/customer-notes"><NotebookPen />顧客ノート</Link>
            {(!dock || dock.cash) && <Link href="/sales"><Wallet />売上台帳</Link>}
            <Link href="/months"><CalendarRange />月別ビュー</Link>
            <Link href="/goals"><Target />目標の進捗</Link><Link href="/meetings"><NotebookPen />打ち合わせ</Link>
            {dock && <><a href="#review"><ListTodo />案件の確認事項</a><a href="#projects"><FolderClosed />進行中の案件</a></>}
          </nav>
        </aside>
        <section ref={register} className="journal-register" id="tasks" tabIndex={-1} aria-label="チームの進行状況">
          <div className="journal-views team-panels" role="group" aria-label="ホームの表示切替">
            <button aria-pressed={panel === "projects"} onClick={() => setPanel("projects")}><FolderClosed size={14}/>プロジェクト</button>
            <button aria-pressed={panel === "week"} onClick={() => setPanel("week")}><CalendarDays size={14}/>週間予定</button>
            <button aria-pressed={panel === "tasks"} onClick={() => setPanel("tasks")}><ListTodo size={14}/>タスク</button>
          </div>
          {panel === "projects" ? <ProjectRegister tasks={tasks} today={today}/> : panel === "week" ? <WeekRegister tasks={tasks} today={today} milestones={milestones}/> : <>
          {taskList}</>}
        </section>
      </div>
      <StickyBoard tasks={tasks}/>
      {monthShelf}
    </>
  );
}

const sectionIcons = { owners: Users, goals: Target, meeting: NotebookPen, projects: FolderClosed, finance: Wallet, review: ListTodo };
export function JournalSection({ id, title, href, link, children }: {
  id: keyof typeof sectionIcons; title: string; href: string; link: string; children: React.ReactNode;
}) {
  const Icon = sectionIcons[id];
  return <section className="journal-section" id={id}><header className="journal-section-heading"><h2><Icon />{title}</h2><Link href={href}>{link}<ArrowRight size={14} /></Link></header>{children}</section>;
}
