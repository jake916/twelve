"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import {
  logContributionAction,
  deleteContributionAction,
} from "@/app/actions/money";
import { toSpaceCurrency } from "@/lib/money/calculator";
import { formatMoney } from "@/lib/constants";
import MoneyInput from "@/components/MoneyInput";
import HelpTip from "@/components/HelpTip";
import {
  Plus,
  ReceiptText,
  Trash2,
  X,
  Loader2,
  Search,
  Calendar,
  PiggyBank,
  ArrowUpRight,
  AlertTriangle,
} from "lucide-react";

function formatMonthLabel(monthStr) {
  if (!monthStr) return "";
  const [y, m] = String(monthStr).split("-").map(Number);
  if (!y || !m) return monthStr;
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

function formatDateShort(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ContributionsClient({
  space,
  initialContributions,
  moneyGoals,
  members,
}) {
  const [isPending, startTransition] = useTransition();

  // Filters
  const [goalFilter, setGoalFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [memberFilter, setMemberFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Modals
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [selectedGoalId, setSelectedGoalId] = useState(
    moneyGoals[0]?.id || ""
  );
  const [deleteTarget, setDeleteTarget] = useState(null);

  const spaceCurrency = space.currency || "NGN";
  const currentMonthKey = new Date().toISOString().slice(0, 7);

  // Enrich each contribution with space-currency equivalent
  const enriched = useMemo(() => {
    return initialContributions.map((c) => {
      const nativeAmount = Math.max(0, Number(c.amount) || 0);
      const goalCurrency = c.goalCurrency || spaceCurrency;
      const isForeign = goalCurrency !== spaceCurrency;
      const spaceAmount = Math.round(
        toSpaceCurrency(
          nativeAmount,
          goalCurrency,
          spaceCurrency,
          c.goalExchangeRate
        )
      );
      return {
        ...c,
        nativeAmount,
        goalCurrency,
        isForeign,
        spaceAmount,
      };
    });
  }, [initialContributions, spaceCurrency]);

  // Distinct months for filter dropdown (newest first)
  const availableMonths = useMemo(() => {
    const set = new Set(enriched.map((c) => c.month).filter(Boolean));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [enriched]);

  // Filtered list
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((c) => {
      if (goalFilter !== "all" && c.moneyGoalId !== goalFilter) return false;
      if (monthFilter !== "all" && c.month !== monthFilter) return false;
      if (memberFilter !== "all" && c.userId !== memberFilter) return false;
      if (q) {
        const hay = `${c.goalName || ""} ${c.note || ""} ${c.memberName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, goalFilter, monthFilter, memberFilter, search]);

  // KPI metrics (from all space contributions)
  const totalContributed = useMemo(
    () => enriched.reduce((sum, c) => sum + c.spaceAmount, 0),
    [enriched]
  );

  const thisMonthTotal = useMemo(
    () =>
      enriched
        .filter((c) => c.month === currentMonthKey)
        .reduce((sum, c) => sum + c.spaceAmount, 0),
    [enriched, currentMonthKey]
  );

  const fundedGoalCount = useMemo(
    () => new Set(enriched.map((c) => c.moneyGoalId)).size,
    [enriched]
  );

  const averageDeposit =
    enriched.length > 0 ? Math.round(totalContributed / enriched.length) : 0;

  // Filtered subtotal
  const filteredTotal = useMemo(
    () => filtered.reduce((sum, c) => sum + c.spaceAmount, 0),
    [filtered]
  );

  // Monthly momentum bars (last 6 active months, chronological)
  const monthlyBars = useMemo(() => {
    const totals = {};
    for (const c of enriched) {
      if (!c.month) continue;
      totals[c.month] = (totals[c.month] || 0) + c.spaceAmount;
    }
    const keys = Object.keys(totals).sort().slice(-6);
    const max = Math.max(1, ...keys.map((k) => totals[k]));
    return keys.map((k) => ({
      month: k,
      label: formatMonthLabel(k),
      amount: totals[k],
      pct: Math.max(8, Math.round((totals[k] / max) * 100)),
    }));
  }, [enriched]);

  const activeGoalForModal =
    moneyGoals.find((g) => g.id === selectedGoalId) || moneyGoals[0] || null;

  function handleLogSubmit(formData) {
    startTransition(async () => {
      const res = await logContributionAction(null, formData);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({ title: res.success || "Contribution logged!" });
        setLogModalOpen(false);
      }
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deleteContributionAction(space.id, target.id);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        setDeleteTarget(null);
        sileo.success({
          title: "Contribution removed",
          description: `Deducted ${formatMoney(target.nativeAmount, target.goalCurrency)} from ${target.goalName}.`,
        });
      }
    });
  }

  const hasActiveFilters =
    goalFilter !== "all" ||
    monthFilter !== "all" ||
    memberFilter !== "all" ||
    search.trim().length > 0;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {space.name} · Deposit history &amp; monthly savings ledger
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A] inline-flex items-center gap-2">
            Contributions
            <HelpTip
              title="Group Contributions"
              text="Your group's shared deposit receipt book. Every deposit logged here updates the Money Goal's saved balance automatically and shows who contributed what."
            />
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/spaces/${space.id}/money`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition"
          >
            <PiggyBank className="h-3.5 w-3.5" />
            Money Planner
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
          </Link>

          <button
            type="button"
            disabled={moneyGoals.length === 0}
            onClick={() => {
              if (!selectedGoalId && moneyGoals[0]) {
                setSelectedGoalId(moneyGoals[0].id);
              }
              setLogModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold shadow-2xs transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="h-4 w-4" />
            Log contribution
          </button>
        </div>
      </div>

      {/* 4-Card Bento KPI Strip */}
      <div
        data-tour="contributions-header"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Total Contributed</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {formatMoney(totalContributed, spaceCurrency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Across {enriched.length} deposit{enriched.length === 1 ? "" : "s"}
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">This Month</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold text-emerald-600 tabular-nums">
            {formatMoney(thisMonthTotal, spaceCurrency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {formatMonthLabel(currentMonthKey)}
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Goals Funded</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {fundedGoalCount}{" "}
            <span className="text-sm font-medium text-slate-400">
              / {moneyGoals.length}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Active money goals
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Average Deposit</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {formatMoney(averageDeposit, spaceCurrency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Per logged entry
          </div>
        </div>
      </div>

      {/* Monthly Momentum Strip (shown when >= 1 contribution) */}
      {monthlyBars.length > 0 && (
        <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Monthly Savings Momentum
              </h2>
              <p className="text-xs text-slate-400">
                Total deposits logged per month ({spaceCurrency})
              </p>
            </div>
            <span className="rounded-full bg-[#EFFCF6] text-emerald-700 px-3 py-1 text-[11px] font-semibold">
              {monthlyBars.length} active month
              {monthlyBars.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 items-end pt-2">
            {monthlyBars.map((bar) => (
              <button
                key={bar.month}
                type="button"
                onClick={() =>
                  setMonthFilter((prev) =>
                    prev === bar.month ? "all" : bar.month
                  )
                }
                className={`group text-left rounded-2xl border p-3 transition space-y-2 ${
                  monthFilter === bar.month
                    ? "border-[#1A1A1A] bg-slate-50"
                    : "border-slate-100 hover:border-slate-200 bg-slate-50/50"
                }`}
              >
                <div className="h-16 flex items-end">
                  <div
                    className={`w-full rounded-xl transition-all duration-300 ${
                      monthFilter === bar.month
                        ? "bg-[#1A1A1A]"
                        : "bg-emerald-500/85 group-hover:bg-emerald-500"
                    }`}
                    style={{ height: `${bar.pct}%` }}
                  />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {bar.label}
                  </div>
                  <div className="text-xs font-bold text-slate-900 tabular-nums truncate">
                    {formatMoney(bar.amount, spaceCurrency)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-3.5 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by money goal, note, or member..."
            className="w-full rounded-full border border-slate-200 bg-slate-50/60 pl-10 pr-4 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={goalFilter}
            onChange={(e) => setGoalFilter(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All money goals</option>
            {moneyGoals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          {space.type === "group" && members.length > 0 && (
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="all">All members</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </select>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setGoalFilter("all");
                setMonthFilter("all");
                setMemberFilter("all");
                setSearch("");
              }}
              className="rounded-full bg-slate-100 hover:bg-slate-200/80 px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Contributions Ledger */}
      {moneyGoals.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-slate-200/70 p-10 text-center space-y-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="h-12 w-12 rounded-2xl bg-[#EBF4FF] text-sky-700 flex items-center justify-center mx-auto">
            <PiggyBank className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Create a Money Goal first
          </h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Contributions are logged toward your Money Goals so Twelve can
            update your progress and savings schedule automatically.
          </p>
          <Link
            href={`/spaces/${space.id}/money`}
            className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold mt-2"
          >
            Go to Money Planner
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-slate-200/70 p-10 text-center space-y-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="h-12 w-12 rounded-2xl bg-[#EFFCF6] text-emerald-700 flex items-center justify-center mx-auto">
            <ReceiptText className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            {hasActiveFilters
              ? "No matching contributions"
              : "No contributions logged yet"}
          </h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {hasActiveFilters
              ? "Try clearing your filters or search query to see all deposits."
              : "Record every deposit you make toward your Money Goals to watch your progress grow."}
          </p>
          {!hasActiveFilters && (
            <button
              type="button"
              onClick={() => setLogModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold mt-2"
            >
              <Plus className="h-4 w-4" />
              Log your first contribution
            </button>
          )}
        </div>
      ) : (
        <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500">
              Showing <strong className="text-slate-900">{filtered.length}</strong>{" "}
              deposit{filtered.length === 1 ? "" : "s"}
            </div>
            <div className="text-xs font-bold text-slate-900 tabular-nums">
              Subtotal: {formatMoney(filteredTotal, spaceCurrency)}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="h-10 w-10 rounded-2xl bg-[#EFFCF6] text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <ReceiptText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {item.goalName}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-600 px-2.5 py-0.5 text-[11px] font-semibold">
                        <Calendar className="h-3 w-3" />
                        {formatMonthLabel(item.month)}
                      </span>
                      {item.isForeign && (
                        <span className="rounded-full bg-indigo-50 text-indigo-700 px-2.5 py-0.5 text-[10px] font-semibold">
                          {item.goalCurrency}
                        </span>
                      )}
                    </div>

                    {item.note && (
                      <p className="text-xs text-slate-600">{item.note}</p>
                    )}

                    <div className="text-[11px] text-slate-400">
                      Logged by{" "}
                      <span className="font-medium text-slate-600">
                        {item.memberName || "You"}
                      </span>{" "}
                      · {formatDateShort(item.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pl-13 sm:pl-0 shrink-0">
                  <div className="text-right">
                    <div className="text-sm font-bold text-emerald-600 tabular-nums">
                      +{formatMoney(item.nativeAmount, item.goalCurrency)}
                    </div>
                    {item.isForeign && (
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        ≈ {formatMoney(item.spaceAmount, spaceCurrency)}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    title="Undo & remove contribution"
                    className="h-8 w-8 rounded-full hover:bg-rose-50 flex items-center justify-center text-slate-400 hover:text-rose-600 transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Log Contribution Modal */}
      {logModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Log Contribution
              </h2>
              <button
                type="button"
                onClick={() => setLogModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={handleLogSubmit} className="space-y-4">
              <input type="hidden" name="spaceId" value={space.id} />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Money Goal *
                </label>
                <select
                  name="moneyGoalId"
                  required
                  value={selectedGoalId}
                  onChange={(e) => setSelectedGoalId(e.target.value)}
                  className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                >
                  {moneyGoals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({formatMoney(g.savedSoFar, g.currency)} /{" "}
                      {formatMoney(g.targetAmount, g.currency)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Amount ({activeGoalForModal?.currency || spaceCurrency}) *
                </label>
                <MoneyInput
                  name="amount"
                  required
                  placeholder="e.g. 250,000"
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  For Month *
                </label>
                <input
                  type="month"
                  name="month"
                  required
                  defaultValue={currentMonthKey}
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Note (optional)
                </label>
                <input
                  type="text"
                  name="note"
                  placeholder="e.g. Monthly salary transfer"
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLogModalOpen(false)}
                  className="rounded-full px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold flex items-center gap-2"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Log deposit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Undo / Delete Confirmation Popup */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  Remove this contribution?
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  This will delete the{" "}
                  <strong className="text-slate-800">
                    {formatMoney(
                      deleteTarget.nativeAmount,
                      deleteTarget.goalCurrency
                    )}
                  </strong>{" "}
                  deposit and deduct it from{" "}
                  <strong className="text-slate-800">
                    {deleteTarget.goalName}
                  </strong>
                  &apos;s saved balance.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmDelete}
                className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Remove deposit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
