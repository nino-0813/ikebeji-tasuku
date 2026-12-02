import { isTeamPage } from "./board-pages";
import { createHash, randomUUID } from "node:crypto";
import identities from "./dock-invitations.json";
import { db } from "./supabase";
import { WITH_DOCK_ID } from "./meeting-inbox";
import { authTemporarilyUnavailable } from "./dock-session";

export const TEAM_COOKIE = "dock_personal";
const entries = Object.entries(identities);

export async function claimInvitation(code: string) {
  const digest = createHash("sha256").update(code).digest("hex");
  if (!code.startsWith("team1_")) {
    const legacy = entries.find(([, identity]) => identity.digest === digest);
    if (!legacy) return null;
    const { data, error } = await db.from("tm_member_invites").select("member_id")
      .eq("member_id", legacy[0]).maybeSingle();
    // Older installations have only the original invitation list.
    if (data || (error && error.code !== "PGRST205" && error.code !== "42P01")) return null;
    return { member: legacy[0], userId: legacy[1].id, claimId: null };
  }
  if (!/^team1_[a-f0-9]{64}$/.test(code)) return null;
  const claimId = randomUUID();
  const now = Date.now();
  // A short lease lets a user retry if the request stops before Auth responds.
  const { data } = await db.from("tm_member_invites").update({
    available_at: new Date(now + 120_000).toISOString(), claim_id: claimId,
  }).eq("digest", digest).lte("available_at", new Date(now).toISOString())
    .gt("expires_at", new Date(now).toISOString()).select("member_id").maybeSingle();
  const account = entries.find(([id]) => id === data?.member_id);
  return account ? { member: account[0], userId: account[1].id, claimId } : null;
}

export async function finishInvitation(member: string, claimId: string | null, registered: boolean) {
  if (!claimId) return;
  // The fixed Auth UUID also prevents a second registration if this acknowledgement is lost.
  await db.from("tm_member_invites").update({
    available_at: registered ? "infinity" : new Date().toISOString(), claim_id: null,
  }).eq("member_id", member).eq("claim_id", claimId);
}

export async function teamIdentity(token: string | undefined) {
  return (await teamIdentityStatus(token)).member;
}

export async function teamIdentityStatus(token: string | undefined) {
  if (!token) return { member: null, unavailable: false };
  const [auth, membership] = await Promise.all([
    db.auth.getUser(token),
    db.from("tm_workspace_members").select("member_id").eq("workspace_id", WITH_DOCK_ID),
  ]);
  const user = auth.data.user;
  if (authTemporarilyUnavailable(auth.error) || (!auth.error && membership.error)) {
    return { member: null, unavailable: true };
  }
  if (auth.error || !user || membership.error) return { member: null, unavailable: false };
  const match = entries.find(([, identity]) => identity.id === user.id)?.[0];
  const member = match && membership.data.some(row => row.member_id === match) ? match : null;
  return { member, unavailable: false };
}

export async function canOpenWorkspace(member: string, id: string) {
  if (isTeamPage(id)) return true;
  const { data, error } = await db.from("tm_workspace_members").select("member_id")
    .eq("workspace_id", id).eq("member_id", member).maybeSingle();
  return !error && Boolean(data);
}
