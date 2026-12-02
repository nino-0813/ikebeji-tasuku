"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { noteKinds, type TeamEntry } from "@/lib/team-entry";
import { useTaskUI } from "./TaskUI";

export function CustomerDirectory({rows, clients, onWrite}: {rows:TeamEntry[]; clients:string[]; onWrite?:(name:string)=>void}) {
  const {members}=useTaskUI();
  const [selected, select]=useState("");
  const [kind,setKind]=useState("");
  const customer=clients.includes(selected) ? selected : clients[0];
  const history=rows.filter(r=>r.customer===customer);
  const promise=history.find(r=>r.kind==="next");
  const timeline=history.filter(r=>!kind || r.kind===kind);
  if(!customer) return <p className="team-empty">顧客名と最初の記録を登録すると、ここに顧客ファイルができます。</p>;
  return <div className="crm-desk">
    <aside aria-label="顧客ファイル"><h2>顧客ファイル <small>{clients.length}社・名</small></h2>{clients.map(name=>
      <button key={name} aria-pressed={name===customer} onClick={()=>{select(name);setKind("");}}><BookOpen size={15}/><span>{name}</span><small>{rows.filter(r=>r.customer===name).length}件</small></button>)}</aside>
    <section className="crm-file"><header><div><small>顧客ファイル</small><h2>{customer}</h2></div>{onWrite && <button className="desk-action" onClick={()=>onWrite(customer)}>＋ 対応を記録</button>}</header>
    {promise && <div className="crm-next"><small>直近に記録した約束</small><p>{promise.body}</p><time>{promise.entry_date}</time></div>}
    <div className="journal-views">{[["","全履歴"],...Object.entries(noteKinds)].map(([id,label])=><button key={id} aria-pressed={id===kind} onClick={()=>setKind(id)}>{label}</button>)}</div>
    <div className="team-records">{timeline.map(r=><article key={r.id}><header><span>{noteKinds[r.kind as keyof typeof noteKinds]}</span><time>{r.entry_date}</time></header><p>{r.body}</p>
      <footer>{members.find(m=>m.id===r.author_id)?.name ?? r.author_id} {r.project_id && <Link href={"/projects/"+r.project_id}>{r.project_title}<ArrowUpRight size={12}/></Link>}</footer></article>)}
      {!timeline.length && <p className="team-empty">この条件の記録はありません。</p>}</div></section>
  </div>;
}
