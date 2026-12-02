"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, FolderClosed, Plus, StickyNote } from "lucide-react";
import type { Task } from "@/lib/types";
import { STATUSES } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { useTaskUI } from "./TaskUI";

export type Milestone = { id: string; title: string; date: string; href: string; label: string };
const shortDate = (date: string) => date.slice(5).replace("-", "/");
const byDeadline = (a: Task, b: Task) => a.due_date.localeCompare(b.due_date) || a.title.localeCompare(b.title, "ja");

export function ProjectRegister({ tasks, today }: { tasks: Task[]; today: string }) {
  const { projects } = useTaskUI();
  const [all, setAll] = useState(false);
  const rows = projects.map(project => {
    const work = tasks.filter(t => t.project_id === project.id);
    const open = work.filter(t => t.status !== "done").sort(byDeadline);
    return { project, total: work.length, done: work.length - open.length, next: open[0],
      late: open.filter(t => t.due_date < today).length, waiting: open.filter(t => t.status === "waiting").length };
  }).sort((a,b) => b.late - a.late || (a.next?.due_date ?? "~").localeCompare(b.next?.due_date ?? "~"));
  return <>
    <div className="team-section-title"><h2><FolderClosed size={19}/>プロジェクトの進捗</h2><Link href="/projects">案件一覧 <ArrowUpRight size={13}/></Link></div>
    <div className="team-project-list">{(all ? rows : rows.slice(0,5)).map(({project,total,done,next,late,waiting}) => {
      const percent = total ? Math.round(100 * done / total) : 0;
      return <Link key={project.id} className="team-project-row" href={'/projects/' + project.id}>
        <div><strong>{project.title}</strong><small>{next ? '次の期限 ' + shortDate(next.due_date) + '　' + next.title : total ? "すべての作業が完了" : "最初の作業を登録"}</small>
        {(late > 0 || waiting > 0) && <span className="team-signals">{late > 0 && <em>期限超過 {late}</em>}{waiting > 0 && <em>確認待ち {waiting}</em>}</span>}</div>
        <div className="team-meter"><b>{total ? percent + '%' : '—'}</b><progress value={done} max={total || 1}/><small>完了 {done} / {total}件</small></div><ArrowUpRight size={14}/>
      </Link>;
    })}</div>
    {!rows.length && <p className="team-empty">案件一覧から最初のプロジェクトを登録できます。</p>}
    {rows.length > 5 && <button className="team-more" onClick={() => setAll(!all)}>{all ? "5件に戻す" : '全' + rows.length + '件を表示'}</button>}
  </>;
}

export function StickyBoard({ tasks }: { tasks: Task[] }) {
  const { members, projects, canEdit, openTask, openNew } = useTaskUI();
  const [expanded, setExpanded] = useState<string[]>([]);
  return <section className="team-wall" id="owners"><header className="journal-section-heading"><h2><StickyNote/>みんなの作業付箋</h2><span>{members.length}人</span></header>
    <div className="team-lanes">{members.map((member,i) => {
      const notes = tasks.filter(t => t.owner_id === member.id && t.status !== "done").sort((a,b) =>
        Number(b.status === "doing") - Number(a.status === "doing") || byDeadline(a,b));
      const showAll = expanded.includes(member.id);
      return <article className={'team-lane tint-' + i % 4} key={member.id}>
        <header><i style={{background:member.color}}/><h3>{member.name}</h3><span>{notes.length}件</span></header>
        {(showAll ? notes : notes.slice(0,2)).map(t => {
          const project = projects.find(p => p.id === t.project_id);
          const content = <><small>{project?.title ?? "案件未設定"}</small><strong>{t.title}</strong><span><i className={'journal-dot ' + t.status}/>{STATUSES.find(s => s.key === t.status)?.label} · {shortDate(t.due_date)}</span></>;
          return canEdit ? <button className="team-note" key={t.id} onClick={() => openTask(t)}>{content}</button> :
            project ? <Link className="team-note" key={t.id} href={'/projects/' + project.id}>{content}</Link> : <div className="team-note" key={t.id}>{content}</div>;
        })}
        {!notes.length && <p className="team-empty">作業中の付箋はありません</p>}
        {notes.length > 2 && <button className="team-more" onClick={() => setExpanded(showAll ? expanded.filter(id => id !== member.id) : [...expanded, member.id])}>{showAll ? "折りたたむ" : 'ほか' + (notes.length-2) + '件'}</button>}
        {canEdit && <button className="team-add" aria-label={member.name + 'に付箋を貼る'} onClick={() => openNew({owner_id:member.id,status:"doing"})}><Plus size={13}/>付箋を貼る</button>}
      </article>;
    })}</div>
  </section>;
}

export function WeekRegister({ tasks, today, milestones }: { tasks: Task[]; today: string; milestones: Milestone[] }) {
  const { members, projects, canEdit, openTask } = useTaskUI();
  const [week, setWeek] = useState(0);
  const base = new Date(today + "T00:00:00Z");
  base.setUTCDate(base.getUTCDate() - (base.getUTCDay() + 6) % 7 + week * 7);
  const days = Array.from({length:7}, (_,i) => new Date(base.getTime() + i * 86400000).toISOString().slice(0,10));
  return <>
    <div className="team-section-title"><h2><CalendarDays size={18}/>全体スケジュール</h2><div className="journal-range">
      <button aria-label="前週" onClick={() => setWeek(week-1)}><ChevronLeft/></button><button onClick={() => setWeek(0)}>今週</button><button aria-label="翌週" onClick={() => setWeek(week+1)}><ChevronRight/></button>
    </div></div><p className="journal-hint">{days[0].replaceAll("-","/")} – {shortDate(days[6])}</p>
    {days.map(day => <div className={'team-day' + (day === today ? " is-today" : "")} key={day}><strong>{formatDate(day)}{day === today && <small>今日</small>}</strong><div>
      {milestones.filter(m => m.date === day).map(m => <Link key={m.id} href={m.href}><b>{m.label}</b>{m.title}</Link>)}
      {tasks.filter(t => t.due_date === day || t.start_date === day).sort(byDeadline).map(t => {
        const content = <><b>{t.due_date === day ? "期限" : "開始"}</b><span>{t.title}<small>{[projects.find(p=>p.id===t.project_id)?.title,members.find(m=>m.id===t.owner_id)?.name].filter(Boolean).join(" · ")}</small></span>{t.status === "done" && <em>完了</em>}</>;
        return canEdit ? <button key={t.id} onClick={() => openTask(t)}>{content}</button> : <span key={t.id}>{content}</span>;
      })}
      {!milestones.some(m=>m.date===day) && !tasks.some(t=>t.due_date===day || t.start_date===day) && <small>予定なし</small>}
    </div></div>)}
  </>;
}
