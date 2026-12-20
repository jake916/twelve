import { eq, asc, and } from "drizzle-orm";
import { withUserDb, schema } from "@/db";

const { profiles, spaces, spaceMembers, financeProfile } = schema;

/**
 * Ensures the authenticated user has a profile and a Personal space.
 * Safe to call on every authenticated load (idempotent).
 */
export async function ensureProfileAndPersonalSpace(user) {
  const currentYear = new Date().getFullYear();

  return withUserDb(user.id, async (tx) => {
    // 1. Upsert profile
    let [profile] = await tx
      .select()
      .from(profiles)
      .where(eq(profiles.id, user.id))
      .limit(1);

    if (!profile) {
      const displayName =
        user.name || (user.email ? user.email.split("@")[0] : "Planner");
      [profile] = await tx
        .insert(profiles)
        .values({
          id: user.id,
          displayName,
          email: user.email || null,
          avatarUrl: user.image || null,
          currency: "NGN",
          onboarded: false,
        })
        .returning();
    }

    // 2. Ensure a Personal space exists
    const existingSpaces = await tx
      .select({
        space: spaces,
        role: spaceMembers.role,
      })
      .from(spaceMembers)
      .innerJoin(spaces, eq(spaceMembers.spaceId, spaces.id))
      .where(eq(spaceMembers.userId, user.id))
      .orderBy(asc(spaces.createdAt));

    let personal = existingSpaces.find((s) => s.space.type === "personal");

    if (!personal) {
      const [createdSpace] = await tx
        .insert(spaces)
        .values({
          name: "Personal",
          type: "personal",
          ownerId: user.id,
          planYear: currentYear,
          currency: profile.currency || "NGN",
        })
        .returning();

      await tx.insert(spaceMembers).values({
        spaceId: createdSpace.id,
        userId: user.id,
        role: "owner",
      });

      await tx.insert(financeProfile).values({
        spaceId: createdSpace.id,
        monthlyIncome: "0",
        monthlyFixedExpenses: "0",
      });

      personal = { space: createdSpace, role: "owner" };
      existingSpaces.unshift(personal);
    }

    // Sort: Personal first, then groups by name
    const sortedSpaces = existingSpaces
      .map((row) => ({ ...row.space, role: row.role }))
      .sort((a, b) => {
        if (a.type === "personal" && b.type !== "personal") return -1;
        if (b.type === "personal" && a.type !== "personal") return 1;
        return a.name.localeCompare(b.name);
      });

    return {
      profile,
      spaces: sortedSpaces,
      personalSpace: personal.space,
    };
  });
}

/**
 * Create a new Group space and add the creator as owner.
 */
export async function createGroupSpace(
  userId,
  { name, planYear, currency = "NGN" }
) {
  const trimmedName = (name || "").trim();
  if (!trimmedName) {
    throw new Error("Group name is required.");
  }

  return withUserDb(userId, async (tx) => {
    const [created] = await tx
      .insert(spaces)
      .values({
        name: trimmedName,
        type: "group",
        ownerId: userId,
        planYear: Number(planYear) || new Date().getFullYear(),
        currency: currency || "NGN",
      })
      .returning();

    await tx.insert(spaceMembers).values({
      spaceId: created.id,
      userId,
      role: "owner",
    });

    await tx.insert(financeProfile).values({
      spaceId: created.id,
      monthlyIncome: "0",
      monthlyFixedExpenses: "0",
    });

    return { ...created, role: "owner" };
  });
}

/**
 * Complete onboarding: update profile + personal space settings,
 * and optionally create an initial group space.
 */
export async function completeOnboarding(
  userId,
  { displayName, currency, planYear, createGroup, groupName }
) {
  const yearNum = Number(planYear) || new Date().getFullYear();
  const safeCurrency = currency || "NGN";

  return withUserDb(userId, async (tx) => {
    await tx
      .update(profiles)
      .set({
        displayName: (displayName || "Planner").trim(),
        currency: safeCurrency,
        onboarded: true,
      })
      .where(eq(profiles.id, userId));

    // Update user's personal space year & currency
    await tx
      .update(spaces)
      .set({
        planYear: yearNum,
        currency: safeCurrency,
      })
      .where(and(eq(spaces.ownerId, userId), eq(spaces.type, "personal")));

    let createdGroup = null;
    if (createGroup && groupName && groupName.trim()) {
      const [group] = await tx
        .insert(spaces)
        .values({
          name: groupName.trim(),
          type: "group",
          ownerId: userId,
          planYear: yearNum,
          currency: safeCurrency,
        })
        .returning();

      await tx.insert(spaceMembers).values({
        spaceId: group.id,
        userId,
        role: "owner",
      });

      await tx.insert(financeProfile).values({
        spaceId: group.id,
        monthlyIncome: "0",
        monthlyFixedExpenses: "0",
      });

      createdGroup = group;
    }

    return { createdGroup };
  });
}
