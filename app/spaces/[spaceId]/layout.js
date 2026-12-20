import { Suspense } from "react";
import { redirect, notFound } from "next/navigation";
import { and, desc, eq, gt, lte } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { getAdminDb, withUserDb, schema } from "@/db";
import AppShell from "@/components/AppShell";
import { ShellSkeleton } from "@/components/Skeletons";

export const instant = false;

const { announcements, notifications } = schema;

async function SpaceLayoutInner({ paramsPromise, children }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) {
    redirect(`/auth/sign-in?next=/spaces/${spaceId}`);
  }

  const { profile, spaces } = await ensureProfileAndPersonalSpace(user);
  if (!profile.onboarded) {
    redirect("/onboarding");
  }

  const activeSpace = spaces.find((s) => s.id === spaceId);
  if (!activeSpace) {
    notFound();
  }

  // Fetch active in-app announcements matching this user/space
  let activeAnnouncements = [];
  try {
    const db = getAdminDb();
    const now = new Date();
    const rows = await db
      .select({
        id: announcements.id,
        title: announcements.title,
        body: announcements.body,
        audience: announcements.audience,
      })
      .from(announcements)
      .where(
        and(lte(announcements.startsAt, now), gt(announcements.endsAt, now))
      )
      .orderBy(desc(announcements.createdAt))
      .limit(3);

    const hasGroupSpace = spaces.some((s) => s.type === "group");
    activeAnnouncements = rows.filter((a) => {
      if (a.audience === "all") return true;
      if (a.audience === "group_members") return hasGroupSpace;
      return true;
    });
  } catch {
    activeAnnouncements = [];
  }

  // Fetch user's recent in-app notifications via RLS
  let userNotifications = [];
  try {
    userNotifications = await withUserDb(user.id, async (tx) => {
      const rows = await tx
        .select({
          id: notifications.id,
          type: notifications.type,
          title: notifications.title,
          body: notifications.body,
          href: notifications.href,
          read: notifications.read,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .where(eq(notifications.userId, user.id))
        .orderBy(desc(notifications.createdAt))
        .limit(15);

      return rows.map((n) => ({
        ...n,
        createdAt: n.createdAt ? n.createdAt.toISOString() : null,
      }));
    });
  } catch {
    userNotifications = [];
  }

  return (
    <AppShell
      profile={profile}
      spaces={spaces}
      activeSpace={activeSpace}
      announcements={activeAnnouncements}
      initialNotifications={userNotifications}
    >
      {children}
    </AppShell>
  );
}

export default function SpaceLayout({ children, params }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <SpaceLayoutInner paramsPromise={params}>{children}</SpaceLayoutInner>
    </Suspense>
  );
}
