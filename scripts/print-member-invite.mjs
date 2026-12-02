// Run the printed SQL in the destination project's SQL Editor. Only its result contains the invite.
import { readFileSync } from "node:fs";
const [member, site = "https://ikebeji-tasuku.vercel.app"] = process.argv.slice(2);
const members = JSON.parse(readFileSync(new URL("../lib/dock-invitations.json", import.meta.url)));
if (!Object.hasOwn(members, member) || !/^[a-z]+$/.test(member)) throw Error("Unknown team member");
const origin = new URL(site);
if (origin.protocol !== "https:" || origin.origin !== site || !/^[a-z0-9.-]+$/.test(origin.hostname)) {
  throw Error("Use the app's HTTPS origin");
}
const schema = readFileSync(new URL("../supabase/migrations/20261202020000_member_invites.sql", import.meta.url), "utf8");
console.log(`begin;
${schema}
commit;
with token as materialized (
  select 'team1_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as code
), issued as (
  insert into public.tm_member_invites (member_id, digest, expires_at)
  select '${member}', encode(sha256(convert_to(code, 'UTF8')), 'hex'), now() + interval '24 hours'
  from token
  where exists (select from public.tm_workspace_members where member_id = '${member}'
    and workspace_id = '00000000-0000-4000-8000-000000000005')
    and not exists (select from auth.users where id = '${members[member].id}')
  on conflict (member_id) do update set digest = excluded.digest,
    expires_at = excluded.expires_at, available_at = now(), claim_id = null
    where tm_member_invites.claim_id is null or tm_member_invites.available_at <= now()
  returning member_id
)
select case when exists (select from issued) then
  '${origin.origin}/login?workspace=00000000-0000-4000-8000-000000000001#invite=' || code
  else '発行されませんでした。登録済み・登録処理中・担当者の所属を確認してください。'
  end as "初回登録リンク（本人用・24時間有効）" from token;`);
