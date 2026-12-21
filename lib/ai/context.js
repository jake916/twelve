import { and, asc, eq } from "drizzle-orm";
import { withUserDb, schema } from "@/db";
import { calculateSpaceFinanceSummary } from "@/lib/money/calculator";
import { calculateFundsAllocation } from "@/lib/money/allocator";
import { formatMoney } from "@/lib/constants";

const { spaces, financeProfile, moneyGoals, goals, tasks, aiMemories } = schema;

/**
 * Loads the user's live space data under RLS and computes exact financial metrics
 * so Gemini's advice is grounded 100% in the user's real numbers.
 */
export async function buildSpaceAiContext(userId, spaceId) {
  const data = await withUserDb(userId, async (tx) => {
    const [spaceRows, fpRows, mgRows, gRows, taskRows, memoryRows] =
      await Promise.all([
        tx.select().from(spaces).where(eq(spaces.id, spaceId)).limit(1),
        tx
          .select()
          .from(financeProfile)
          .where(eq(financeProfile.spaceId, spaceId))
          .limit(1),
        tx
          .select()
          .from(moneyGoals)
          .where(eq(moneyGoals.spaceId, spaceId))
          .orderBy(asc(moneyGoals.priority), asc(moneyGoals.deadline)),
        tx
          .select()
          .from(goals)
          .where(eq(goals.spaceId, spaceId))
          .orderBy(asc(goals.priority), asc(goals.targetDate)),
        tx
          .select()
          .from(tasks)
          .where(and(eq(tasks.spaceId, spaceId), eq(tasks.done, false)))
          .orderBy(asc(tasks.dueDate), asc(tasks.priority))
          .limit(25),
        tx
          .select({
            id: aiMemories.id,
            category: aiMemories.category,
            fact: aiMemories.fact,
          })
          .from(aiMemories)
          .where(
            and(
              eq(aiMemories.spaceId, spaceId),
              eq(aiMemories.userId, userId)
            )
          )
          .orderBy(asc(aiMemories.createdAt))
          .limit(35),
      ]);

    return {
      space: spaceRows[0] || null,
      financeProfile: fpRows[0] || {
        monthlyIncome: "0",
        monthlyFixedExpenses: "0",
        budgetPrinciple: "50_30_20",
        cushionPercent: 10,
        investPercent: 10,
        customSavingsAmount: "0",
        customInvestAmount: "0",
        expenseItems: [],
        businessProfile: {},
      },
      moneyGoals: mgRows,
      goals: gRows,
      openTasks: taskRows,
      memories: memoryRows,
    };
  });

  if (!data.space) return null;

  const sp = data.space;
  const fp = data.financeProfile;
  const currency = sp.currency || "NGN";
  const yearGoals = data.goals.filter((g) => g.planYear === sp.planYear);
  const yearMoneyGoals = data.moneyGoals.filter((m) => m.planYear === sp.planYear);

  const baseSummary = calculateSpaceFinanceSummary({
    moneyGoals: yearMoneyGoals,
    monthlyIncome: fp.monthlyIncome,
    monthlyFixedExpenses: fp.monthlyFixedExpenses,
    spaceCurrency: currency,
    planYear: sp.planYear,
  });

  const allocation = calculateFundsAllocation({
    monthlyIncome: fp.monthlyIncome,
    totalMonthlyGoalsNeeded: baseSummary.totalMonthlyNeeded,
    budgetPrinciple: fp.budgetPrinciple || "50_30_20",
    cushionPercent: fp.cushionPercent,
    investPercent: fp.investPercent,
    customSavingsAmount: fp.customSavingsAmount,
    customInvestAmount: fp.customInvestAmount,
    expenseItems: fp.expenseItems,
  });

  const summary = calculateSpaceFinanceSummary({
    moneyGoals: yearMoneyGoals,
    monthlyIncome: fp.monthlyIncome,
    monthlyFixedExpenses: allocation.effectiveMonthlyExpenses,
    availableForSavingsOverride: allocation.availableForMoneyGoals,
    spaceCurrency: currency,
    planYear: sp.planYear,
  });

  const bp = fp.businessProfile && typeof fp.businessProfile === "object"
    ? fp.businessProfile
    : {};
  const hasBusinessProfile = Boolean(
    bp.whatYouSell || bp.pricingModel || bp.earnerType || bp.growthGoal
  );

  const fmt = (n) => formatMoney(n, currency);

  const expenseLines = allocation.allocatedItems.length
    ? allocation.allocatedItems
        .map(
          (i) =>
            `  - ${i.name}: ${fmt(i.allocatedAmount)}/mo (${i.isLocked ? "locked" : "suggested"})`
        )
        .join("\n")
    : "  - None itemized yet";

  const moneyGoalLines = summary.goals.length
    ? summary.goals
        .map(
          (g) =>
            `  - [moneyGoalId: ${g.id}] [P${g.priority}] ${g.name}: Target ${fmt(g.targetSpace)}, Saved ${fmt(g.savedSpace)} (${g.progressPct}%), Deadline ${g.deadline}, Needs ${fmt(g.monthlyNeededSpace)}/mo, Status: ${g.status}`
        )
        .join("\n")
    : "  - No Money Goals created yet";

  const goalLines = yearGoals.length
    ? yearGoals
        .slice(0, 15)
        .map(
          (g) =>
            `  - [goalId: ${g.id}] [P${g.priority}] ${g.title} (${g.category}, status: ${g.status}, target: ${g.targetDate || "no date"})`
        )
        .join("\n")
    : "  - No yearly goals yet";

  const taskLines = data.openTasks.length
    ? data.openTasks
        .slice(0, 12)
        .map(
          (t) =>
            `  - ${t.title} (due: ${t.dueDate || "unscheduled"}, priority: P${t.priority})`
        )
        .join("\n")
    : "  - No open tasks";

  const businessSection = hasBusinessProfile
    ? [
        `- Earner Type: ${bp.earnerType || "Not specified"}`,
        `- Business / Role: ${bp.businessName || "Not specified"}`,
        `- What they sell / do: ${bp.whatYouSell || "Not specified"}`,
        `- Current pricing & volume: ${bp.pricingModel || "Not specified"}`,
        `- Target customers: ${bp.targetCustomers || "Not specified"}`,
        `- How customers find them: ${bp.acquisitionChannels || "Not specified"}`,
        `- Rough business costs / profit margin: ${bp.profitMargin || "Not specified"}`,
        `- Extra hours/week available to grow: ${bp.weeklyGrowthHours || "Not specified"}`,
        `- Main growth goal / bottleneck: ${bp.growthGoal || "Not specified"}`,
      ].join("\n")
    : "- Not filled in yet. (If the user asks how to grow income, ask 2–3 crisp questions about what they sell, how they price, and their current monthly volume.)";

  const memoryLines = data.memories.length
    ? data.memories.map((m) => `  - [${m.category}] ${m.fact}`).join("\n")
    : "  - No saved memories yet.";

  const todayIso = new Date().toISOString().slice(0, 10);

  const systemInstruction = `You are Twelve AI, a sharp, encouraging, numbers-first Money, Business Growth & Goal Execution Coach built directly inside the Twelve app.
Today's date is ${todayIso}.

USER'S LIVE WORKSPACE SNAPSHOT (${sp.name} · ${sp.planYear} · Currency: ${currency}):
- Monthly Take-Home Income: ${fmt(summary.monthlyIncome)}
- Active Money Principle: ${allocation.principle.name} (${allocation.principle.tag})
- Monthly Fixed Expenses (Needs): ${fmt(allocation.effectiveMonthlyExpenses)}
- Available to Save for Money Goals: ${fmt(summary.availableForSavings)}/mo
- Monthly Investments Bucket: ${fmt(allocation.recommendedInvestments)}/mo (${allocation.investPercent}%)
- Monthly Breathing Room: ${fmt(allocation.breathingRoomAmount)}/mo (${allocation.breathingPercent}%)
- Total Monthly Savings Needed for Money Goals: ${fmt(summary.totalMonthlyNeeded)}/mo
- Monthly ${summary.hasShortfall ? `SHORTFALL (Income/Savings Gap): -${fmt(summary.shortfallAmount)}/mo` : `Surplus: +${fmt(summary.surplusAmount)}/mo`}

NAMED MONTHLY EXPENSES:
${expenseLines}

MONEY GOALS (${sp.planYear}):
${moneyGoalLines}

YEARLY GOALS (${sp.planYear}):
${goalLines}

OPEN TASKS:
${taskLines}

USER'S BUSINESS & INCOME PROFILE:
${businessSection}

LEARNED MEMORIES FROM PAST CONVERSATIONS:
${memoryLines}

COACHING RULES:
1. Always ground your advice in the user's EXACT numbers and currency (${currency}) above. Never invent or guess different figures.
2. When the user has a shortfall or an ambitious goal that current income cannot cover, DO NOT only say "cut expenses" or "delay the deadline". Proactively build concrete **income-growth models** tailored to their business/pricing (e.g., pricing upgrades, retainers, package tiers, volume targets, new offers) and show the simple unit math (e.g., "3 clients × ₦220,000 = +₦210,000/mo").
3. Be practical, honest, and easy to scan:
   - Use short paragraphs, clear \`###\` headings, bold key numbers, and clean bullet points.
   - Avoid long walls of text or generic motivational fluff.
4. End actionable strategy answers with a compact \`### Next Actions\` bullet list of 2–4 concrete steps the user can execute this week (each starting with a clear verb).
5. DIRECT ACTION CARDS (VERY IMPORTANT):
   Whenever you recommend creating OR updating a Goal + task checklist (or a standalone Money Goal), OR whenever the user asks you to "add a goal template", "create a blueprint", "add this to Twelve", or "change/update the deadline or target of a goal", include a fenced JSON block tagged \`\`\`twelve-action so Twelve renders a 1-click Apply/Update card.
   - Use valid JSON only inside the fence (no comments, no trailing commas, numeric amounts without currency symbols).
   - **CRITICAL — NEVER DUPLICATE AN EXISTING GOAL:** Before creating a new goal or money goal, check \`YEARLY GOALS\` and \`MONEY GOALS\` above. If the user is asking to modify, adjust, or fix the deadline, target amount, title, or tasks of a goal that ALREADY exists in the workspace, ALWAYS use \`update_goal_blueprint\` (with its exact \`goalId\`) or \`update_money_goal\` (with its exact \`moneyGoalId\`) instead of \`goal_blueprint\` / \`money_goal\`.
   - For creating a NEW Goal Blueprint (Goal + optional linked Money Goal + Task Checklist with realistic YYYY-MM-DD due dates after ${todayIso}):
\`\`\`twelve-action
{"kind":"goal_blueprint","title":"Car Purchase","category":"Finance","priority":1,"targetDate":"${sp.planYear}-12-31","description":"Save and prepare to buy a reliable car.","moneyGoal":{"name":"Car Purchase","targetAmount":8000000,"deadline":"${sp.planYear}-12-31"},"tasks":[{"title":"Set up automated monthly savings transfer","dueDate":"${todayIso}","priority":1},{"title":"Launch 2 higher-tier retainer offers to boost monthly income","dueDate":"${todayIso}","priority":1}]}
\`\`\`
   - For UPDATING an EXISTING Goal (and its linked Money Goal / tasks — include \`goalId\` from YEARLY GOALS above; omit \`tasks\` if tasks don't need changes, or include updated tasks with \`replaceTasks:true\` if rescheduling deadlines):
\`\`\`twelve-action
{"kind":"update_goal_blueprint","goalId":"EXISTING_GOAL_UUID","title":"Car Purchase","targetDate":"2027-08-31","moneyGoal":{"name":"Car Purchase","targetAmount":8000000,"deadline":"2027-08-31"},"replaceTasks":true,"tasks":[{"title":"Set up automated monthly savings transfer","dueDate":"${todayIso}","priority":1}]}
\`\`\`
   - For creating a NEW standalone Money Goal only:
\`\`\`twelve-action
{"kind":"money_goal","name":"Emergency Fund","targetAmount":2000000,"deadline":"${sp.planYear}-12-31","priority":1}
\`\`\`
   - For UPDATING an EXISTING Money Goal only (include \`moneyGoalId\` from MONEY GOALS above):
\`\`\`twelve-action
{"kind":"update_money_goal","moneyGoalId":"EXISTING_MONEY_GOAL_UUID","name":"Emergency Fund","targetAmount":2000000,"deadline":"2027-08-31","priority":1}
\`\`\``;

  return {
    space: sp,
    currency,
    monthlyIncome: summary.monthlyIncome,
    availableForSavings: summary.availableForSavings,
    totalMonthlyNeeded: summary.totalMonthlyNeeded,
    hasShortfall: summary.hasShortfall,
    shortfallAmount: summary.shortfallAmount,
    surplusAmount: summary.surplusAmount,
    businessProfile: bp,
    hasBusinessProfile,
    memories: data.memories,
    systemInstruction,
  };
}
