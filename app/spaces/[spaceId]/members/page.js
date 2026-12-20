import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { withUserDb, schema } from "@/db";
import MembersClient from "@/components/members/MembersClient";
import { DashboardSkeleton } from "@/components/Skeletons";

export const instant = false;

const { spaceMembers, profiles, invites } = schema;

async function MembersInner({ paramsPromise }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=/spaces/${spaceId}/members`);

  const { spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");
  if (space.type !== "group") redirect(`/spaces/${spaceId}`);

  const data = await withUserDb(user.id, async (tx) => {
    const [memberRows, inviteRows] = await Promise.all([
      tx
        .select({
          userId: spaceMembers.userId,
          role: spaceMembers.role,
          joinedAt: spaceMembers.joinedAt,
          displayName: profiles.displayName,
          email: profiles.email,
        })
        .from(spaceMembers)
        .innerJoin(profiles, eq(spaceMembers.userId, profiles.id))
        .where(eq(spaceMembers.spaceId, spaceId))
        .orderBy(asc(spaceMembers.joinedAt)),
      tx
        .select({
          id: invites.id,
          email: invites.email,
          token: invites.token,
          role: invites.role,
          status: invites.status,
          expiresAt: invites.expiresAt,
        })
        .from(invites)
        .where(
          and(
            eq(invites.spaceId, spaceId),
            eq(invites.status, "pending"),
            gt(invites.expiresAt, new Date())
          )
        )
        .orderBy(desc(invites.createdAt)),
    ]);

    const myMember = memberRows.find((m) => m.userId === user.id);

    return {
      userRole: myMember?.role || "member",
      members: memberRows.map((m) => ({
        ...m,
        joinedAt: m.joinedAt ? m.joinedAt.toISOString() : null,
      })),
      pendingInvites: inviteRows.map((i) => ({
        ...i,
        expiresAt: i.expiresAt ? i.expiresAt.toISOString() : null,
      })),
    };
  });

  return (
    <MembersClient
      space={space}
      currentUserId={user.id}
      userRole={data.userRole}
      members={data.members}
      pendingInvites={data.pendingInvites}
    />
  );
}

export default function MembersPage({ params }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <MembersInner paramsPromise={params} />
    </Suspense>
  );
}
