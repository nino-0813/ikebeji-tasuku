"use client";

import { useActionState } from "react";
import { linkDockMeeting } from "@/lib/dock-actions";

export function DockMeetingLinkForm({ customer, options }: {
  customer: string;
  options: { id: string; label: string }[];
}) {
  const [result, action, pending] = useActionState(async (_previous: { error?: string; message?: string } | null, form: FormData) => {
    try {
      await linkDockMeeting(form);
      return { message: "打ち合わせを紐づけました。" };
    } catch {
      return { error: "紐づけを保存できませんでした。顧客と打ち合わせを確認して、もう一度お試しください。" };
    }
  }, null);

  return (
    <details className="wd-inline-editor">
      <summary>打ち合わせを紐づける</summary>
      <form action={action}>
        <input type="hidden" name="customer" value={customer} />
        {options.length ? (
          <div className="wd-form-line">
            <label className="grow">対象の打ち合わせ
              <select name="meeting" className="field" required defaultValue="" disabled={pending}>
                <option value="" disabled>打ち合わせを選択</option>
                {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
            <button className="wd-primary" disabled={pending}>{pending ? "保存中…" : "紐づける"}</button>
          </div>
        ) : <p>選べる打ち合わせはありません。</p>}
        {result?.error && <p role="alert" className="text-red-700">{result.error}</p>}
        {result?.message && <p role="status" className="text-brand">{result.message}</p>}
      </form>
    </details>
  );
}
