"use server";

import crypto from "node:crypto";
import QRCode from "qrcode";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import {
  getAdminAuthState,
  requireAdmin,
  runAdminAction,
  setAdminVerifiedCookie,
  clearAdminVerifiedCookie,
  logUnauthorizedAdminAttempt,
} from "@/lib/admin/auth";
import {
  verifyTotpCode,
  generateTotpSecret,
  buildOtpAuthUri,
} from "@/lib/admin/totp";
import { ADMIN_ROLES, ROLE_LABELS } from "@/lib/admin/permissions";
import { sendEmail, getAppUrl } from "@/lib/email/resend";
import { adminInviteEmail, waitlistApprovedEmail } from "@/lib/email/templates";

const {
  adminRoles,
  adminActions,
  adminNotes,
  inviteCodes,
  appSettings,
  profiles,
  spaces,
  waitlist,
  announcements,
} = schema;

function generateReadableCode(prefix = "TWELVE") {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // avoids 0/O/1/I ambiguity
  const bytes = crypto.randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `${prefix}-${suffix}`;
}

/**
 * 1a. Step 1 of Admin Sign-In: verify email exists in DB AND has active admin privileges.
 */
export async function checkAdminEmailAction(_prevState, formData) {
  const email = String(formData.get("email") || "")
    .trim()
    .toLowerCase();

  if (!email || !email.includes("@")) {
    return { step: "email", error: "Please enter a valid email address." };
  }

  const db = getAdminDb();
  const [profile] = await db
    .select()
    .from(profiles)
    .where(sql`LOWER(${profiles.email}) = ${email}`)
    .limit(1);

  if (!profile) {
    await logUnauthorizedAdminAttempt(
      email,
      "/admin/sign-in",
      "Email not found in Twelve database"
    );
    return {
      step: "email",
      error: "This email does not have Twelve Admin privileges.",
    };
  }

  const [roleRow] = await db
    .select()
    .from(adminRoles)
    .where(eq(adminRoles.userId, profile.id))
    .limit(1);

  if (!roleRow || !roleRow.active) {
    await logUnauthorizedAdminAttempt(
      profile.id,
      "/admin/sign-in",
      "User exists but does not have an active admin role"
    );
    return {
      step: "email",
      error: "This email does not have Twelve Admin privileges.",
    };
  }

  // Ensure a TOTP secret exists
  let secret = roleRow.totpSecret;
  if (!secret) {
    secret = generateTotpSecret();
    await db
      .update(adminRoles)
      .set({ totpSecret: secret })
      .where(eq(adminRoles.userId, profile.id));
  }

  const otpAuthUri = roleRow.twoFactorEnabled
    ? null
    : buildOtpAuthUri({ email, secret });
  const qrSvg = otpAuthUri
    ? await QRCode.toString(otpAuthUri, {
        type: "svg",
        margin: 4,
        errorCorrectionLevel: "L",
        color: { dark: "#000000", light: "#FFFFFF" },
      })
    : null;

  return {
    step: "totp",
    email,
    displayName: profile.displayName,
    roleLabel: ROLE_LABELS[roleRow.role] || roleRow.role,
    twoFactorEnabled: roleRow.twoFactorEnabled,
    totpSecret: roleRow.twoFactorEnabled ? null : secret,
    otpAuthUri,
    qrSvg,
  };
}

/**
 * 1b. Step 2 of Admin Sign-In: verify 6-digit Authenticator App TOTP code
 * and start a 30-minute idle admin session.
 */
export async function verifyAdmin2FAAction(_prevState, formData) {
  const email = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  const code = String(formData.get("totpCode") || "").trim();
  const nextUrl = String(formData.get("next") || "/admin");

  if (!email) {
    return { error: "Missing admin email. Please start again." };
  }

  const db = getAdminDb();
  const [profile] = await db
    .select()
    .from(profiles)
    .where(sql`LOWER(${profiles.email}) = ${email}`)
    .limit(1);

  if (!profile) {
    return { error: "Admin account not found." };
  }

  const [roleRow] = await db
    .select()
    .from(adminRoles)
    .where(eq(adminRoles.userId, profile.id))
    .limit(1);

  if (!roleRow || !roleRow.active) {
    return { error: "This account does not have active Twelve Admin access." };
  }

  if (!verifyTotpCode(roleRow.totpSecret, code)) {
    return { error: "Invalid 6-digit authenticator code. Please try again." };
  }

  await db.transaction(async (tx) => {
    await tx
      .update(adminRoles)
      .set({
        twoFactorEnabled: true,
        lastSignInAt: new Date(),
      })
      .where(eq(adminRoles.userId, profile.id));

    await tx.insert(adminActions).values({
      adminId: profile.id,
      action: "admin_sign_in",
      targetType: "admin",
      targetId: profile.id,
      reason: "Signed in via Email + Authenticator App (TOTP)",
    });
  });

  await setAdminVerifiedCookie(profile.id);
  redirect(nextUrl.startsWith("/admin") ? nextUrl : "/admin");
}

export async function adminSignOutAction() {
  const state = await getAdminAuthState();
  if (state.user && state.adminRole) {
    const db = getAdminDb();
    await db.insert(adminActions).values({
      adminId: state.user.id,
      action: "admin_sign_out",
      targetType: "admin",
      targetId: state.user.id,
      reason: "Admin signed out",
    });
  }
  await clearAdminVerifiedCookie();
  redirect("/admin/sign-in");
}

/**
 * 2. Invite Codes: Create, Bulk Create, Revoke, Update, Duplicate
 */
export async function createInviteCodeAction(_prevState, formData) {
  const admin = await requireAdmin("MANAGE_INVITE_CODES", "/admin/invite-codes");

  const label = String(formData.get("label") || "").trim();
  const customCode = String(formData.get("code") || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-");
  const maxUses = Math.max(1, Number(formData.get("maxUses")) || 1);
  const expiresAtRaw = String(formData.get("expiresAt") || "").trim();
  const note = String(formData.get("note") || "").trim() || null;

  if (!label) {
    return { error: "Label is required (e.g. Lagos meetup)." };
  }

  const finalCode = customCode || generateReadableCode();
  const expiresAt = expiresAtRaw ? new Date(expiresAtRaw) : null;

  try {
    await runAdminAction({
      admin,
      capability: "MANAGE_INVITE_CODES",
      action: "create_invite_code",
      targetType: "invite_code",
      reason: `Created invite code ${finalCode} (${label})`,
      fn: async (tx) => {
        const [created] = await tx
          .insert(inviteCodes)
          .values({
            code: finalCode,
            label,
            maxUses,
            usesCount: 0,
            expiresAt,
            status: "active",
            createdBy: admin.user.id,
            note,
          })
          .returning();
        return {
          targetId: created.id,
          after: {
            code: created.code,
            label: created.label,
            maxUses: created.maxUses,
            expiresAt: created.expiresAt,
          },
        };
      },
    });
  } catch (err) {
    return { error: err.message || "Could not create invite code." };
  }

  revalidatePath("/admin/invite-codes");
  revalidatePath("/admin");
  return { success: `Created code ${finalCode}`, code: finalCode };
}

export async function bulkCreateInviteCodesAction(_prevState, formData) {
  const admin = await requireAdmin("MANAGE_INVITE_CODES", "/admin/invite-codes");

  const label = String(formData.get("label") || "").trim();
  const count = Math.min(100, Math.max(2, Number(formData.get("count")) || 5));
  const expiresAtRaw = String(formData.get("expiresAt") || "").trim();
  const note = String(formData.get("note") || "").trim() || null;

  if (!label) {
    return { error: "Shared label is required for bulk creation." };
  }

  const expiresAt = expiresAtRaw ? new Date(expiresAtRaw) : null;
  const generatedCodes = [];

  try {
    await runAdminAction({
      admin,
      capability: "MANAGE_INVITE_CODES",
      action: "bulk_create_invite_codes",
      targetType: "invite_code",
      reason: `Bulk created ${count} single-use codes for "${label}"`,
      fn: async (tx) => {
        const rows = [];
        const used = new Set();
        while (rows.length < count) {
          const code = generateReadableCode();
          if (used.has(code)) continue;
          used.add(code);
          rows.push({
            code,
            label,
            maxUses: 1,
            usesCount: 0,
            expiresAt,
            status: "active",
            createdBy: admin.user.id,
            note,
          });
        }
        const inserted = await tx.insert(inviteCodes).values(rows).returning();
        for (const r of inserted) generatedCodes.push(r.code);
        return {
          targetId: label,
          after: { count: inserted.length, label },
        };
      },
    });
  } catch (err) {
    return { error: err.message || "Bulk code creation failed." };
  }

  revalidatePath("/admin/invite-codes");
  revalidatePath("/admin");
  return {
    success: `Generated ${generatedCodes.length} single-use codes.`,
    bulkCodes: generatedCodes,
  };
}

export async function revokeInviteCodeAction(_prevState, formData) {
  const admin = await requireAdmin("MANAGE_INVITE_CODES", "/admin/invite-codes");

  const codeId = String(formData.get("codeId") || "");
  const reason = String(formData.get("reason") || "").trim();
  if (!codeId || !reason) {
    return { error: "A reason is required to revoke an invite code." };
  }

  try {
    await runAdminAction({
      admin,
      capability: "MANAGE_INVITE_CODES",
      action: "revoke_invite_code",
      targetType: "invite_code",
      targetId: codeId,
      reason,
      fn: async (tx) => {
        const [existing] = await tx
          .select()
          .from(inviteCodes)
          .where(eq(inviteCodes.id, codeId))
          .limit(1);
        if (!existing) throw new Error("Invite code not found.");

        await tx
          .update(inviteCodes)
          .set({ status: "revoked" })
          .where(eq(inviteCodes.id, codeId));

        return {
          before: { code: existing.code, status: existing.status },
          after: { code: existing.code, status: "revoked" },
        };
      },
    });
  } catch (err) {
    return { error: err.message };
  }

  revalidatePath("/admin/invite-codes");
  revalidatePath("/admin");
  return { success: "Invite code revoked." };
}

export async function updateInviteCodeAction(_prevState, formData) {
  const admin = await requireAdmin("MANAGE_INVITE_CODES", "/admin/invite-codes");

  const codeId = String(formData.get("codeId") || "");
  const maxUses = Math.max(1, Number(formData.get("maxUses")) || 1);
  const expiresAtRaw = String(formData.get("expiresAt") || "").trim();
  const reason = String(formData.get("reason") || "Updated invite code limits").trim();

  try {
    await runAdminAction({
      admin,
      capability: "MANAGE_INVITE_CODES",
      action: "update_invite_code",
      targetType: "invite_code",
      targetId: codeId,
      reason,
      fn: async (tx) => {
        const [existing] = await tx
          .select()
          .from(inviteCodes)
          .where(eq(inviteCodes.id, codeId))
          .limit(1);
        if (!existing) throw new Error("Invite code not found.");

        const expiresAt = expiresAtRaw ? new Date(expiresAtRaw) : null;
        const nextStatus =
          existing.status === "exhausted" && maxUses > existing.usesCount
            ? "active"
            : existing.status;

        await tx
          .update(inviteCodes)
          .set({ maxUses, expiresAt, status: nextStatus })
          .where(eq(inviteCodes.id, codeId));

        return {
          before: { maxUses: existing.maxUses, expiresAt: existing.expiresAt },
          after: { maxUses, expiresAt, status: nextStatus },
        };
      },
    });
  } catch (err) {
    return { error: err.message };
  }

  revalidatePath("/admin/invite-codes");
  return { success: "Invite code updated." };
}

export async function duplicateInviteCodeAction(codeId) {
  const admin = await requireAdmin("MANAGE_INVITE_CODES", "/admin/invite-codes");

  await runAdminAction({
    admin,
    capability: "MANAGE_INVITE_CODES",
    action: "duplicate_invite_code",
    targetType: "invite_code",
    reason: "Duplicated invite code settings",
    fn: async (tx) => {
      const [orig] = await tx
        .select()
        .from(inviteCodes)
        .where(eq(inviteCodes.id, codeId))
        .limit(1);
      if (!orig) throw new Error("Original code not found.");

      const newCode = generateReadableCode();
      const [created] = await tx
        .insert(inviteCodes)
        .values({
          code: newCode,
          label: `${orig.label} (copy)`,
          maxUses: orig.maxUses,
          usesCount: 0,
          expiresAt: orig.expiresAt,
          status: "active",
          createdBy: admin.user.id,
          note: orig.note,
        })
        .returning();

      return {
        targetId: created.id,
        after: { code: created.code, duplicatedFrom: orig.code },
      };
    },
  });

  revalidatePath("/admin/invite-codes");
}

/**
 * 3. Sign-Up Settings (Admin+ only, logged)
 */
export async function updateSignupSettingsAction(_prevState, formData) {
  const admin = await requireAdmin("MANAGE_SETTINGS", "/admin/settings");

  const signupMode = String(formData.get("signupMode") || "invite_only");
  const waitlistEnabled = formData.get("waitlistEnabled") === "on";
  const requireEmailVerification =
    formData.get("requireEmailVerification") === "on";
  const blockDisposableEmails = formData.get("blockDisposableEmails") === "on";
  const allowedDomains = String(formData.get("allowedDomains") || "")
    .split(/[\n,]+/)
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  const blockedDomains = String(formData.get("blockedDomains") || "")
    .split(/[\n,]+/)
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  const reason =
    String(formData.get("reason") || "").trim() || "Updated sign-up settings";

  if (!["invite_only", "open", "closed"].includes(signupMode)) {
    return { error: "Invalid sign-up mode." };
  }

  const nextSettings = {
    signup_mode: signupMode,
    waitlist_enabled: waitlistEnabled,
    require_email_verification: requireEmailVerification,
    block_disposable_emails: blockDisposableEmails,
    allowed_email_domains: allowedDomains,
    blocked_email_domains: blockedDomains,
  };

  try {
    await runAdminAction({
      admin,
      capability: "MANAGE_SETTINGS",
      action: "update_signup_settings",
      targetType: "setting",
      targetId: "signup_settings",
      reason,
      fn: async (tx) => {
        const existingRows = await tx.select().from(appSettings);
        const before = Object.fromEntries(
          existingRows.map((r) => [r.key, r.value])
        );

        for (const [key, value] of Object.entries(nextSettings)) {
          await tx
            .insert(appSettings)
            .values({
              key,
              value,
              updatedBy: admin.user.id,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: appSettings.key,
              set: {
                value,
                updatedBy: admin.user.id,
                updatedAt: new Date(),
              },
            });
        }

        return { before, after: nextSettings };
      },
    });
  } catch (err) {
    return { error: err.message };
  }

  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  return { success: "Sign-up settings saved and logged." };
}

/**
 * 4. User Support Actions: Suspend / Reactivate, Soft Delete, Notes
 */
export async function updateUserStatusAction(_prevState, formData) {
  const admin = await requireAdmin("SUSPEND_USER", "/admin/users");

  const targetUserId = String(formData.get("userId") || "");
  const nextStatus = String(formData.get("status") || "");
  const reason = String(formData.get("reason") || "").trim();

  if (!targetUserId || !["active", "suspended"].includes(nextStatus)) {
    return { error: "Invalid user status change." };
  }
  if (!reason) {
    return { error: "A reason is required for this action." };
  }

  try {
    await runAdminAction({
      admin,
      capability: "SUSPEND_USER",
      action: nextStatus === "suspended" ? "suspend_user" : "reactivate_user",
      targetType: "user",
      targetId: targetUserId,
      reason,
      fn: async (tx) => {
        const [existing] = await tx
          .select()
          .from(profiles)
          .where(eq(profiles.id, targetUserId))
          .limit(1);
        if (!existing) throw new Error("User not found.");

        await tx
          .update(profiles)
          .set({
            userStatus: nextStatus,
            statusReason: reason,
            statusChangedAt: new Date(),
          })
          .where(eq(profiles.id, targetUserId));

        // If suspending, also invalidate Neon Auth sessions in neon_auth.session if present
        if (nextStatus === "suspended") {
          try {
            await tx.execute(
              sql`DELETE FROM neon_auth."session" WHERE "userId" = ${targetUserId}`
            );
          } catch {
            // Safe fallback if neon_auth.session schema differs
          }
        }

        return {
          before: { userStatus: existing.userStatus },
          after: { userStatus: nextStatus, reason },
        };
      },
    });
  } catch (err) {
    return { error: err.message };
  }

  revalidatePath(`/admin/users/${targetUserId}`);
  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return {
    success:
      nextStatus === "suspended"
        ? "User suspended and active sessions ended."
        : "User reactivated.",
  };
}

export async function softDeleteUserAction(_prevState, formData) {
  const admin = await requireAdmin("DELETE_PERMANENTLY", "/admin/users");

  const targetUserId = String(formData.get("userId") || "");
  const confirmName = String(formData.get("confirmName") || "").trim();
  const expectedName = String(formData.get("expectedName") || "").trim();
  const reason = String(formData.get("reason") || "").trim();

  if (!reason) return { error: "A reason is required." };
  if (!confirmName || confirmName !== expectedName) {
    return { error: `Please type "${expectedName}" to confirm.` };
  }

  try {
    await runAdminAction({
      admin,
      capability: "DELETE_PERMANENTLY",
      action: "soft_delete_user",
      targetType: "user",
      targetId: targetUserId,
      reason,
      fn: async (tx) => {
        const [existing] = await tx
          .select()
          .from(profiles)
          .where(eq(profiles.id, targetUserId))
          .limit(1);
        if (!existing) throw new Error("User not found.");

        const now = new Date();
        await tx
          .update(profiles)
          .set({
            userStatus: "deleted",
            statusReason: reason,
            statusChangedAt: now,
            deletedAt: now,
          })
          .where(eq(profiles.id, targetUserId));

        try {
          await tx.execute(
            sql`DELETE FROM neon_auth."session" WHERE "userId" = ${targetUserId}`
          );
        } catch {
          // Non-fatal
        }

        return {
          before: { userStatus: existing.userStatus },
          after: { userStatus: "deleted", recoveryWindowDays: 30 },
        };
      },
    });
  } catch (err) {
    return { error: err.message };
  }

  revalidatePath(`/admin/users/${targetUserId}`);
  revalidatePath("/admin/users");
  return { success: "Account marked for deletion (30-day recovery window)." };
}

export async function addAdminNoteAction(_prevState, formData) {
  const admin = await requireAdmin("SUPPORT_USER_ACTIONS", "/admin/users");

  const targetType = String(formData.get("targetType") || "user");
  const targetId = String(formData.get("targetId") || "");
  const note = String(formData.get("note") || "").trim();

  if (!targetId || !note) {
    return { error: "Note text is required." };
  }

  await runAdminAction({
    admin,
    capability: "SUPPORT_USER_ACTIONS",
    action: "add_admin_note",
    targetType,
    targetId,
    reason: "Added internal support note",
    fn: async (tx) => {
      await tx.insert(adminNotes).values({
        targetType,
        targetId,
        authorId: admin.user.id,
        note,
      });
      return { after: { noteLength: note.length } };
    },
  });

  revalidatePath(`/admin/users/${targetId}`);
  return { success: "Internal note saved." };
}

/**
 * 5. Admin Account Management (Super Admin only)
 */
export async function upsertAdminRoleAction(_prevState, formData) {
  const admin = await requireAdmin("MANAGE_ADMINS", "/admin/admins");

  const email = String(formData.get("email") || "").trim().toLowerCase();
  const displayNameInput = String(formData.get("displayName") || "").trim();
  const role = String(formData.get("role") || "support");
  const reason =
    String(formData.get("reason") || "").trim() || "Invited admin teammate";

  if (!email || !email.includes("@") || !ADMIN_ROLES.includes(role)) {
    return { error: "Valid email address and admin role are required." };
  }

  let isNewAdmin = false;
  let resolvedName = displayNameInput || email.split("@")[0];

  try {
    await runAdminAction({
      admin,
      capability: "MANAGE_ADMINS",
      action: "assign_admin_role",
      targetType: "admin",
      reason,
      fn: async (tx) => {
        let [profile] = await tx
          .select()
          .from(profiles)
          .where(sql`LOWER(${profiles.email}) = ${email}`)
          .limit(1);

        if (!profile) {
          const newUserId = `admin_${crypto.randomUUID()}`;
          [profile] = await tx
            .insert(profiles)
            .values({
              id: newUserId,
              displayName: resolvedName,
              email,
              onboarded: true,
              signupMethod: "open",
            })
            .returning();
        } else {
          resolvedName = profile.displayName;
        }

        const [existing] = await tx
          .select()
          .from(adminRoles)
          .where(eq(adminRoles.userId, profile.id))
          .limit(1);

        if (existing) {
          await tx
            .update(adminRoles)
            .set({ role, active: true })
            .where(eq(adminRoles.userId, profile.id));
        } else {
          isNewAdmin = true;
          await tx.insert(adminRoles).values({
            userId: profile.id,
            role,
            active: true,
            totpSecret: generateTotpSecret(),
            twoFactorEnabled: false,
            createdBy: admin.user.id,
          });
        }

        return {
          targetId: profile.id,
          before: existing
            ? { role: existing.role, active: existing.active }
            : null,
          after: { role, active: true, email },
        };
      },
    });
  } catch (err) {
    return { error: err.message };
  }

  const inviteLink = `${getAppUrl()}/admin/sign-in?email=${encodeURIComponent(email)}&invited=1`;

  // Send branded Twelve Admin invite email via Resend
  const tpl = adminInviteEmail({
    inviterName: admin.profile?.displayName || "Super Admin",
    roleLabel: ROLE_LABELS[role] || role,
    signInUrl: inviteLink,
  });
  const sendRes = await sendEmail({
    to: email,
    subject: tpl.subject,
    html: tpl.html,
  });
  const emailSent = Boolean(sendRes.ok);

  revalidatePath("/admin/admins");
  return {
    success: isNewAdmin
      ? emailSent
        ? `Invited ${email} as ${ROLE_LABELS[role]} and sent email.`
        : `Added ${email} as ${ROLE_LABELS[role]}. Share the invite link below.`
      : `Updated ${email} to ${ROLE_LABELS[role]}.`,
    inviteLink,
    invitedEmail: email,
    invitedRole: ROLE_LABELS[role] || role,
    emailSent,
  };
}

export async function toggleAdminActiveAction(_prevState, formData) {
  const admin = await requireAdmin("MANAGE_ADMINS", "/admin/admins");

  const targetUserId = String(formData.get("userId") || "");
  const nextActive = formData.get("active") === "true";
  const reason = String(formData.get("reason") || "").trim();

  if (!targetUserId || !reason) {
    return { error: "A reason is required." };
  }

  try {
    await runAdminAction({
      admin,
      capability: "MANAGE_ADMINS",
      action: nextActive ? "reactivate_admin" : "deactivate_admin",
      targetType: "admin",
      targetId: targetUserId,
      reason,
      fn: async (tx) => {
        const [existing] = await tx
          .select()
          .from(adminRoles)
          .where(eq(adminRoles.userId, targetUserId))
          .limit(1);
        if (!existing) throw new Error("Admin record not found.");

        await tx
          .update(adminRoles)
          .set({ active: nextActive })
          .where(eq(adminRoles.userId, targetUserId));

        return {
          before: { active: existing.active, role: existing.role },
          after: { active: nextActive, role: existing.role },
        };
      },
    });
  } catch (err) {
    return { error: err.message };
  }

  revalidatePath("/admin/admins");
  return { success: nextActive ? "Admin reactivated." : "Admin deactivated." };
}

/**
 * 6. Groups Management: Suspend / Restore / Close Group Spaces (metadata only)
 */
export async function updateGroupStatusAction(spaceId, nextStatus, reasonInput) {
  const admin = await requireAdmin("MANAGE_GROUPS", "/admin/groups");

  const status = String(nextStatus || "").trim();
  const reason = String(reasonInput || "").trim();

  if (!spaceId || !["active", "suspended", "closed"].includes(status)) {
    return { error: "Invalid group status." };
  }
  if (!reason) {
    return { error: "A reason is required for this action." };
  }

  try {
    await runAdminAction({
      admin,
      capability: "MANAGE_GROUPS",
      action:
        status === "suspended"
          ? "suspend_group"
          : status === "closed"
            ? "close_group"
            : "reactivate_group",
      targetType: "group",
      targetId: spaceId,
      reason,
      fn: async (tx) => {
        const [existing] = await tx
          .select({
            id: spaces.id,
            type: spaces.type,
            spaceStatus: spaces.spaceStatus,
          })
          .from(spaces)
          .where(eq(spaces.id, spaceId))
          .limit(1);

        if (!existing || existing.type !== "group") {
          throw new Error("Group space not found.");
        }

        await tx
          .update(spaces)
          .set({
            spaceStatus: status,
            statusReason: reason,
            statusChangedAt: new Date(),
          })
          .where(eq(spaces.id, spaceId));

        return {
          before: { spaceStatus: existing.spaceStatus },
          after: { spaceStatus: status, reason },
        };
      },
    });
  } catch (err) {
    return { error: err.message || "Could not update group status." };
  }

  revalidatePath("/admin/groups");
  revalidatePath("/admin");
  return { ok: true };
}

/**
 * 7. Waitlist Management: Approve (auto-generate single-use TWELVE-XXXX code) or Remove
 */
export async function approveWaitlistEntryAction(waitlistId) {
  const admin = await requireAdmin("MANAGE_INVITE_CODES", "/admin/waitlist");

  if (!waitlistId) return { error: "Missing waitlist entry." };

  let generatedCode = "";
  let recipientEmail = "";
  try {
    await runAdminAction({
      admin,
      capability: "MANAGE_INVITE_CODES",
      action: "approve_waitlist",
      targetType: "waitlist",
      targetId: waitlistId,
      reason: "Approved waitlist sign-up and issued single-use invite code",
      fn: async (tx) => {
        const [entry] = await tx
          .select()
          .from(waitlist)
          .where(eq(waitlist.id, waitlistId))
          .limit(1);

        if (!entry) throw new Error("Waitlist entry not found.");
        if (entry.status !== "waiting") {
          throw new Error("This waitlist entry has already been processed.");
        }
        recipientEmail = entry.email;

        generatedCode = generateReadableCode("TWELVE");
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        const [codeRow] = await tx
          .insert(inviteCodes)
          .values({
            code: generatedCode,
            label: `Waitlist: ${entry.email}`,
            maxUses: 1,
            usesCount: 0,
            expiresAt,
            status: "active",
            createdBy: admin.user.id,
            note: `Auto-generated for waitlist approval (${entry.email})`,
          })
          .returning({ id: inviteCodes.id });

        await tx
          .update(waitlist)
          .set({
            status: "approved",
            approvedBy: admin.user.id,
            codeId: codeRow.id,
          })
          .where(eq(waitlist.id, waitlistId));

        return {
          before: { status: entry.status },
          after: { status: "approved", code: generatedCode },
        };
      },
    });
  } catch (err) {
    return { error: err.message || "Could not approve waitlist entry." };
  }

  if (recipientEmail && generatedCode) {
    const tpl = waitlistApprovedEmail({
      inviteCode: generatedCode,
      signUpUrl: `${getAppUrl()}/auth/sign-in?mode=sign-up`,
    });
    await sendEmail({
      to: recipientEmail,
      subject: tpl.subject,
      html: tpl.html,
    });
  }

  revalidatePath("/admin/waitlist");
  revalidatePath("/admin/invite-codes");
  revalidatePath("/admin");
  return { ok: true, code: generatedCode };
}

export async function removeWaitlistEntryAction(waitlistId) {
  const admin = await requireAdmin("MANAGE_INVITE_CODES", "/admin/waitlist");

  if (!waitlistId) return { error: "Missing waitlist entry." };

  try {
    await runAdminAction({
      admin,
      capability: "MANAGE_INVITE_CODES",
      action: "remove_waitlist",
      targetType: "waitlist",
      targetId: waitlistId,
      reason: "Removed waitlist entry",
      fn: async (tx) => {
        const [entry] = await tx
          .select()
          .from(waitlist)
          .where(eq(waitlist.id, waitlistId))
          .limit(1);

        if (!entry) throw new Error("Waitlist entry not found.");

        await tx
          .update(waitlist)
          .set({ status: "removed" })
          .where(eq(waitlist.id, waitlistId));

        return {
          before: { status: entry.status },
          after: { status: "removed" },
        };
      },
    });
  } catch (err) {
    return { error: err.message || "Could not remove waitlist entry." };
  }

  revalidatePath("/admin/waitlist");
  revalidatePath("/admin");
  return { ok: true };
}

/**
 * 8. In-App Announcements: Publish & End Banners
 */
export async function createAnnouncementAction(payload) {
  const admin = await requireAdmin("SEND_ANNOUNCEMENTS", "/admin/announcements");

  const title = String(payload?.title || "").trim();
  const body = String(payload?.body || "").trim();
  const audience = ["all", "new_users", "inactive_30d", "group_members"].includes(
    payload?.audience
  )
    ? payload.audience
    : "all";
  const durationDays = Math.min(90, Math.max(1, Number(payload?.durationDays) || 7));

  if (!title || !body) {
    return { error: "Title and message are required." };
  }

  const startsAt = new Date();
  const endsAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);

  try {
    await runAdminAction({
      admin,
      capability: "SEND_ANNOUNCEMENTS",
      action: "publish_announcement",
      targetType: "announcement",
      targetId: title.slice(0, 64),
      reason: `Published announcement for ${durationDays} days (${audience})`,
      fn: async (tx) => {
        const [created] = await tx
          .insert(announcements)
          .values({
            title,
            body,
            audience,
            startsAt,
            endsAt,
            createdBy: admin.user.id,
          })
          .returning({ id: announcements.id });

        return {
          before: null,
          after: { id: created.id, title, audience, durationDays },
        };
      },
    });
  } catch (err) {
    return { error: err.message || "Could not publish announcement." };
  }

  revalidatePath("/admin/announcements");
  revalidatePath("/spaces", "layout");
  return { ok: true };
}

export async function endAnnouncementAction(announcementId) {
  const admin = await requireAdmin("SEND_ANNOUNCEMENTS", "/admin/announcements");

  if (!announcementId) return { error: "Missing announcement." };

  try {
    await runAdminAction({
      admin,
      capability: "SEND_ANNOUNCEMENTS",
      action: "end_announcement",
      targetType: "announcement",
      targetId: announcementId,
      reason: "Ended active announcement early",
      fn: async (tx) => {
        const [existing] = await tx
          .select()
          .from(announcements)
          .where(eq(announcements.id, announcementId))
          .limit(1);
        if (!existing) throw new Error("Announcement not found.");

        const now = new Date();
        await tx
          .update(announcements)
          .set({ endsAt: now })
          .where(eq(announcements.id, announcementId));

        return {
          before: { endsAt: existing.endsAt },
          after: { endsAt: now },
        };
      },
    });
  } catch (err) {
    return { error: err.message || "Could not end announcement." };
  }

  revalidatePath("/admin/announcements");
  revalidatePath("/spaces", "layout");
  return { ok: true };
}
