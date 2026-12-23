import { NextResponse, connection } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { withUserDb, schema } from "@/db";
import { buildSpaceAiContext } from "@/lib/ai/context";

const { aiConversations, aiMessages, aiMemories, profiles } = schema;

/**
 * GET /api/ai/conversations?spaceId=...(&conversationId=...)
 * Lists saved AI conversations + live financial snapshot for the drawer,
 * or fetches messages for a specific conversation.
 */
export async function GET(request) {
  await connection();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const spaceId = searchParams.get("spaceId");
  const conversationId = searchParams.get("conversationId");

  if (!spaceId) {
    return NextResponse.json({ error: "Missing spaceId" }, { status: 400 });
  }

  if (conversationId) {
    const messages = await withUserDb(user.id, async (tx) => {
      const rows = await tx
        .select({
          id: aiMessages.id,
          role: aiMessages.role,
          content: aiMessages.content,
          createdAt: aiMessages.createdAt,
        })
        .from(aiMessages)
        .where(
          and(
            eq(aiMessages.conversationId, conversationId),
            eq(aiMessages.spaceId, spaceId),
            eq(aiMessages.userId, user.id)
          )
        )
        .orderBy(asc(aiMessages.createdAt));

      return rows.map((m) => ({
        ...m,
        createdAt: m.createdAt ? m.createdAt.toISOString() : null,
      }));
    });

    return NextResponse.json({ messages });
  }

  const [conversations, memories, ctx, creditRow] = await Promise.all([
    withUserDb(user.id, async (tx) => {
      const rows = await tx
        .select({
          id: aiConversations.id,
          title: aiConversations.title,
          updatedAt: aiConversations.updatedAt,
        })
        .from(aiConversations)
        .where(
          and(
            eq(aiConversations.spaceId, spaceId),
            eq(aiConversations.userId, user.id)
          )
        )
        .orderBy(desc(aiConversations.updatedAt))
        .limit(40);

      return rows.map((c) => ({
        ...c,
        updatedAt: c.updatedAt ? c.updatedAt.toISOString() : null,
      }));
    }),
    withUserDb(user.id, async (tx) => {
      const rows = await tx
        .select({
          id: aiMemories.id,
          category: aiMemories.category,
          fact: aiMemories.fact,
          source: aiMemories.source,
          createdAt: aiMemories.createdAt,
        })
        .from(aiMemories)
        .where(
          and(
            eq(aiMemories.spaceId, spaceId),
            eq(aiMemories.userId, user.id)
          )
        )
        .orderBy(desc(aiMemories.createdAt))
        .limit(50);

      return rows.map((m) => ({
        ...m,
        createdAt: m.createdAt ? m.createdAt.toISOString() : null,
      }));
    }),
    buildSpaceAiContext(user.id, spaceId),
    withUserDb(user.id, async (tx) => {
      const [row] = await tx
        .select({ aiCredits: profiles.aiCredits })
        .from(profiles)
        .where(eq(profiles.id, user.id))
        .limit(1);
      return row || { aiCredits: 0 };
    }),
  ]);

  return NextResponse.json({
    aiCredits: Number(creditRow?.aiCredits ?? 0),
    conversations,
    memories,
    snapshot: ctx
      ? {
          currency: ctx.currency,
          monthlyIncome: ctx.monthlyIncome,
          availableForSavings: ctx.availableForSavings,
          totalMonthlyNeeded: ctx.totalMonthlyNeeded,
          hasShortfall: ctx.hasShortfall,
          shortfallAmount: ctx.shortfallAmount,
          surplusAmount: ctx.surplusAmount,
          businessProfile: ctx.businessProfile,
          hasBusinessProfile: ctx.hasBusinessProfile,
        }
      : null,
  });
}
