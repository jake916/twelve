"use server";

import crypto from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { getAdminDb, withUserDb, schema } from "@/db";
import { sendEmail, getAppUrl } from "@/lib/email/resend";
import { groupInviteEmail } from "@/lib/email/templates";
import { createNotification } from "@/lib/notifications";

const { invites, spaceMembers, spaces, profiles, activityLog } = schema;

function revalidateMembers(spaceId) {
  revalidatePath(`/spaces/${spaceId}/members`);
  revalidatePath(`/spaces/${spaceId}`, "layout");
  revalidatePath("/");
}

export async function createGroupInviteAction(spaceId, payload = {}) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const rawEmail = String(payload.email || "").trim().toLowerCase();
  const email = rawEmail.length > 0 ? rawEmail : null;
  const role = payload.role === "admin" ? "admin" : "member";

  if (email && !email.includes("@")) {
    return { error: "Please enter a valid email address." };
  }

  const token = crypto.randomBytes(18).toString("base64url");
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days

  let groupName = "Group Space";
  let inviterName = user.name || "A group admin";
  try {
    await withUserDb(user.id, async (tx) => {
      const [space] = await tx
        .select({ id: spaces.id, name: spaces.name, type: spaces.type })
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .limit(1);

      if (!space || space.type !== "group") {
        throw new Error("Invites are only available for group spaces.");
      }
      groupName = space.name;

      const [inviterProfile] = await tx
        .select({ displayName: profiles.displayName })
        .from(profiles)
        .where(eq(profiles.id, user.id))
        .limit(1);
      if (inviterProfile?.displayName) {
        inviterName = inviterProfile.displayName;
      }

      const [mem] = await tx
        .select({ role: spaceMembers.role })
        .from(spaceMembers)
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, user.id)
          )
        )
        .limit(1);

      if (!mem || (mem.role !== "owner" && mem.role !== "admin")) {
        throw new Error("Only the group owner or an admin can create invites.");
      }

      await tx.insert(invites).values({
        spaceId,
        email,
        token,
        role,
        status: "pending",
        createdBy: user.id,
        expiresAt,
      });

      await tx.insert(activityLog).values({
        spaceId,
        userId: user.id,
        action: "invite_created",
        entity: "invite",
        meta: { role, isEmailInvite: Boolean(email) },
      });
    });
  } catch (err) {
    return { error: err.message || "Could not create invite." };
  }

  let emailSent = false;
  if (email) {
    const inviteUrl = `${getAppUrl()}/invite/${token}`;
    const tpl = groupInviteEmail({
      inviterName,
      groupName,
      role,
      inviteUrl,
      recipientEmail: email,
    });
    const sendRes = await sendEmail({
      to: email,
      subject: tpl.subject,
      html: tpl.html,
    });
    emailSent = Boolean(sendRes.ok);

    // Also create an in-app notification if the invited person already has a Twelve account
    try {
      const adminDb = getAdminDb();
      const [recipient] = await adminDb
        .select({ id: profiles.id })
        .from(profiles)
        .where(sql`LOWER(${profiles.email}) = ${email}`)
        .limit(1);
      if (recipient?.id) {
        await createNotification({
          userId: recipient.id,
          spaceId,
          type: "group_invite",
          title: `Invitation to join ${groupName}`,
          body: `${inviterName} invited you to join ${groupName} as a ${role}.`,
          href: `/invite/${token}`,
        });
      }
    } catch {
      // Non-fatal
    }
  }

  revalidateMembers(spaceId);
  return { ok: true, token, emailSent };
}

export async function revokeGroupInviteAction(spaceId, inviteId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(invites)
        .set({ status: "revoked" })
        .where(and(eq(invites.id, inviteId), eq(invites.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not revoke invite." };
  }

  revalidateMembers(spaceId);
  return { ok: true };
}

export async function updateMemberRoleAction(spaceId, targetUserId, newRole) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const role = newRole === "admin" ? "admin" : "member";

  try {
    await withUserDb(user.id, async (tx) => {
      const [me] = await tx
        .select({ role: spaceMembers.role })
        .from(spaceMembers)
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, user.id)
          )
        )
        .limit(1);

      if (!me || (me.role !== "owner" && me.role !== "admin")) {
        throw new Error("Only the group owner or an admin can change roles.");
      }

      const [target] = await tx
        .select({ role: spaceMembers.role })
        .from(spaceMembers)
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, targetUserId)
          )
        )
        .limit(1);

      if (!target) throw new Error("Member not found.");
      if (target.role === "owner") {
        throw new Error("The group owner's role cannot be changed.");
      }

      await tx
        .update(spaceMembers)
        .set({ role })
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, targetUserId)
          )
        );
    });
  } catch (err) {
    return { error: err.message || "Could not update member role." };
  }

  revalidateMembers(spaceId);
  return { ok: true };
}

export async function removeMemberAction(spaceId, targetUserId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      const [me] = await tx
        .select({ role: spaceMembers.role })
        .from(spaceMembers)
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, user.id)
          )
        )
        .limit(1);

      if (!me || (me.role !== "owner" && me.role !== "admin")) {
        throw new Error("Only the group owner or an admin can remove members.");
      }

      const [target] = await tx
        .select({ role: spaceMembers.role })
        .from(spaceMembers)
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, targetUserId)
          )
        )
        .limit(1);

      if (!target) throw new Error("Member not found.");
      if (target.role === "owner") {
        throw new Error("The group owner cannot be removed.");
      }

      await tx
        .delete(spaceMembers)
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, targetUserId)
          )
        );
    });
  } catch (err) {
    return { error: err.message || "Could not remove member." };
  }

  revalidateMembers(spaceId);
  return { ok: true };
}

export async function leaveGroupSpaceAction(spaceId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      const [me] = await tx
        .select({ role: spaceMembers.role })
        .from(spaceMembers)
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, user.id)
          )
        )
        .limit(1);

      if (!me) throw new Error("You are not a member of this space.");
      if (me.role === "owner") {
        throw new Error(
          "Group owners cannot leave. Delete the group from Settings instead."
        );
      }

      await tx
        .delete(spaceMembers)
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, user.id)
          )
        );
    });
  } catch (err) {
    return { error: err.message || "Could not leave group." };
  }

  revalidatePath("/");
  redirect("/");
}

export async function acceptGroupInviteAction(token) {
  const user = await getSessionUser();
  if (!user) {
    redirect(`/auth/sign-in?next=${encodeURIComponent(`/invite/${token}`)}`);
  }

  if (!token) return { error: "Missing invite token." };

  // Guarantee the user has a profile before joining the group
  await ensureProfileAndPersonalSpace(user);

  // Enforce email match on single-use email invites before calling DB function
  const adminDb = getAdminDb();
  const [inviteCheck] = await adminDb
    .select({ email: invites.email, status: invites.status })
    .from(invites)
    .where(eq(invites.token, token))
    .limit(1);

  if (
    inviteCheck?.email &&
    inviteCheck.email.trim().toLowerCase() !==
      String(user.email || "").trim().toLowerCase()
  ) {
    return {
      error: `This invite was sent to ${inviteCheck.email}. Please sign in with that email address.`,
    };
  }

  let joinedSpaceId = null;
  try {
    joinedSpaceId = await withUserDb(user.id, async (tx) => {
      const res = await tx.execute(
        sql`SELECT public.accept_space_invite(${token}) AS space_id`
      );
      const row = res?.rows?.[0] || res?.[0];
      const sid = row?.space_id;
      if (!sid) throw new Error("Invite could not be accepted.");

      await tx.insert(activityLog).values({
        spaceId: sid,
        userId: user.id,
        action: "member_joined",
        entity: "member",
        meta: {},
      });

      return sid;
    });
  } catch (err) {
    return { error: err.message || "Invite is invalid or expired." };
  }

  revalidateMembers(joinedSpaceId);
  redirect(`/spaces/${joinedSpaceId}`);
}
