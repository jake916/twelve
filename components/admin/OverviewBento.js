"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Plus,
  ChevronRight,
  AlertTriangle,
  UserCheck,
  Users,
  Ticket,
  ShieldCheck,
  Clock,
} from "lucide-react";

function DonutChart({ active, suspended, other }) {
  const total = Math.max(1, active + suspended + other);
  const r = 46;
  const c = 2 * Math.PI * r;

  const activeLen = (active / total) * c;
  const suspendedLen = (suspended / total) * c;
  const otherLen = (other / total) * c;

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-36 w-36">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="#EEF2F6"
            strokeWidth="15"
          />
          {active > 0 && (
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="#2038E2"
              strokeWidth="15"
              strokeDasharray={`${activeLen} ${c}`}
              strokeDashoffset="0"
              strokeLinecap="butt"
            />
          )}
          {suspended > 0 && (
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="#FF5A00"
              strokeWidth="15"
              strokeDasharray={`${suspendedLen} ${c}`}
              strokeDashoffset={-activeLen}
              strokeLinecap="butt"
            />
          )}
          {other > 0 && (
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="15"
              strokeDasharray={`${otherLen} ${c}`}
              strokeDashoffset={-(activeLen + suspendedLen)}
              strokeLinecap="butt"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-slate-900">
            {active + suspended + other}
          </span>
          <span className="text-[11px] text-slate-400">Total users</span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#2038E2]" />
          Active: <strong className="text-slate-900">{active}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#FF5A00]" />
          Suspended: <strong className="text-slate-900">{suspended}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-300" />
          Other: <strong className="text-slate-900">{other}</strong>
        </span>
      </div>
    </div>
  );
}

function GrowthAreaChart({ series }) {
  const safeSeries =
    Array.isArray(series) && series.length > 0
      ? series
      : [
          { week: "W1", users: 0, groups: 0 },
          { week: "W2", users: 0, groups: 0 },
        ];

  const width = 320;
  const height = 135;
  const padX = 12;
  const padY = 16;
  const maxVal = Math.max(
    4,
    ...safeSeries.map((d) => Math.max(Number(d.users) || 0, Number(d.groups) || 0))
  );

  const stepX =
    safeSeries.length > 1
      ? (width - padX * 2) / (safeSeries.length - 1)
      : width - padX * 2;

  const toPoint = (val, i) => {
    const x = padX + i * stepX;
    const y =
      height - padY - ((Number(val) || 0) / maxVal) * (height - padY * 2);
    return { x, y };
  };

  const userPts = safeSeries.map((d, i) => toPoint(d.users, i));
  const groupPts = safeSeries.map((d, i) => toPoint(d.groups, i));

  const buildPath = (pts) =>
    pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");

  const buildArea = (pts) => {
    const line = buildPath(pts);
    const last = pts[pts.length - 1];
    const first = pts[0];
    return `${line} L ${last.x.toFixed(1)} ${(height - padY).toFixed(1)} L ${first.x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;
  };

  const latest = safeSeries[safeSeries.length - 1];
  const latestPt = userPts[userPts.length - 1];

  return (
    <div className="space-y-2">
      <div className="relative">
        <div className="inline-flex items-center gap-3 rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-1.5 text-[11px] text-slate-600 mb-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#007BFF]" />
            Users: <strong className="text-slate-900">{latest?.users ?? 0}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#FF5A00]" />
            Groups: <strong className="text-slate-900">{latest?.groups ?? 0}</strong>
          </span>
          <span className="text-slate-400">({latest?.week})</span>
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
          <defs>
            <linearGradient id="twelveUsersGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#007BFF" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#007BFF" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="twelveGroupsGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF5A00" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#FF5A00" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          <path d={buildArea(userPts)} fill="url(#twelveUsersGrad)" />
          <path
            d={buildPath(userPts)}
            fill="none"
            stroke="#007BFF"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          <path d={buildArea(groupPts)} fill="url(#twelveGroupsGrad)" />
          <path
            d={buildPath(groupPts)}
            fill="none"
            stroke="#FF5A00"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          <line
            x1={latestPt.x}
            y1={padY}
            x2={latestPt.x}
            y2={height - padY}
            stroke="#94A3B8"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <circle
            cx={latestPt.x}
            cy={latestPt.y}
            r="4.5"
            fill="#FFFFFF"
            stroke="#007BFF"
            strokeWidth="2.5"
          />
        </svg>
      </div>

      <div className="flex justify-between text-[10px] text-slate-400 px-1">
        <span>{safeSeries[0]?.week}</span>
        <span>{safeSeries[Math.floor(safeSeries.length / 2)]?.week}</span>
        <span>{latest?.week}</span>
      </div>
    </div>
  );
}

export default function OverviewBento({
  metrics,
  activeCodes,
  recentActions,
  signupMode,
  canManageCodes,
  canReadAudit,
}) {
  const [range, setRange] = useState("month"); // 'today' | 'week' | 'month'
  const [leftTab, setLeftTab] = useState("alerts"); // 'alerts' | 'signups'

  const u = metrics.users || {};
  const g = metrics.groups || {};
  const f = metrics.features || {};
  const w = metrics.waitlist || {};
  const inv = metrics.invites || {};
  const al = metrics.alerts || {};

  const newUsersForRange =
    range === "today"
      ? u.new_today || 0
      : range === "week"
        ? u.new_this_week || 0
        : u.new_this_month || 0;

  const activeUsersForRange =
    range === "today"
      ? u.dau || 0
      : range === "week"
        ? u.wau || 0
        : u.mau || 0;

  const featureBars = [
    {
      label: "Goals Created",
      count: f.goals_created || 0,
      color: "bg-[#8B5CF6]",
    },
    {
      label: "Goals Completed",
      count: f.goals_completed || 0,
      color: "bg-[#10B981]",
    },
    {
      label: "Money Goals Created",
      count: f.money_goals_created || 0,
      color: "bg-[#007BFF]",
    },
    {
      label: "Contributions Logged",
      count: f.contributions_logged || 0,
      color: "bg-[#F43F5E]",
    },
    {
      label: "Check-ins Completed",
      count: f.checkins_completed || 0,
      color: "bg-[#F59E0B]",
    },
  ];

  const maxFeature = Math.max(1, ...featureBars.map((b) => b.count));

  const alertCards = [
    {
      title: "Sign-up Gate Mode",
      desc:
        signupMode === "invite_only"
          ? "Invite code required for new accounts."
          : signupMode === "open"
            ? "Open sign-ups are currently enabled."
            : "New sign-ups are paused (closed).",
      badge: signupMode.replace("_", " "),
      bg: "bg-[#FFE6D0]/50",
      iconBg: "bg-orange-100 text-orange-600",
      icon: ShieldCheck,
      href: "/admin/settings",
    },
    {
      title: "Failed Sign-ins (24h)",
      desc:
        (al.failed_logins_24h || 0) > 10
          ? "Elevated failed sign-in attempts detected."
          : "Sign-in failure rate looks healthy.",
      badge: String(al.failed_logins_24h || 0),
      bg: "bg-[#EBF4FF]",
      iconBg: "bg-sky-100 text-sky-600",
      icon: AlertTriangle,
      href: "/admin/users",
    },
    {
      title: "Waitlist Queue",
      desc: "People waiting for an invite code approval.",
      badge: `${w.waiting_count || 0} waiting`,
      bg: "bg-[#FFF1F5]",
      iconBg: "bg-rose-100 text-rose-600",
      icon: Clock,
      href: "/admin/settings",
    },
    {
      title: "Group Spaces Health",
      desc: `${g.total_groups || 0} total groups · avg ${g.avg_members_per_group || 0} members each.`,
      badge: `+${g.new_groups_this_week || 0} wk`,
      bg: "bg-[#EFFCF6]",
      iconBg: "bg-emerald-100 text-emerald-600",
      icon: Users,
      href: "/admin/users",
    },
  ];

  const signupSourceCards = [
    {
      title: "Invite Code Sign-ups",
      desc: "Accounts created via Twelve launch invite codes.",
      badge: String(u.invite_code_signups || 0),
      bg: "bg-[#EBF4FF]",
      iconBg: "bg-sky-100 text-sky-600",
      icon: Ticket,
      href: "/admin/invite-codes",
    },
    {
      title: "Group Invite Sign-ups",
      desc: "Users who joined through a partner or family link.",
      badge: String(u.group_invite_signups || 0),
      bg: "bg-[#EFFCF6]",
      iconBg: "bg-emerald-100 text-emerald-600",
      icon: Users,
      href: "/admin/users",
    },
    {
      title: "Open Sign-ups",
      desc: "Direct sign-ups without an invite code.",
      badge: String(u.open_signups || 0),
      bg: "bg-[#FFE6D0]/50",
      iconBg: "bg-orange-100 text-orange-600",
      icon: UserCheck,
      href: "/admin/users",
    },
  ];

  const shownLeftCards = leftTab === "alerts" ? alertCards : signupSourceCards;

  return (
    <div className="space-y-6">
      {/* Page Title + Time Range Pill Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Manage and track Twelve health
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            Admin Dashboard
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.03)] self-start">
          {[
            { id: "today", label: "Today" },
            { id: "week", label: "This Week" },
            { id: "month", label: "This Month" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRange(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                range === tab.id
                  ? "bg-[#1A1A1A] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top Quick KPI Pills Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">New Users ({range})</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {newUsersForRange}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {u.total_users || 0} total accounts
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Active Users ({range})</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {activeUsersForRange}
          </div>
          <div className="text-[11px] text-emerald-600 mt-0.5">
            {u.total_users
              ? `${Math.round((activeUsersForRange / u.total_users) * 100)}% active ratio`
              : "0% active ratio"}
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Total Groups</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {g.total_groups || 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Avg {g.avg_members_per_group || 0} members / group
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Invite Redemptions</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {inv.total_redemptions || 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {inv.active_codes || 0} active codes
          </div>
        </div>
      </div>

      {/* Main 3-Column Bento Grid (mirrors reference layout) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Tall Column: Alerts & Operations */}
        <section className="xl:col-span-3 bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Health &amp; Signals
            </h2>
            {canManageCodes && (
              <Link
                href="/admin/invite-codes"
                title="Create Invite Code"
                className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition"
              >
                <Plus className="h-4 w-4" />
              </Link>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 mb-4">
            <button
              type="button"
              onClick={() => setLeftTab("alerts")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                leftTab === "alerts"
                  ? "bg-[#1A1A1A] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              Signals
            </button>
            <button
              type="button"
              onClick={() => setLeftTab("signups")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                leftTab === "signups"
                  ? "bg-[#1A1A1A] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              Sign-up Sources
            </button>
          </div>

          <div className="space-y-3 flex-1">
            {shownLeftCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.title}
                  href={card.href}
                  className={`block rounded-2xl ${card.bg} p-4 transition hover:brightness-[0.98]`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span
                      className={`h-8 w-8 rounded-xl ${card.iconBg} flex items-center justify-center`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/90 text-slate-700 capitalize">
                      {card.badge}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {card.title}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {card.desc}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Center Column: Donut + Area Chart on top, Progress Bars on bottom */}
        <div className="xl:col-span-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Users Overview Donut */}
            <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Users Overview
                </h2>
                <Link
                  href="/admin/users"
                  className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
              <DonutChart
                active={u.active_status_users || 0}
                suspended={u.suspended_users || 0}
                other={(u.pending_users || 0) + (u.deleted_users || 0)}
              />
            </section>

            {/* 12-Week Growth Area Chart */}
            <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Weekly Growth
                </h2>
                <span className="text-[11px] text-slate-400">Last 12 weeks</span>
              </div>
              <GrowthAreaChart series={metrics.weeklyGrowth} />
            </section>
          </div>

          {/* Feature Usage Horizontal Progress Bars (mirrors "Invoice Overview") */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Feature Usage Overview
                </h2>
                <p className="text-xs text-slate-400">
                  Aggregate product counts — individual titles and amounts are never shown
                </p>
              </div>
              <span className="text-xs font-medium text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                Counts only
              </span>
            </div>

            <div className="space-y-4">
              {featureBars.map((bar) => {
                const pct =
                  bar.count === 0
                    ? 4
                    : Math.max(8, Math.round((bar.count / maxFeature) * 100));
                return (
                  <div key={bar.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {bar.label}
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {bar.count.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${bar.color} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Active Invite Codes + Recent Admin Actions */}
        <div className="xl:col-span-3 space-y-5">
          {/* Active Invite Codes Card (mirrors "My Meetings") */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Active Invite Codes
              </h2>
              <span className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-500">
                <Ticket className="h-4 w-4" />
              </span>
            </div>

            {activeCodes.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No active invite codes yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeCodes.map((c) => (
                  <Link
                    key={c.id}
                    href="/admin/invite-codes"
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-slate-50/50 hover:bg-slate-50 px-3.5 py-3 transition"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-bold text-slate-900 truncate">
                        {c.code}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {c.label} · {c.usesCount}/{c.maxUses} used
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </Link>
                ))}
              </div>
            )}

            {canManageCodes && (
              <Link
                href="/admin/invite-codes"
                className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Manage All Invite Codes
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </section>

          {/* Recent Admin Actions (mirrors "Open Tickets") */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Recent Audit Trail
              </h2>
              {canReadAudit && (
                <Link
                  href="/admin/audit-log"
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  View all
                </Link>
              )}
            </div>

            {recentActions.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No admin actions recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {recentActions.map((act) => (
                  <div
                    key={act.id}
                    className="rounded-2xl border border-slate-200/70 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-900">
                        {act.action.replace(/_/g, " ")}
                      </div>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {new Date(act.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-2">
                      {act.reason || `Target: ${act.targetType}`}
                    </p>
                    {canReadAudit && (
                      <Link
                        href="/admin/audit-log"
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-slate-200/80 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition"
                      >
                        Check
                        <ChevronRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
