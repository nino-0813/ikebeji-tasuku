// Read-only release check. Output contains readiness counts, never credentials or business records.
import { createClient } from "@supabase/supabase-js";
import { supabaseEnvironment } from "../lib/supabase-environment.mjs";
// Existing previews also serve design fixtures. Check production and new database previews.
if (process.argv.includes("--vercel-build") && process.env.VERCEL_ENV !== "production"
    && process.env.TEAM_BOARD_SUPABASE_URL === undefined
    && process.env.TEAM_BOARD_SUPABASE_SECRET_KEY === undefined) process.exit(0);
const { url, serviceKey } = supabaseEnvironment();
if (!url || !serviceKey) throw new Error("The app database environment is required for this check.");
const db = createClient(url,serviceKey,{ auth:{persistSession:false,autoRefreshToken:false} });
let ready = true;
for (const table of ["tm_team_entries","tm_tasks","tm_goals","tm_meetings"]) {
  const check = await db.from(table).select("id").limit(0);
  console.log(table, check.error ? `unavailable (${check.error.code || "connection"})` : "ready");
  if (check.error) ready = false;
}
for (const [name,id] of [["ikebeji","00000000-0000-4000-8000-000000000001"],["with dock","00000000-0000-4000-8000-000000000005"]]) {
  const {count,error} = await db.from("tm_workspace_members").select("member_id",{count:"exact",head:true})
    .eq("workspace_id",id).in("member_id",["ninomiya","honma","goda","toru"]);
  console.log(name, error ? "members unavailable" : `${count}/4 team members`);
  if (error || count !== 4) ready = false;
}
if (!ready) process.exitCode = 1;
