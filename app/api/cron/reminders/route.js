import { NextResponse, connection } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { sendEmail, getAppUrl } from "@/lib/email/resend";
import {
  dailyTaskDigestEmail,
  goalDeadlineEmail,
  monthlySavingsReminderEmail,
  monthlyCheckinReminderEmail,
} from "@/lib/email/templates";
import { createNotification } from "@/lib/notifications";
import { calculateSpaceFinanceSummary } from "@/lib/money/calculator";
import { formatMoney } from "@/lib/constants";

const { profiles, spaces, spaceMembers, tasks, goals, moneyGoals, checkins } =
  schema;

function toDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * POST /api/cron/reminders
 * Triggered daily (e.g. 8:00 AM via Vercel Cron or Neon Scheduled Function).
 * Secured with CRON_SECRET header or query param.
 * Sends:
 *  1. Daily Task Digest (Due Today + Overdue)
 *  2. Goal Deadline Nudge (7 days before target_date)
 *  3. Monthly Savings Reminder (25th of the month)
 *  4. Monthly Check-in Reminder (28th of the month, if not completed)
 */
export async function POST(request) {
  await connection();

  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization") || "";
  const url = new URL(request.url);
  const querySecret = url.searchParams.get("secret") || "";

  if (secret && authHeader !== `Bearer ${secret}` && querySecret !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getAdminDb();
  const now = new Date();
  const todayStr = toDateStr(now);
  const in7Days = new Date(now);
  in7Days.setDate(in7Days.getDate() + 7);
  const in7DaysStr = toDateStr(in7Days);
  const dayOfMonth = now.getDate();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const monthLabel = now.toLocaleString("en-US", { month: "long" });
  const appUrl = getAppUrl();

  const stats = {
    taskDigests: 0,
    goalDeadlines: 0,
    savingsReminders: 0,
    checkinReminders: 0,
  };

  const activeProfiles = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userStatus, "active"));

  for (const user of activeProfiles) {
    if (!user.email) continue;
    const prefs = user.emailPreferences || {
      taskReminders: true,
      goalDeadlines: true,
      savingsReminders: true,
      checkinReminders: true,
    };

    // Load user's spaces
    const userSpaces = await db
      .select({
        id: spaces.id,
        name: spaces.name,
        type: spaces.type,
        currency: spaces.currency,
        planYear: spaces.planYear,
      })
      .from(spaceMembers)
      .innerJoin(spaces, eq(spaceMembers.spaceId, spaces.id))
      .where(eq(spaceMembers.userId, user.id));

    if (userSpaces.length === 0) continue;
    const primarySpace =
      userSpaces.find((s) => s.type === "personal") || userSpaces[0];

    // 1. Daily Task Digest (Due Today + Overdue)
    if (prefs.taskReminders !== false) {
      const openTasks = [];
      for (const sp of userSpaces) {
        const spTasks = await db
          .select()
          .from(tasks)
          .where(and(eq(tasks.spaceId, sp.id), eq(tasks.done, false)));
        for (const t of spTasks) {
          if (sp.type === "group" && t.assigneeId && t.assigneeId !== user.id) {
            continue;
          }
          openTasks.push(t);
        }
      }

      const todayTasks = openTasks.filter((t) => t.dueDate === todayStr);
      const overdueTasks = openTasks.filter(
        (t) => t.dueDate && t.dueDate < todayStr
      );

      if (todayTasks.length > 0 || overdueTasks.length > 0) {
        const dedupeKey = `task_digest:${todayStr}`;
        const notif = await createNotification({
          userId: user.id,
          spaceId: primarySpace.id,
          type: "task_reminder",
          title: `${todayTasks.length} task${todayTasks.length === 1 ? "" : "s"} due today${overdueTasks.length ? ` · ${overdueTasks.length} overdue` : ""}`,
          body:
            todayTasks[0]?.title ||
            overdueTasks[0]?.title ||
            "Open your Tasks list to stay on track.",
          href: `/spaces/${primarySpace.id}/tasks`,
          dedupeKey,
        });

        if (notif.created) {
          const tpl = dailyTaskDigestEmail({
            displayName: user.displayName,
            todayTasks,
            overdueTasks,
            tasksUrl: `${appUrl}/spaces/${primarySpace.id}/tasks`,
          });
          await sendEmail({
            to: user.email,
            subject: tpl.subject,
            html: tpl.html,
          });
          stats.taskDigests += 1;
        }
      }
    }

    // 2. Goal Deadline Nudge (7 days before target_date)
    if (prefs.goalDeadlines !== false) {
      for (const sp of userSpaces) {
        const dueSoon = await db
          .select()
          .from(goals)
          .where(
            and(
              eq(goals.spaceId, sp.id),
              eq(goals.targetDate, in7DaysStr),
              ne(goals.status, "done")
            )
          );

        for (const g of dueSoon) {
          const dedupeKey = `goal_deadline:${g.id}:${in7DaysStr}`;
          const notif = await createNotification({
            userId: user.id,
            spaceId: sp.id,
            type: "goal_deadline",
            title: `7 days left: ${g.title}`,
            body: `Target date is ${g.targetDate}. Review remaining steps to finish on time.`,
            href: `/spaces/${sp.id}/goals/${g.id}`,
            dedupeKey,
          });

          if (notif.created) {
            const tpl = goalDeadlineEmail({
              displayName: user.displayName,
              goalTitle: g.title,
              targetDate: g.targetDate,
              goalUrl: `${appUrl}/spaces/${sp.id}/goals/${g.id}`,
            });
            await sendEmail({
              to: user.email,
              subject: tpl.subject,
              html: tpl.html,
            });
            stats.goalDeadlines += 1;
          }
        }
      }
    }

    // 3. Monthly Savings Reminder (25th of the month)
    if (prefs.savingsReminders !== false && dayOfMonth === 25) {
      const mgs = await db
        .select()
        .from(moneyGoals)
        .where(
          and(
            eq(moneyGoals.spaceId, primarySpace.id),
            eq(moneyGoals.planYear, primarySpace.planYear)
          )
        );
      const summary = calculateSpaceFinanceSummary({
        moneyGoals: mgs,
        spaceCurrency: primarySpace.currency || "NGN",
        planYear: primarySpace.planYear,
      });

      if (summary.totalMonthlyNeeded > 0) {
        const neededLabel = formatMoney(
          summary.totalMonthlyNeeded,
          primarySpace.currency || "NGN"
        );
        const dedupeKey = `savings_reminder:${currentYear}-${currentMonth}`;
        const notif = await createNotification({
          userId: user.id,
          spaceId: primarySpace.id,
          type: "savings_reminder",
          title: `Monthly savings target: ${neededLabel}`,
          body: `Log your ${monthLabel} savings deposit in Money Planner to stay on schedule.`,
          href: `/spaces/${primarySpace.id}/money`,
          dedupeKey,
        });

        if (notif.created) {
          const tpl = monthlySavingsReminderEmail({
            displayName: user.displayName,
            spaceName: primarySpace.name,
            monthlyNeededLabel: neededLabel,
            moneyUrl: `${appUrl}/spaces/${primarySpace.id}/money`,
          });
          await sendEmail({
            to: user.email,
            subject: tpl.subject,
            html: tpl.html,
          });
          stats.savingsReminders += 1;
        }
      }
    }

    // 4. Monthly Check-in Reminder (28th of the month, if not yet reviewed)
    if (prefs.checkinReminders !== false && dayOfMonth === 28) {
      const [doneCheckin] = await db
        .select({ id: checkins.id })
        .from(checkins)
        .where(
          and(
            eq(checkins.spaceId, primarySpace.id),
            eq(checkins.userId, user.id),
            eq(checkins.planYear, primarySpace.planYear),
            eq(checkins.month, currentMonth)
          )
        )
        .limit(1);

      if (!doneCheckin) {
        const dedupeKey = `checkin_reminder:${currentYear}-${currentMonth}`;
        const notif = await createNotification({
          userId: user.id,
          spaceId: primarySpace.id,
          type: "checkin_reminder",
          title: `Time for your ${monthLabel} Check-in`,
          body: `Take 5 minutes to review ${monthLabel} wins, savings, and next month's #1 focus.`,
          href: `/spaces/${primarySpace.id}/checkin`,
          dedupeKey,
        });

        if (notif.created) {
          const tpl = monthlyCheckinReminderEmail({
            displayName: user.displayName,
            monthLabel,
            checkinUrl: `${appUrl}/spaces/${primarySpace.id}/checkin`,
          });
          await sendEmail({
            to: user.email,
            subject: tpl.subject,
            html: tpl.html,
          });
          stats.checkinReminders += 1;
        }
      }
    }
  }

  return NextResponse.json({ ok: true, date: todayStr, stats });
}
