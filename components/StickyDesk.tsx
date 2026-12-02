"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, StickyNote } from "lucide-react";
import { STATUSES, type Task } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { useTaskUI } from "./TaskUI";

export function StickyDesk({ tasks, today }: { tasks: Task[]; today: string }) {
  const { members, projects, me, openNew, openTask, canEdit } = useTaskUI();
  const [status,setStatus] = useState("open");
  const [owner,setOwner] = useState("");
  const [project,setProject] = useState("");
  const [query,setQuery] = useState("");
  const names = new Map(projects.map(p=>[p.id,p.title]));
  const visible = tasks.filter(t=>(!project || t.project_id===project) && (!owner || t.owner_id===owner) &&
    (status==="open" ? t.status!=="done" : t.status===status) &&
    [t.title,t.detail,names.get(t.project_id ?? "")].some(s=>s?.toLowerCase().includes(query.trim().toLowerCase())));
  const absent = [...new Set(visible.map(t=>t.owner_id))].filter(id=>!members.some(m=>m.id===id));
  const lanes = [...members, ...absent.map(id=>({id,name:"以前の担当者",color:"#777"}))];
  return <>
    <header className="desk-heading"><StickyNote/><h1>作業付箋</h1><p>いま取り組んでいる仕事を、担当者ごとのボードに貼ります。</p></header>
    <div className="desk-toolbar"><div className="journal-views" aria-label="付箋の状態">{[{key:"open",label:"未完了"},...STATUSES].map(s=>
      <button key={s.key} aria-pressed={status===s.key} onClick={()=>setStatus(s.key)}>{s.label}</button>)}</div>
      <div className="team-controls"><select aria-label="付箋の担当者" value={owner} onChange={e=>setOwner(e.target.value)}><option value="">全員</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}{m.id===me?.id ? "（自分）" : ""}</option>)}</select>
      <select aria-label="付箋の案件" value={project} onChange={e=>setProject(e.target.value)}><option value="">すべての案件</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select>
      <input type="search" aria-label="付箋を検索" placeholder="作業・メモを検索" value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
    <div className="team-lanes desk-stickies">{lanes.filter(m=>!owner || m.id===owner).map(m=>{
      const i=lanes.indexOf(m);
      const notes=visible.filter(t=>t.owner_id===m.id).sort((a,b)=>a.due_date.localeCompare(b.due_date));
      return <section key={m.id} className={"team-lane tint-"+i%4}><header><i style={{background:m.color}}/><h2>{m.name}</h2><span>{notes.length}枚</span></header>
        {canEdit && members.some(v=>v.id===m.id) && <button className="team-add" onClick={()=>openNew({owner_id:m.id,status:"doing",project_id:project || null})}><Plus size={14}/>付箋を貼る</button>}
        {notes.map(t=>{
          const body=<><small>{names.get(t.project_id ?? "") ?? "案件未設定"}</small><strong>{t.title}</strong>{t.detail && <p>{t.detail}</p>}
            <span><i className={"journal-dot "+t.status}/>{STATUSES.find(s=>s.key===t.status)?.label} · {formatDate(t.due_date)}{t.due_date<today && t.status!=="done" && <em>超過</em>}</span></>;
          if(canEdit) return <button key={t.id} className="team-note" onClick={()=>openTask(t)}>{body}</button>;
          return t.project_id ? <Link key={t.id} className="team-note" href={"/projects/"+t.project_id}>{body}</Link> : <div key={t.id} className="team-note">{body}</div>;
        })}
        {!notes.length && <p className="team-empty">該当する付箋はありません</p>}
      </section>;
    })}</div>
  </>;
}
