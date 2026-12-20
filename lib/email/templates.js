function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapEmailLayout({ preheader, eyebrow, title, bodyHtml, ctaLabel, ctaUrl, footerNote }) {
  const safeEyebrow = eyebrow ? escapeHtml(eyebrow) : "Twelve";
  const safeTitle = escapeHtml(title);
  const safePreheader = escapeHtml(preheader || title);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F7FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1A1A1A;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${safePreheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F6F7FA;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #E5E7EB;">
          <tr>
            <td style="height:6px;background:linear-gradient(90deg,#007BFF 0%,#FFE6D0 30%,#FF5A00 55%,#2038E2 82%,#1A1A1A 100%);"></td>
          </tr>
          <tr>
            <td style="padding:32px 32px 24px 32px;">
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin-bottom:24px;">
                <tr>
                  <td style="width:36px;height:36px;border-radius:10px;background-color:#1A1A1A;color:#FFE6D0;font-weight:800;font-size:12px;letter-spacing:0.06em;text-align:center;vertical-align:middle;">XII</td>
                  <td style="padding-left:10px;font-size:18px;font-weight:700;color:#1A1A1A;letter-spacing:-0.02em;">twelve</td>
                </tr>
              </table>

              <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#FF5A00;margin-bottom:8px;">
                ${safeEyebrow}
              </div>

              <h1 style="margin:0 0 14px 0;font-size:22px;line-height:1.3;font-weight:700;color:#1A1A1A;">
                ${safeTitle}
              </h1>

              <div style="font-size:14px;line-height:1.65;color:#475569;">
                ${bodyHtml}
              </div>

              ${
                ctaLabel && ctaUrl
                  ? `<div style="margin-top:26px;">
                      <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background-color:#2038E2;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:12px 24px;border-radius:9999px;">
                        ${escapeHtml(ctaLabel)} &rarr;
                      </a>
                    </div>`
                  : ""
              }
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px 26px 32px;border-top:1px solid #F1F5F9;font-size:11px;line-height:1.6;color:#94A3B8;">
              ${footerNote ? `${escapeHtml(footerNote)}<br/>` : ""}
              Sent by Twelve (khrien.com) &middot; Your yearly goals, tasks &amp; savings workspace.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function groupInviteEmail({
  inviterName,
  groupName,
  role,
  inviteUrl,
  recipientEmail,
}) {
  const safeInviter = escapeHtml(inviterName || "Someone");
  const safeGroup = escapeHtml(groupName || "a group space");
  const safeRole = escapeHtml(role || "member");
  const safeEmail = escapeHtml(recipientEmail || "");

  return {
    subject: `${inviterName || "Someone"} invited you to join ${groupName} on Twelve`,
    html: wrapEmailLayout({
      preheader: `You've been invited to plan and save together in ${groupName}.`,
      eyebrow: "Group Invitation",
      title: `Join ${groupName} on Twelve`,
      bodyHtml: `
        <p style="margin:0 0 12px 0;"><strong>${safeInviter}</strong> invited you to join <strong>${safeGroup}</strong> as a <strong>${safeRole}</strong>.</p>
        <p style="margin:0;">Together you can track shared goals, daily tasks, monthly plans, and savings targets in one clean workspace.</p>
        ${
          safeEmail
            ? `<div style="margin-top:16px;padding:12px 14px;border-radius:14px;background-color:#FFE6D0;color:#1A1A1A;font-size:12px;">
                This invite is reserved for <strong>${safeEmail}</strong>. Sign in or create your Twelve account with this email to accept.
              </div>`
            : ""
        }
      `,
      ctaLabel: `Accept & Join ${groupName}`,
      ctaUrl: inviteUrl,
      footerNote: "This single-use invite link expires in 14 days.",
    }),
  };
}

export function taskAssignedEmail({
  assignerName,
  groupName,
  taskTitle,
  dueDate,
  taskUrl,
}) {
  return {
    subject: `New task assigned: ${taskTitle}`,
    html: wrapEmailLayout({
      preheader: `${assignerName} assigned you a task in ${groupName}.`,
      eyebrow: "Task Assigned",
      title: taskTitle,
      bodyHtml: `
        <p style="margin:0 0 12px 0;"><strong>${escapeHtml(assignerName)}</strong> assigned you a task in <strong>${escapeHtml(groupName)}</strong>.</p>
        ${
          dueDate
            ? `<p style="margin:0;padding:10px 14px;border-radius:12px;background-color:#EBF4FF;color:#2038E2;font-weight:600;font-size:13px;">Due: ${escapeHtml(dueDate)}</p>`
            : ""
        }
      `,
      ctaLabel: "View Task",
      ctaUrl: taskUrl,
    }),
  };
}

export function waitlistApprovedEmail({ inviteCode, signUpUrl }) {
  return {
    subject: `You're in! Your Twelve invite code is ${inviteCode}`,
    html: wrapEmailLayout({
      preheader: `Use code ${inviteCode} to create your Twelve account.`,
      eyebrow: "Waitlist Approved",
      title: "Welcome — your Twelve invite is ready",
      bodyHtml: `
        <p style="margin:0 0 14px 0;">Your spot on the Twelve waitlist has been approved! Use your personal single-use invite code below to create your account:</p>
        <div style="text-align:center;padding:16px;border-radius:16px;background-color:#EBF4FF;border:1px dashed #2038E2;font-family:monospace;font-size:22px;font-weight:700;letter-spacing:0.1em;color:#2038E2;">
          ${escapeHtml(inviteCode)}
        </div>
      `,
      ctaLabel: "Create Your Account",
      ctaUrl: signUpUrl,
      footerNote: "This single-use invite code expires in 30 days.",
    }),
  };
}

export function adminInviteEmail({ inviterName, roleLabel, signInUrl }) {
  return {
    subject: `You've been invited to Twelve Admin (${roleLabel})`,
    html: wrapEmailLayout({
      preheader: `Set up your authenticator app and sign in to Twelve Admin.`,
      eyebrow: "Twelve Admin Team",
      title: `You're invited as ${roleLabel}`,
      bodyHtml: `
        <p style="margin:0 0 12px 0;"><strong>${escapeHtml(inviterName || "A Super Admin")}</strong> added you to the <strong>Twelve Admin</strong> team as <strong>${escapeHtml(roleLabel)}</strong>.</p>
        <p style="margin:0;">Click below to enter your email and pair your authenticator app (Google Authenticator, Authy, or 1Password) on your first sign-in.</p>
      `,
      ctaLabel: "Set Up Authenticator & Sign In",
      ctaUrl: signInUrl,
    }),
  };
}

export function welcomeEmail({ displayName, dashboardUrl }) {
  return {
    subject: "Welcome to Twelve — let's map out your year",
    html: wrapEmailLayout({
      preheader: "Your Goals, Tasks, Calendar, and Money Planner are ready.",
      eyebrow: "Welcome to Twelve",
      title: `Glad you're here, ${displayName || "friend"}!`,
      bodyHtml: `
        <p style="margin:0 0 12px 0;">Your Twelve workspace is ready. Here are 3 quick things to do in your first 5 minutes:</p>
        <ul style="margin:0;padding-left:18px;color:#334155;">
          <li style="margin-bottom:6px;"><strong>Add 2–3 key Goals</strong> for the year and break them into Q1–Q4 milestones.</li>
          <li style="margin-bottom:6px;"><strong>Set your Money Principle</strong> in Funds Allocator to map out savings &amp; investments.</li>
          <li><strong>Add today's Tasks</strong> so your big goals turn into daily momentum.</li>
        </ul>
      `,
      ctaLabel: "Open Your Workspace",
      ctaUrl: dashboardUrl,
    }),
  };
}

export function dailyTaskDigestEmail({
  displayName,
  todayTasks,
  overdueTasks,
  tasksUrl,
}) {
  const renderList = (items, color) =>
    items
      .map(
        (t) =>
          `<li style="margin-bottom:6px;"><span style="color:${color};font-weight:700;">&bull;</span> ${escapeHtml(t.title)}${t.dueDate ? ` <span style="color:#94A3B8;font-size:12px;">(${escapeHtml(t.dueDate)})</span>` : ""}</li>`
      )
      .join("");

  return {
    subject: `Your Twelve tasks for today (${todayTasks.length} today${overdueTasks.length ? `, ${overdueTasks.length} overdue` : ""})`,
    html: wrapEmailLayout({
      preheader: `You have ${todayTasks.length} tasks due today.`,
      eyebrow: "Daily Task Reminder",
      title: `Good morning, ${displayName || "there"}`,
      bodyHtml: `
        ${
          todayTasks.length > 0
            ? `<p style="margin:0 0 8px 0;font-weight:700;color:#2038E2;">Due Today (${todayTasks.length})</p>
               <ul style="margin:0 0 16px 0;padding-left:16px;list-style:none;">${renderList(todayTasks, "#2038E2")}</ul>`
            : ""
        }
        ${
          overdueTasks.length > 0
            ? `<p style="margin:0 0 8px 0;font-weight:700;color:#FF5A00;">Overdue (${overdueTasks.length})</p>
               <ul style="margin:0;padding-left:16px;list-style:none;">${renderList(overdueTasks, "#FF5A00")}</ul>`
            : ""
        }
      `,
      ctaLabel: "Open Tasks",
      ctaUrl: tasksUrl,
      footerNote: "You can adjust reminder emails anytime in Settings.",
    }),
  };
}

export function goalDeadlineEmail({ displayName, goalTitle, targetDate, goalUrl }) {
  return {
    subject: `7 days left for your goal: ${goalTitle}`,
    html: wrapEmailLayout({
      preheader: `Your goal "${goalTitle}" is due on ${targetDate}.`,
      eyebrow: "Goal Deadline Approaching",
      title: `${goalTitle} is due in 7 days`,
      bodyHtml: `
        <p style="margin:0 0 12px 0;">Hi ${escapeHtml(displayName || "there")},</p>
        <p style="margin:0;">Your goal <strong>${escapeHtml(goalTitle)}</strong> has a target date of <strong>${escapeHtml(targetDate)}</strong>. Open your goal to check off remaining steps or adjust your deadline.</p>
      `,
      ctaLabel: "Open Goal",
      ctaUrl: goalUrl,
      footerNote: "You can adjust reminder emails anytime in Settings.",
    }),
  };
}

export function monthlySavingsReminderEmail({
  displayName,
  spaceName,
  monthlyNeededLabel,
  moneyUrl,
}) {
  return {
    subject: `Monthly savings check-in for ${spaceName}`,
    html: wrapEmailLayout({
      preheader: `Your Money Goals need ${monthlyNeededLabel} this month.`,
      eyebrow: "Monthly Savings Reminder",
      title: `Time to fund your Money Goals`,
      bodyHtml: `
        <p style="margin:0 0 12px 0;">Hi ${escapeHtml(displayName || "there")},</p>
        <p style="margin:0;">Your active Money Goals in <strong>${escapeHtml(spaceName)}</strong> need <strong>${escapeHtml(monthlyNeededLabel)}</strong> this month to stay on schedule. Log your deposit once you've set it aside.</p>
      `,
      ctaLabel: "Open Money Planner",
      ctaUrl: moneyUrl,
      footerNote: "You can adjust reminder emails anytime in Settings.",
    }),
  };
}

export function monthlyCheckinReminderEmail({
  displayName,
  monthLabel,
  checkinUrl,
}) {
  return {
    subject: `Take 5 minutes for your ${monthLabel} Check-in`,
    html: wrapEmailLayout({
      preheader: `Review your ${monthLabel} wins, savings, and next month's focus.`,
      eyebrow: "Monthly Check-in",
      title: `Ready for your ${monthLabel} review?`,
      bodyHtml: `
        <p style="margin:0 0 12px 0;">Hi ${escapeHtml(displayName || "there")},</p>
        <p style="margin:0;">Wrap up <strong>${escapeHtml(monthLabel)}</strong> in 5 minutes — review your completed goals, see how much you saved, and set your #1 focus for next month.</p>
      `,
      ctaLabel: `Start ${monthLabel} Check-in`,
      ctaUrl: checkinUrl,
      footerNote: "You can adjust reminder emails anytime in Settings.",
    }),
  };
}
