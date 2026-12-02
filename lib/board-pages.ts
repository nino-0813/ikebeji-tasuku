import { WITH_DOCK_ID } from "./meeting-inbox";

export const DEFAULT_WORKSPACE_ID = "00000000-0000-4000-8000-000000000001";

export function isTeamPage(id: string) {
  return id === WITH_DOCK_ID || id === DEFAULT_WORKSPACE_ID;
}
