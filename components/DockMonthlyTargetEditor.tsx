"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { updateMonthlyTarget } from "@/lib/dock-actions";
import type { FeeKind, Target } from "@/lib/dock-cash";
import { money } from "./DockCharts";

const feeLabels = {
  one_off: "単発制作費",
  recurring: "継続支援費",
} satisfies Record<FeeKind, string>;

type TargetEditorProps = { month: string; kind: FeeKind; targets: Target[] };

export function DockMonthlyTargetEditor(props: TargetEditorProps) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <div className="ml-auto flex flex-col items-end gap-1">
      <button type="button" className="wd-primary" aria-haspopup="dialog" ref={trigger} onClick={() => {
        setNotice("");
        setOpen(true);
      }}>
        月別目標を編集
      </button>
      <p className={notice ? "text-sm text-brand" : "sr-only"} role="status">{notice}</p>
      {open && <MonthlyTargetDialog {...props} onSaved={setNotice} onClose={() => {
        setOpen(false);
        trigger.current?.focus();
      }} />}
    </div>
  );
}

function MonthlyTargetDialog({
  month: initialMonth,
  kind: initialKind,
  targets,
  onSaved,
  onClose,
}: TargetEditorProps & { onSaved: (message: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const cancelDelete = useRef<HTMLButtonElement>(null);
  const [selection, setSelection] = useState({ month: initialMonth, kind: initialKind });
  const [draft, setDraft] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { month, kind } = selection;
  const monthTargets = targets.filter((target) => target.month === month + "-01");
  const savedAmount = monthTargets.find((target) => target.kind === kind)?.amount ?? null;

  const [result, submit, pending] = useActionState(
    async (_previous: { message: string; key: string } | null, form: FormData) => {
      const key = form.get("month") + "/" + form.get("kind") + "/" + form.get("intent");
      try {
        const update = await updateMonthlyTarget(form);
        if (update.ok) {
          onSaved(update.message);
          dismiss();
          return null;
        }
        return { message: update.message, key };
      } catch {
        return { message: "目標を更新できませんでした。もう一度お試しください。", key };
      }
    },
    null,
  );

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (confirmDelete) cancelDelete.current?.focus();
  }, [confirmDelete]);

  function dismiss() {
    dialog.current?.close();
    onClose();
  }

  function select(month: string, kind: FeeKind) {
    setSelection({ month, kind });
    setDraft(null);
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-black/40"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) dismiss();
      }}
      onClick={(event) => {
        if (!pending && event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="space-y-4 p-4 sm:p-5">
        <header className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold" id={titleId}>月別目標を編集</h2>
          <button type="button" className="min-h-11 rounded border border-line px-3 text-sm" disabled={pending} onClick={dismiss}>
            閉じる
          </button>
        </header>
        <form action={submit} className="space-y-4" aria-busy={pending}>
          <input type="hidden" name="month" value={month} />
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="previousAmount" value={savedAmount ?? ""} />
          <input type="hidden" name="intent" value={confirmDelete ? "delete" : "save"} />
          <fieldset className="grid gap-3 sm:grid-cols-2" disabled={pending || confirmDelete}>
            <label className="text-sm">対象月
              <input required className="field mt-1" type="month" value={month} onChange={(event) => select(event.target.value, kind)} />
            </label>
            <label className="text-sm">区分
              <select className="field mt-1" value={kind} onChange={(event) => select(month, event.target.value as FeeKind)}>
                {(Object.keys(feeLabels) as FeeKind[]).map((feeKind) => (
                  <option key={feeKind} value={feeKind}>
                    {feeLabels[feeKind]}（{money(monthTargets.find((target) => target.kind === feeKind)?.amount ?? null)}）
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm sm:col-span-2">目標額（円）
              <input required className="field mt-1" type="number" min="0" max="99999999999999" step="1" inputMode="numeric" name="amount" value={draft ?? (savedAmount ?? "")} onChange={(event) => setDraft(event.target.value)} />
            </label>
          </fieldset>

          {result?.key === month + "/" + kind + "/" + (confirmDelete ? "delete" : "save") && (
            <p role="alert" className="text-sm text-red-700">{result.message}</p>
          )}
          {confirmDelete ? (
            <div className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
              <p>{month.replace("-", "年")}月の{feeLabels[kind]}の目標（{money(savedAmount)}）を削除しますか？</p>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" ref={cancelDelete} className="min-h-11 rounded border border-line bg-white px-3" disabled={pending} onClick={() => setConfirmDelete(false)}>戻る</button>
                <button type="submit" className="min-h-11 rounded bg-red-700 px-3 text-white disabled:opacity-50" disabled={pending}>{pending ? "削除中…" : "削除する"}</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {savedAmount !== null ? <button type="button" className="min-h-11 rounded px-1 text-sm text-red-700 underline disabled:opacity-50" disabled={pending} onClick={() => setConfirmDelete(true)}>目標を削除</button> : <span />}
              <button type="submit" className="wd-primary min-h-11 disabled:opacity-50" disabled={pending || !month}>{pending ? "保存中…" : "目標を保存"}</button>
            </div>
          )}
        </form>
      </div>
    </dialog>
  );
}
