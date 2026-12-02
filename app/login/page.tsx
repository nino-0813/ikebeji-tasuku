import { isConfigured } from "@/lib/supabase";
import { SetupNotice } from "@/components/SetupNotice";
import { PersonalForm } from "./PersonalForm";
import { InviteLinkForm } from "./InviteLinkForm";
import { WITH_DOCK_ID } from "@/lib/meeting-inbox";
import { BookMarked } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function LoginPage({searchParams}:PageProps<"/login">) {
  if (!isConfigured()) return <SetupNotice />;
  const params = await searchParams;
  const target = params.team === "withdock" ? WITH_DOCK_ID : String(params.workspace || "");
  return <main className="grid min-h-dvh place-items-center px-4">
    <div className="w-full max-w-sm">
      <header className="mb-6">
        <BookMarked aria-hidden="true" size={42} strokeWidth={1.5} className="mb-3 text-[#262725]" />
        <p className="text-2xl font-bold tracking-tight">進行ボード</p>
        <p className="mt-1 text-sm text-ink-soft">イケベジ / with dock</p>
      </header>
      {params.register === "1" ? <InviteLinkForm workspace={target} /> : <PersonalForm workspace={target} />}
    </div>
  </main>;
}
