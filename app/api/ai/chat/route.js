import { NextResponse, connection } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { withUserDb, schema } from "@/db";
import { buildSpaceAiContext } from "@/lib/ai/context";

const { aiConversations, aiMessages, aiMemories, profiles } = schema;

/**
 * Lightweight background memory extractor: detects durable new facts
 * about the user's business, pricing, preferences, constraints, or wins.
 */
async function extractAndSaveMemories({ ai, userId, spaceId, userMessage, existingMemories }) {
  if (!userMessage || userMessage.length < 18) return;
  try {
    const existingList = (existingMemories || [])
      .map((m) => `- ${m.fact}`)
      .join("\n");

    const prompt = `Extract at most 2 concise, durable facts the user just revealed about their business, income, pricing, preferences, constraints, or wins that would help a financial/business coach in future chats.
Ignore one-off questions, greetings, or facts already listed below.
Return ONLY valid JSON: {"memories":[{"category":"business|pricing|preference|constraint|win","fact":"short sentence"}]}
If nothing new and durable was shared, return {"memories":[]}.

Already known:
${existingList || "(none)"}

User message:
${userMessage}`;

    const res = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    });

    const parsed = JSON.parse(res?.text || '{"memories":[]}');
    const items = Array.isArray(parsed?.memories) ? parsed.memories.slice(0, 2) : [];
    if (items.length === 0) return;

    const existingLower = new Set(
      (existingMemories || []).map((m) => String(m.fact || "").trim().toLowerCase())
    );

    const validCategories = new Set([
      "business",
      "pricing",
      "preference",
      "constraint",
      "win",
    ]);

    const toInsert = items
      .map((i) => ({
        category: validCategories.has(i?.category) ? i.category : "business",
        fact: String(i?.fact || "").trim().slice(0, 220),
      }))
      .filter((i) => i.fact.length >= 8 && !existingLower.has(i.fact.toLowerCase()));

    if (toInsert.length === 0) return;

    await withUserDb(userId, async (tx) => {
      for (const item of toInsert) {
        await tx.insert(aiMemories).values({
          spaceId,
          userId,
          category: item.category,
          fact: item.fact,
          source: "auto",
        });
      }
    });
  } catch {
    // Non-fatal background learning
  }
}

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

function makeTitle(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "New conversation";
  return clean.length > 56 ? `${clean.slice(0, 56).trim()}…` : clean;
}

/**
 * POST /api/ai/chat
 * Streams a Google Gemini reply grounded in the user's live Twelve numbers,
 * and persists both user and assistant messages to Neon Postgres under RLS.
 */
export async function POST(request) {
  await connection();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not configured on this server." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const spaceId = String(body.spaceId || "").trim();
  const message = String(body.message || "").trim();
  const isRetry = Boolean(body.retry);
  const editMessageId = body.editMessageId
    ? String(body.editMessageId).trim()
    : null;
  let conversationId = body.conversationId
    ? String(body.conversationId).trim()
    : null;

  if (!spaceId || (!isRetry && !message)) {
    return NextResponse.json(
      { error: "Missing spaceId or message." },
      { status: 400 }
    );
  }

  const ctx = await buildSpaceAiContext(user.id, spaceId);
  if (!ctx) {
    return NextResponse.json({ error: "Space not found." }, { status: 404 });
  }

  // Verify user has at least 1 AI credit before calling Gemini (setup & blueprints are always free)
  const creditCheck = await withUserDb(user.id, async (tx) => {
    const [row] = await tx
      .select({ aiCredits: profiles.aiCredits })
      .from(profiles)
      .where(eq(profiles.id, user.id))
      .limit(1);
    return Number(row?.aiCredits ?? 0);
  });

  if (creditCheck <= 0) {
    return NextResponse.json(
      {
        error: "You're out of AI credits. Top up from ₦1,000 to keep chatting!",
        code: "OUT_OF_CREDITS",
        aiCredits: 0,
      },
      { status: 402 }
    );
  }

  let conversationTitle = makeTitle(message);
  let savedUserMessageId = null;

  // Create or verify conversation, handle edit/retry, persist user message, and load recent history
  const historyRows = await withUserDb(user.id, async (tx) => {
    if (!conversationId) {
      const [created] = await tx
        .insert(aiConversations)
        .values({
          spaceId,
          userId: user.id,
          title: conversationTitle,
          updatedAt: new Date(),
        })
        .returning({ id: aiConversations.id, title: aiConversations.title });
      conversationId = created.id;
      conversationTitle = created.title;
    } else {
      const [existing] = await tx
        .select({ id: aiConversations.id, title: aiConversations.title })
        .from(aiConversations)
        .where(
          and(
            eq(aiConversations.id, conversationId),
            eq(aiConversations.spaceId, spaceId),
            eq(aiConversations.userId, user.id)
          )
        )
        .limit(1);

      if (!existing) {
        const [created] = await tx
          .insert(aiConversations)
          .values({
            spaceId,
            userId: user.id,
            title: conversationTitle,
            updatedAt: new Date(),
          })
          .returning({ id: aiConversations.id, title: aiConversations.title });
        conversationId = created.id;
        conversationTitle = created.title;
      } else {
        conversationTitle = existing.title;
        await tx
          .update(aiConversations)
          .set({ updatedAt: new Date() })
          .where(eq(aiConversations.id, conversationId));
      }
    }

    if (isRetry) {
      // Remove the last assistant message if present so we regenerate cleanly
      const [lastMsg] = await tx
        .select({ id: aiMessages.id, role: aiMessages.role })
        .from(aiMessages)
        .where(
          and(
            eq(aiMessages.conversationId, conversationId),
            eq(aiMessages.userId, user.id)
          )
        )
        .orderBy(desc(aiMessages.createdAt))
        .limit(1);

      if (lastMsg && lastMsg.role === "assistant") {
        await tx.delete(aiMessages).where(eq(aiMessages.id, lastMsg.id));
      }
    } else if (editMessageId) {
      // Truncate from the edited user message onward, then insert the updated message
      const [targetMsg] = await tx
        .select({ id: aiMessages.id, createdAt: aiMessages.createdAt })
        .from(aiMessages)
        .where(
          and(
            eq(aiMessages.id, editMessageId),
            eq(aiMessages.conversationId, conversationId),
            eq(aiMessages.userId, user.id)
          )
        )
        .limit(1);

      if (targetMsg) {
        await tx
          .delete(aiMessages)
          .where(
            and(
              eq(aiMessages.conversationId, conversationId),
              eq(aiMessages.userId, user.id),
              gte(aiMessages.createdAt, targetMsg.createdAt)
            )
          );
      }

      const [insertedEdited] = await tx
        .insert(aiMessages)
        .values({
          conversationId,
          spaceId,
          userId: user.id,
          role: "user",
          content: message,
        })
        .returning({ id: aiMessages.id });
      savedUserMessageId = insertedEdited?.id || null;
    } else {
      const [insertedUser] = await tx
        .insert(aiMessages)
        .values({
          conversationId,
          spaceId,
          userId: user.id,
          role: "user",
          content: message,
        })
        .returning({ id: aiMessages.id });
      savedUserMessageId = insertedUser?.id || null;
    }

    const rows = await tx
      .select({
        role: aiMessages.role,
        content: aiMessages.content,
      })
      .from(aiMessages)
      .where(eq(aiMessages.conversationId, conversationId))
      .orderBy(asc(aiMessages.createdAt));

    return rows.slice(-16);
  });

  const lastUserText =
    message ||
    [...historyRows].reverse().find((r) => r.role === "user")?.content ||
    "";

  const ai = new GoogleGenAI({ apiKey });
  const contents = historyRows.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const encoder = new TextEncoder();
  const activeConversationId = conversationId;

  const stream = new ReadableStream({
    async start(controller) {
      let fullReply = "";
      try {
        const responseStream = await ai.models.generateContentStream({
          model: GEMINI_MODEL,
          contents,
          config: {
            systemInstruction: ctx.systemInstruction,
            temperature: 0.7,
          },
        });

        for await (const chunk of responseStream) {
          const text = chunk?.text || "";
          if (text) {
            fullReply += text;
            controller.enqueue(encoder.encode(text));
          }
        }

        if (fullReply.trim()) {
          await withUserDb(user.id, async (tx) => {
            await tx.insert(aiMessages).values({
              conversationId: activeConversationId,
              spaceId,
              userId: user.id,
              role: "assistant",
              content: fullReply.trim(),
            });
            await tx
              .update(aiConversations)
              .set({ updatedAt: new Date() })
              .where(eq(aiConversations.id, activeConversationId));
            // Deduct 1 AI credit only after a successful reply
            await tx
              .update(profiles)
              .set({
                aiCredits: sql`GREATEST(0, ${profiles.aiCredits} - 1)`,
              })
              .where(eq(profiles.id, user.id));
          });

          // Learn any durable new facts on the go (non-blocking for the stream)
          await extractAndSaveMemories({
            ai,
            userId: user.id,
            spaceId,
            userMessage: lastUserText,
            existingMemories: ctx.memories || [],
          });
        }
      } catch (err) {
        const errMsg =
          err?.message || "Sorry, I ran into an issue reaching Gemini.";
        controller.enqueue(
          encoder.encode(`\n\n*(Error: ${errMsg})*`)
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Conversation-Id": activeConversationId,
      "X-Conversation-Title": encodeURIComponent(conversationTitle),
      ...(savedUserMessageId
        ? { "X-User-Message-Id": savedUserMessageId }
        : {}),
    },
  });
}
