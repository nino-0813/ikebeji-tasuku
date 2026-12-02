"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Plus, Wallet } from "lucide-react";
import { CustomerDirectory } from "./CustomerDirectory";
import { useTaskUI } from "./TaskUI";
import { saveTeamEntry } from "@/lib/team-entry-actions";
import { noteKinds, salesByProject, shiftMonth, type EntryKind, type TeamEntry } from "@/lib/team-entry";

const yen = (value: number) => new Intl.NumberFormat("ja-JP", {style:"currency", currency:"JPY"}).format(value);
type Props = { sale:boolean; workspace:string; today:string; month:string; initialProject?:string; dock:boolean; rows:TeamEntry[]; issue?:string; editable:boolean };

export function TeamLedger({ sale, workspace, today, month, initialProject, dock, rows, issue, editable }:Props) {
  const { projects, members } = useTaskUI();
  const router = useRouter();
  const [filter,setFilter] = useState(initialProject ?? "");
  const [search,setSearch] = useState("");
  const [writing,setWriting] = useState(false);
  const [customer,setCustomer] = useState("");
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [busy,start] = useTransition();
  const id = useRef("");
  const shown = rows.filter(r => (!filter || r.project_id === filter) && [r.customer,r.body,r.project_title].some(v => v.toLowerCase().includes(search.trim().toLowerCase())));
  const totals = salesByProject(shown);
  const route = sale ? "/sales" : "/customer-notes";
  function monthUrl(m:string) { return route + "?month=" + m + (filter ? "&project=" + encodeURIComponent(filter) : ""); }
  const dateDefault = today.startsWith(month) || !sale ? today : month + "-01";
  function newEntry(forCustomer?: string) {
    id.current = crypto.randomUUID();
    setCustomer(forCustomer ?? projects.find(p=>p.id===filter)?.client_name ?? "");
    setMessage(""); setError(""); setWriting(true);
  }
  async function submit(form:FormData) {
    const date = String(form.get("date"));
    const projectId = String(form.get("project") ?? "");
    const input = { id:id.current, project_id:projectId || null, customer:customer.trim(), body:String(form.get("body") ?? "").trim(),
      entry_date:date, kind:(sale ? "sale" : form.get("kind")) as EntryKind, amount:sale ? Number(form.get("amount")) : null };
    setError("");
    try {
      const result = await saveTeamEntry(workspace,input);
      if (result.error) { setError(result.error); return; }
      setWriting(false); setSearch(""); setFilter(projectId === filter ? filter : "");
      setMessage("記録を保存しました。");
      if (sale && !date.startsWith(month)) router.push("/sales?month=" + date.slice(0,7));
      else router.refresh();
    } catch { setError("保存できませんでした。接続を確認してもう一度お試しください。"); }
  }
  const customers = [...new Set([...projects.map(p=>p.client_name), ...rows.map(r=>r.customer)].filter((v):v is string=>!!v))].sort();
  const options = projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>);
  const historic = [...new Map(rows.filter(r=>r.project_id && !projects.some(p=>p.id===r.project_id)).map(r=>[r.project_id!,r.project_title])).entries()];
  return <section className="team-ledger">
    <Link href="/" className="team-back"><ArrowLeft size={14}/>ホーム</Link>
    <header className="team-ledger-head"><div>{sale ? <Wallet/> : <BookOpen/>}<h1>{sale ? "売上台帳" : "顧客ノート"}</h1><p>{sale ? "計上日ごとの売上を案件別に集計します。" : "お客さまの要望、決まったこと、次の約束をチームに残します。"}</p></div>
    {editable && !writing && <button className="journal-primary" onClick={()=>newEntry()}><Plus size={15}/>{sale ? "売上を記録" : "ノートを書く"}</button>}</header>
    {dock && <Link className="team-related" href={sale ? "/cash" : "/customers"}>{sale ? "入金予定・実入金を見る" : "顧客情報・対応履歴を見る"} <ArrowUpRight size={14}/></Link>}
    {issue && <p role="alert" className="team-notice">{issue}</p>}
    <p role="status">{message}</p>
    {writing && <form className="team-form" onSubmit={e=>{ e.preventDefault(); const form=new FormData(e.currentTarget); start(()=>submit(form)); }}>
      <label>案件<select aria-label="案件" name="project" defaultValue={filter} required={sale} onChange={e=>{const client=projects.find(p=>p.id===e.target.value)?.client_name; if(client) setCustomer(client);}}><option value="">{sale ? "案件を選択" : "案件未設定"}</option>{options}</select></label>
      <label>顧客名<input name="customer" aria-label="顧客名" required maxLength={160} list="team-clients" value={customer} onChange={e=>setCustomer(e.target.value)}/></label><datalist id="team-clients">{customers.map(c=><option key={c}>{c}</option>)}</datalist>
      <label>{sale ? "計上日" : "記録日"}<input name="date" type="date" required defaultValue={dateDefault}/></label>
      {sale ? <label>売上金額（円）<input aria-label="売上金額（円）" name="amount" type="number" required step={1} min={-999999999999} max={999999999999}/><small>訂正・返品は差額をマイナスで記録できます。</small></label> :
        <label>種類<select name="kind">{Object.entries(noteKinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
      <label className="team-wide">{sale ? "売上の内訳" : "共有する内容"}<textarea name="body" required maxLength={3000} rows={3}/></label>
      <footer className="team-wide">{error && <span role="alert">{error}</span>}<button type="button" disabled={busy} onClick={()=>setWriting(false)}>キャンセル</button><button className="journal-primary" disabled={busy}>{busy ? "保存中…" : "保存する"}</button></footer>
    </form>}
    <div className="team-controls">
      {sale && <div className="team-month-control"><Link aria-label="前月" href={monthUrl(shiftMonth(month,-1))}><ChevronLeft size={16}/></Link>
        <input type="month" aria-label="表示月" value={month} onChange={e=>{if(e.target.value) router.push(monthUrl(e.target.value));}}/>
        <Link aria-label="翌月" href={monthUrl(shiftMonth(month,1))}><ChevronRight size={16}/></Link></div>}
      <select aria-label="案件で絞り込み" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">すべての案件</option>{options}{historic.map(([id,title])=><option key={id} value={id}>{title}</option>)}</select>
      <input type="search" aria-label="顧客名・内容で検索" placeholder="顧客名・内容で検索" value={search} onChange={e=>setSearch(e.target.value)}/>
    </div>
    {!issue && sale && <div className="team-sales-summary"><div><small>{month.replace("-","年")}月の売上{(filter || search) && "（絞り込み中）"}</small><strong>{yen(totals.reduce((sum,r)=>sum+r.total,0))}</strong><small>計上 {shown.length}件</small></div><dl>{totals.map((r,i)=><div key={i}><dt>{r.title}</dt><dd>{yen(r.total)}</dd></div>)}</dl></div>}
    {!issue && (sale ? <div className="sales-book"><h2>取引明細</h2>
      <div className="desk-table-scroll"><table><caption className="sr-only">選択した月の取引</caption><thead><tr><th>計上日</th><th>顧客・案件</th><th>内訳</th><th>担当</th><th>売上金額</th></tr></thead><tbody>{shown.map(r=>
        <tr key={r.id}><td>{r.entry_date}</td><td><strong>{r.customer}</strong>{r.project_id && <Link href={"/projects/"+r.project_id}>{r.project_title} ↗</Link>}</td><td>{r.body}</td><td>{members.find(m=>m.id===r.author_id)?.name ?? r.author_id}</td><td className={(r.amount ?? 0)<0 ? "negative" : ""}>{yen(r.amount ?? 0)}</td></tr>)}</tbody></table></div>
      {!shown.length && <p className="team-empty">この条件の売上はまだありません。</p>}</div> :
      <CustomerDirectory key={filter + "|" + search + "|" + message} rows={shown} clients={[...new Set([
        ...shown.map(r=>r.customer), ...projects.filter(p=>(!filter || p.id===filter) && p.client_name?.toLowerCase().includes(search.trim().toLowerCase())).map(p=>p.client_name!)
      ])]} onWrite={editable ? newEntry : undefined}/>)}
  </section>;
}
