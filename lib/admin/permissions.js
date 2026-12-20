/**
 * Twelve Admin Dashboard — Role & Capability Matrix
 * Matches Section 2 of Twelve Admin Dashboard Build Brief.
 */

export const ADMIN_ROLES = ["super_admin", "admin", "support", "viewer"];

export const ROLE_LABELS = {
  super_admin: "Super Admin",
  admin: "Admin",
  support: "Support",
  viewer: "Viewer",
};

export const CAPABILITIES = {
  VIEW_OVERVIEW: ["super_admin", "admin", "support", "viewer"],
  VIEW_USERS_GROUPS: ["super_admin", "admin", "support", "viewer"],
  MANAGE_INVITE_CODES: ["super_admin", "admin"],
  SUSPEND_USER: ["super_admin", "admin", "support"],
  SUPPORT_USER_ACTIONS: ["super_admin", "admin", "support"], // resend invites, password reset, force sign-out
  MANAGE_GROUPS: ["super_admin", "admin"], // suspend or close group
  DELETE_PERMANENTLY: ["super_admin"], // delete user or group permanently, transfer ownership
  MANAGE_SETTINGS: ["super_admin", "admin"], // sign-up settings & feature flags
  SEND_ANNOUNCEMENTS: ["super_admin", "admin"],
  MANAGE_ADMINS: ["super_admin"],
  READ_AUDIT_LOG: ["super_admin", "admin"],
  EXPORT_DATA: ["super_admin", "admin"],
  VIEW_UNMASKED_EMAIL: ["super_admin", "admin", "support"],
};

export function hasCapability(role, capability) {
  const allowed = CAPABILITIES[capability];
  if (!allowed) return false;
  return allowed.includes(role);
}

/**
 * Masks email addresses for Viewer role (Section 5).
 * Example: "ada.okafor@example.com" -> "ad***@example.com"
 */
export function maskEmailForRole(email, role) {
  if (!email) return "—";
  if (hasCapability(role, "VIEW_UNMASKED_EMAIL")) return email;
  const [local, domain] = String(email).split("@");
  if (!domain) return "***";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}
