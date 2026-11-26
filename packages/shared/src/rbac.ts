export type GlobalRole = "user" | "super_admin";
export type ChannelRole = "owner" | "host" | "editor";
export type ChannelStatus =
  | "pending_payment"
  | "active"
  | "grace_period"
  | "suspended";
export type EpisodeStatus = "processing" | "published" | "hidden";

const CHANNEL_ROLE_WEIGHT: Record<ChannelRole, number> = {
  editor: 1,
  host: 2,
  owner: 3,
};

export function hasChannelPermission(
  actualRole: ChannelRole | null | undefined,
  requiredRole: ChannelRole
): boolean {
  if (!actualRole) return false;
  return CHANNEL_ROLE_WEIGHT[actualRole] >= CHANNEL_ROLE_WEIGHT[requiredRole];
}
