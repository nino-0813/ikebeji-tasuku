"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Meeting } from "@/lib/types";
import { todayISO } from "@/lib/format";
import { useTaskUI } from "./TaskUI";
import { createMeeting, saveMeetingMemo, deleteMeeting, updateMeeting } from "@/lib/actions";

export function NewMeetingButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayISO());
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
      >
        ＋ 打ち合わせを始める
      </button>
    );
  }

  return (
    <div className="pop-in card flex flex-wrap items-end gap-2 p-3">
      <div>
        <label className="label">日付</label>
        <input
          type="date"
          className="field tnum w-40"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
      <div className="min-w-56 grow">
        <label className="label">タイトル</label>
        <input
          autoFocus
          className="field"
          value={title}
          placeholder="例）11月度 定例（広告 / 顧客管理）"
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await createMeeting(title || "打ち合わせ", date);
            if (res.id) router.push(`/meetings/${res.id}`);
          })
        }
        className="rounded-lg bg-brand px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
      >
        {pending ? "作成中…" : "作る"}
      </button>
      <button
        onClick={() => setOpen(false)}
        className="rounded-lg border border-line-strong px-3 py-2 text-xs text-ink-soft hover:bg-stone-50"
      >
        やめる
      </button>
    </div>
  );
}

export function MeetingNotes({meeting}:{meeting:Meeting}) {
  const {canEdit}=useTaskUI();
  const router=useRouter();
  const [draft,setDraft]=useState<{text:string;version:string} | null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [conflict,setConflict]=useState(false);
  async function save(text:string, version:string) {
    setBusy(true);
    try {
      const result=await saveMeetingMemo(meeting.id,text,version);
      if (result.error) {
        setMessage(result.error);setConflict(!!result.conflict);router.refresh();
      } else {
        setDraft(current=>current?.text===text ? null : current && {...current,version:result.version!});
        setMessage("保存しました");router.refresh();
      }
    } catch { setMessage("保存できませんでした。再試行してください。"); }
    finally { setBusy(false); }
  }
  useEffect(()=>{
    if(!draft || busy || conflict || message.startsWith("保存できません")) return;
    const timer=window.setTimeout(()=>void save(draft.text,draft.version),1000);
    return ()=>window.clearTimeout(timer);
    // save reads only the captured text/version and stable state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[draft,busy,conflict,message]);
  return <section><h2 className="text-sm font-bold">議事メモ</h2>
    {canEdit ? <textarea aria-label="議事メモ" className="field min-h-40" value={draft?.text ?? meeting.notes ?? ""}
      placeholder="話したこと、決定事項、次回までの確認事項" onChange={e=>{
        setMessage("");setDraft({text:e.target.value,version:draft?.version ?? meeting.updated_at});
      }}/> : <p className="whitespace-pre-wrap">{meeting.notes || "議事メモは未記入です。"}</p>}
    {canEdit && <small role="status">{busy ? "保存中…" : message || "自動保存されます"}</small>}
    {conflict && <div className="team-notice"><p>最新の議事メモ</p><p className="whitespace-pre-wrap">{meeting.notes || "（空欄）"}</p>
      <button className="desk-action" onClick={()=>{setConflict(false);setDraft(null);setMessage("");}}>最新版を使う</button>
      <button className="desk-action" disabled={busy} onClick={()=>{setConflict(false);setMessage("");setDraft(d=>d && {...d,version:meeting.updated_at});}}>編集中の内容で保存</button></div>}
    {!conflict && draft && message.startsWith("保存できません") && <button className="desk-action" onClick={()=>setMessage("")}>再試行</button>}
  </section>;
}

export function MeetingHeader({ meeting }: { meeting: Meeting }) {
  const router = useRouter();
  const [title, setTitle] = useState(meeting.title);
  const [heldOn, setHeldOn] = useState(meeting.held_on);
  const [, start] = useTransition();

  const {canEdit}=useTaskUI();
  if(!canEdit) return <header className="desk-heading"><p>{meeting.held_on}</p><h1>{meeting.title}</h1></header>;
  function commit(patch: { title?: string; held_on?: string }) {
    start(async () => {
      await updateMeeting(meeting.id, patch);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <h1 className="sr-only">{meeting.title}</h1>
      <input
        aria-label="開催日"
        type="date"
        className="field tnum w-40"
        value={heldOn}
        onChange={(e) => {
          setHeldOn(e.target.value);
          commit({ held_on: e.target.value });
        }}
      />
      <input
        aria-label="打ち合わせ名"
        className="field min-w-56 grow text-base font-bold"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => commit({ title })}
      />
      <button
        onClick={() => {
          if (!confirm(`「${meeting.title}」を削除します。よろしいですか？`)) return;
          start(async () => {
            await deleteMeeting(meeting.id);
            router.push("/meetings");
          });
        }}
        className="rounded-lg px-3 py-2 text-xs text-red-600 hover:bg-red-50"
      >
        削除
      </button>
    </div>
  );
}
