import { notFound } from "next/navigation";
import { getActiveWorkspaceId } from "@/lib/data";
import { dockAccess } from "@/lib/dock-access";
import { dockToday } from "@/lib/dock-project";
import { WITH_DOCK_ID } from "@/lib/meeting-inbox";
import { db } from "@/lib/supabase";
import { shiftMonth, type TeamEntry } from "@/lib/team-entry";
import { TeamLedger } from "./TeamLedger";

export async function TeamLedgerPage({ sale, month, project }: { sale:boolean; month?:string; project?:string }) {
  const workspace = await getActiveWorkspaceId();
  const dock = workspace === WITH_DOCK_ID;
  const access = dock ? await dockAccess() : null;
  if (dock && (!access || (sale && !access.view_finance))) notFound();
  const today = dockToday();
  const selected = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : today.slice(0,7);
  const rows: TeamEntry[] = [];
  let issue = "";
  for (let start = 0; ; start += 500) {
    let query = db.from("tm_team_entries").select("id,project_id,project_title,customer,author_id,kind,body,entry_date,amount")
      .eq("workspace_id",workspace);
    if (sale) query = query.eq("kind","sale").gte("entry_date",selected + "-01").lt("entry_date",shiftMonth(selected,1) + "-01");
    else query = query.neq("kind","sale");
    const { data, error } = await query.order("entry_date",{ascending:false}).order("created_at",{ascending:false}).order("id").range(start,start+499);
    if (error) {
      issue = ["PGRST205","42P01"].includes(error.code) ? "記録の保存先を準備中です。" : "記録を読み込めませんでした。再読み込みしてください。";
      break;
    }
    rows.push(...data);
    if (data.length < 500) break;
  }
  return <TeamLedger key={workspace + selected + project} sale={sale} workspace={workspace} today={today} month={selected}
    initialProject={project} dock={dock} rows={issue ? [] : rows} issue={issue} editable={!issue && (!dock || !!(sale ? access?.edit_finance : access?.edit_operations))}/>;
}
