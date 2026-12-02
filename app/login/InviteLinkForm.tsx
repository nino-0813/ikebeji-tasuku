"use client";
import { useRef, useState, type FormEvent } from "react";
import { isTeamPage } from "@/lib/board-pages";

export function InviteLinkForm({ workspace }: { workspace: string }) {
  const [error, setError] = useState("");
  const linkInput = useRef<HTMLInputElement>(null);
  const login = workspace ? "/login?workspace=" + encodeURIComponent(workspace) : "/login";

  function openRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = linkInput.current;
    if (!field) return;
    try {
      const invite = new URL(field.value.trim().replace(/^https\\:/i, "https:"));
      const code = new URLSearchParams(invite.hash.slice(1)).get("invite");
      if (invite.protocol !== "https:" || invite.pathname.replace(/\/$/, "") !== "/login" || !code) {
        throw new Error("Invalid invite link");
      }
      if (code.startsWith("team1_") && !/^team1_[a-f0-9]{64}$/.test(code)) throw new Error("Incomplete invite");
      // Only copy the registration details; always open the form on this site.
      const next = new URL(login, window.location.origin);
      const originalWorkspace = invite.searchParams.get("workspace");
      if (originalWorkspace && isTeamPage(originalWorkspace)) next.searchParams.set("workspace", originalWorkspace);
      if (invite.searchParams.get("team") === "withdock") next.searchParams.set("team", "withdock");
      next.hash = new URLSearchParams({ invite: code }).toString();
      window.location.replace(next.href);
    } catch {
      setError("招待リンクの先頭から「#invite=」以降まで、リンク全体をコピーして貼り付けてください。");
      field.focus();
    }
  }

  return <form onSubmit={openRegistration} className="card space-y-4 p-5">
    <h1 className="text-xl font-bold">招待リンクで初回登録</h1>
    <p className="text-sm text-ink-soft">届いたご本人専用の招待リンクをコピーして、ここに貼り付けてください。</p>
    <label className="label">招待リンク
      <input ref={linkInput} className="field" required type="text" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false}
        aria-invalid={Boolean(error)} aria-describedby={error ? "invite-error" : undefined} onChange={() => setError("")} />
    </label>
    {error && <p role="alert" id="invite-error" className="text-sm text-red-700">{error}</p>}
    <button className="w-full rounded-lg bg-[#343531] p-2.5 font-semibold text-white hover:bg-[#50524a]">初回登録に進む</button>
    <a className="block text-sm underline" href={login}>登録済みの方はこちら</a>
  </form>;
}
