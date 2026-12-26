"use client";

import { useState, useTransition } from "react";
import { sileo } from "sileo";
import {
  updateSpaceSettingsAction,
  updateProfileSettingsAction,
  rolloverPlanYearAction,
  deleteGroupSpaceAction,
} from "@/app/actions/spaces";
import { updateEmailPreferencesAction } from "@/app/actions/notifications";
import { CURRENCIES } from "@/lib/constants";
import HelpTip from "@/components/HelpTip";
import BillingSection from "@/components/settings/BillingSection";
import {
  Settings,
  User,
  CalendarArrowUp,
  Trash2,
  Shield,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Bell,
  CreditCard,
} from "lucide-react";

export default function SettingsClient({
  space,
  profile,
  userRole,
  memberCount = 1,
  myPaidUntil = null,
  transactions = [],
  unfinishedGoalsCount,
  carryableMoneyGoalsCount,
}) {
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState("general"); // 'general' | 'billing'

  const canManageSpace =
    space.type === "personal" || userRole === "owner" || userRole === "admin";
  const isGroupOwner = space.type === "group" && userRole === "owner";

  // Space Settings form state
  const [spaceName, setSpaceName] = useState(space.name || "");
  const [spaceCurrency, setSpaceCurrency] = useState(space.currency || "NGN");
  const [spaceYear, setSpaceYear] = useState(
    Number(space.planYear) || new Date().getFullYear()
  );

  // Profile form state
  const [displayName, setDisplayName] = useState(profile.displayName || "");
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber || "");
  const [profileCurrency, setProfileCurrency] = useState(
    profile.currency || "NGN"
  );

  // Email notification preferences
  const [emailPrefs, setEmailPrefs] = useState(() => ({
    taskReminders: profile.emailPreferences?.taskReminders !== false,
    goalDeadlines: profile.emailPreferences?.goalDeadlines !== false,
    savingsReminders: profile.emailPreferences?.savingsReminders !== false,
    checkinReminders: profile.emailPreferences?.checkinReminders !== false,
  }));

  // Rollover options & modal
  const [carryGoals, setCarryGoals] = useState(true);
  const [carryMoneyGoals, setCarryMoneyGoals] = useState(true);
  const [rolloverModalOpen, setRolloverModalOpen] = useState(false);

  // Group delete modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmDeleteText, setConfirmDeleteText] = useState("");

  const nextYear = (Number(space.planYear) || new Date().getFullYear()) + 1;
  const yearChoices = [];
  const baseYear = new Date().getFullYear();
  for (let y = baseYear - 1; y <= baseYear + 5; y += 1) {
    yearChoices.push(y);
  }
  if (!yearChoices.includes(spaceYear)) {
    yearChoices.push(spaceYear);
    yearChoices.sort((a, b) => a - b);
  }

  function handleSaveSpace(e) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateSpaceSettingsAction(space.id, {
        name: spaceName,
        currency: spaceCurrency,
        planYear: spaceYear,
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({
          title: "Space settings saved!",
          description: `${spaceName.trim()} (${spaceCurrency} · ${spaceYear}) updated.`,
        });
      }
    });
  }

  function handleSaveProfile(e) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateProfileSettingsAction(space.id, {
        displayName,
        phoneNumber,
        currency: profileCurrency,
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({ title: "Profile updated!" });
      }
    });
  }

  function handleSaveEmailPrefs(nextPrefs) {
    setEmailPrefs(nextPrefs);
    startTransition(async () => {
      const res = await updateEmailPreferencesAction(space.id, nextPrefs);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({ title: "Email reminder preferences saved!" });
      }
    });
  }

  function handleConfirmRollover() {
    startTransition(async () => {
      const res = await rolloverPlanYearAction(space.id, {
        carryUnfinishedGoals: carryGoals,
        carryUnfinishedMoneyGoals: carryMoneyGoals,
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        setRolloverModalOpen(false);
        setSpaceYear(res.nextYear);
        sileo.success({
          title: `Welcome to ${res.nextYear}!`,
          description: `Carried over ${res.copiedGoals} goal${res.copiedGoals === 1 ? "" : "s"} and ${res.copiedMoneyGoals} money goal${res.copiedMoneyGoals === 1 ? "" : "s"}.`,
        });
      }
    });
  }

  function handleConfirmDeleteGroup(e) {
    e.preventDefault();
    startTransition(async () => {
      const res = await deleteGroupSpaceAction(space.id, confirmDeleteText);
      if (res?.error) {
        sileo.error({ title: res.error });
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {space.name} · Space preferences, profile &amp; year rollover
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            Settings
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
            <button
              type="button"
              onClick={() => setActiveTab("general")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                activeTab === "general"
                  ? "bg-[#1A1A1A] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              General
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("billing")}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                activeTab === "billing"
                  ? "bg-[#2038E2] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              Billing &amp; Credits
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200/80 px-4 py-2 text-xs font-semibold text-slate-700 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
            <Shield className="h-3.5 w-3.5 text-slate-500" />
            {space.type === "personal"
              ? "Personal Space"
              : `Group Space · ${userRole}`}
          </span>
        </div>
      </div>

      {activeTab === "billing" ? (
        <BillingSection
          space={space}
          profile={profile}
          userRole={userRole}
          memberCount={memberCount}
          myPaidUntil={myPaidUntil}
          transactions={transactions}
        />
      ) : (
      /* Main 2-Column Bento Grid */
      <div
        data-tour="settings-body"
        className="grid grid-cols-1 xl:grid-cols-12 gap-5"
      >
        {/* Left 7 Cols: Space Settings + Profile */}
        <div className="xl:col-span-7 space-y-5">
          {/* Space Preferences Card */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Space Preferences
                </h2>
                <p className="text-xs text-slate-400">
                  Name, currency, and active planning year for this space
                </p>
              </div>
              <div className="h-9 w-9 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <Settings className="h-4 w-4" />
              </div>
            </div>

            {!canManageSpace && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3.5 text-xs text-slate-600 flex items-center gap-2">
                <Lock className="h-4 w-4 text-slate-400 shrink-0" />
                Only the group owner or an admin can edit space settings.
              </div>
            )}

            <form onSubmit={handleSaveSpace} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Space name
                </label>
                <input
                  type="text"
                  required
                  disabled={!canManageSpace}
                  value={spaceName}
                  onChange={(e) => setSpaceName(e.target.value)}
                  className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15 disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Base currency
                  </label>
                  <select
                    disabled={!canManageSpace}
                    value={spaceCurrency}
                    onChange={(e) => setSpaceCurrency(e.target.value)}
                    className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.symbol} {c.code} — {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Active plan year
                  </label>
                  <select
                    disabled={!canManageSpace}
                    value={spaceYear}
                    onChange={(e) => setSpaceYear(Number(e.target.value))}
                    className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  >
                    {yearChoices.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {canManageSpace && (
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold shadow-2xs transition disabled:opacity-60"
                  >
                    {isPending && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Save space settings
                  </button>
                </div>
              )}
            </form>
          </section>

          {/* Profile Settings Card */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Your Profile
                </h2>
                <p className="text-xs text-slate-400">
                  How your name and contact details appear across Twelve
                </p>
              </div>
              <div className="h-9 w-9 rounded-2xl bg-[#EBF4FF] text-sky-700 flex items-center justify-center">
                <User className="h-4 w-4" />
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email address
                  </label>
                  <input
                    type="email"
                    disabled
                    value={profile.email || ""}
                    className="w-full rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Phone number
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+234 800 000 0000"
                    className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Default currency
                  </label>
                  <select
                    value={profileCurrency}
                    onChange={(e) => setProfileCurrency(e.target.value)}
                    className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.symbol} {c.code} — {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold shadow-2xs transition disabled:opacity-60"
                >
                  {isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Save profile
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Right 5 Cols: Year Rollover + Danger Zone */}
        <div className="xl:col-span-5 space-y-5">
          {/* Email Reminders & Notification Preferences Card */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Email Reminders
                </h2>
                <p className="text-xs text-slate-400">
                  Choose which automated emails Twelve sends to{" "}
                  {profile.email || "your inbox"}
                </p>
              </div>
              <div className="h-9 w-9 rounded-2xl bg-[#EBF4FF] text-[#2038E2] flex items-center justify-center">
                <Bell className="h-4 w-4" />
              </div>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  key: "taskReminders",
                  title: "Daily Task Reminders",
                  desc: "Morning digest of tasks due today and any overdue items.",
                },
                {
                  key: "goalDeadlines",
                  title: "Goal Deadline Nudges",
                  desc: "Heads-up 7 days before an unfinished goal's target date.",
                },
                {
                  key: "savingsReminders",
                  title: "Monthly Savings Reminders",
                  desc: "25th-of-the-month reminder to fund your Money Goals.",
                },
                {
                  key: "checkinReminders",
                  title: "Monthly Check-in Reminders",
                  desc: "End-of-month prompt to review wins and set next month's focus.",
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-100 p-3.5 cursor-pointer"
                >
                  <div className="text-xs">
                    <div className="font-semibold text-slate-900">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {item.desc}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailPrefs[item.key]}
                    onChange={(e) =>
                      handleSaveEmailPrefs({
                        ...emailPrefs,
                        [item.key]: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2038E2] focus:ring-[#2038E2] shrink-0"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Year Rollover Card */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-1.5">
                  Start {nextYear} Rollover
                  <HelpTip
                    title="Year Rollover"
                    text="Advances your space into the new year while keeping this year's goals, check-ins, and history safely archived — and lets you copy over unfinished goals in one click."
                    align="right"
                  />
                </h2>
                <p className="text-xs text-slate-400">
                  Advance from {space.planYear} to {nextYear} cleanly
                </p>
              </div>
              <div className="h-9 w-9 rounded-2xl bg-[#EFFCF6] text-emerald-700 flex items-center justify-center">
                <CalendarArrowUp className="h-4 w-4" />
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Rolling over switches this space&apos;s active year to{" "}
              <strong className="text-slate-900">{nextYear}</strong> while
              keeping all of your {space.planYear} goals, check-ins, and history
              safely archived (you can switch back to {space.planYear} anytime
              in Space Preferences).
            </p>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-start gap-2.5 rounded-2xl bg-slate-50 border border-slate-100 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={carryGoals}
                  onChange={(e) => setCarryGoals(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1A1A1A] focus:ring-[#1A1A1A]"
                />
                <div className="text-xs">
                  <div className="font-semibold text-slate-900">
                    Carry over unfinished goals ({unfinishedGoalsCount})
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Copies open goals from {space.planYear} into {nextYear} with
                    target dates shifted by +1 year.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-2xl bg-slate-50 border border-slate-100 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={carryMoneyGoals}
                  onChange={(e) => setCarryMoneyGoals(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1A1A1A] focus:ring-[#1A1A1A]"
                />
                <div className="text-xs">
                  <div className="font-semibold text-slate-900">
                    Carry over active &amp; recurring money goals (
                    {carryableMoneyGoalsCount})
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Keeps your saved balance on unfinished targets and restarts
                    recurring yearly costs for {nextYear}.
                  </div>
                </div>
              </label>
            </div>

            <button
              type="button"
              disabled={!canManageSpace || isPending}
              onClick={() => setRolloverModalOpen(true)}
              className="w-full rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white py-2.5 px-5 text-xs font-semibold shadow-2xs transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CalendarArrowUp className="h-4 w-4" />
              Start {nextYear}
            </button>
          </section>

          {/* Danger Zone (Group Owner) or Personal Info */}
          {isGroupOwner ? (
            <section className="bg-white rounded-[24px] border border-rose-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertTriangle className="h-4 w-4" />
                <h2 className="text-base font-bold">Danger Zone</h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Deleting <strong>{space.name}</strong> permanently removes all
                goals, plans, money goals, contributions, check-ins, and member
                links in this group. This cannot be undone.
              </p>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteText("");
                  setDeleteModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 px-4 py-2 text-xs font-semibold transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete group space
              </button>
            </section>
          ) : (
            <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-2">
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <h2 className="text-sm font-bold text-slate-900">
                  {space.type === "personal"
                    ? "Private Personal Space"
                    : "Shared Group Space"}
                </h2>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {space.type === "personal"
                  ? "Your personal space is private to you and cannot be deleted. You can create or switch to a shared Group Space anytime from the space switcher at the top."
                  : "Only the group owner can delete this space. You can manage your membership from the Members page."}
              </p>
            </section>
          )}
        </div>
      </div>
      )}

      {/* Rollover Confirmation Popup */}
      {rolloverModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-2xl bg-[#EFFCF6] text-emerald-700 flex items-center justify-center shrink-0">
                <CalendarArrowUp className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  Roll over {space.name} to {nextYear}?
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Your active plan year will become{" "}
                  <strong className="text-slate-800">{nextYear}</strong>. All{" "}
                  {space.planYear} data stays archived and untouched.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRolloverModalOpen(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmRollover}
                className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm rollover
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Typed-Confirmation Group Deletion Popup */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  Delete {space.name}?
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Type{" "}
                  <strong className="text-slate-900">{space.name}</strong> below
                  to permanently delete this group space and all its data.
                </p>
              </div>
            </div>

            <form onSubmit={handleConfirmDeleteGroup} className="space-y-4">
              <input
                type="text"
                value={confirmDeleteText}
                onChange={(e) => setConfirmDeleteText(e.target.value)}
                placeholder={space.name}
                className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isPending ||
                    confirmDeleteText.trim().toLowerCase() !==
                      space.name.trim().toLowerCase()
                  }
                  className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-5 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Delete permanently
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
