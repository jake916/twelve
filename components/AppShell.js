"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { sileo } from "sileo";
import {
  LayoutGrid,
  CheckSquare,
  Target,
  CalendarDays,
  PiggyBank,
  ReceiptText,
  ClipboardCheck,
  Users,
  Settings,
  ChevronDown,
  Plus,
  LogOut,
  Menu,
  X,
  Lock,
  Loader2,
  PanelLeftOpen,
  PanelLeftClose,
  Megaphone,
  Bell,
  CheckCheck,
  Sparkles,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { createGroupSpaceAction } from "@/app/actions/spaces";
import {
  markNotificationReadAction,
  markAllNotificationsReadAction,
} from "@/app/actions/notifications";
import { CURRENCIES } from "@/lib/constants";
import TwelveLogo from "@/components/TwelveLogo";
import AiCoachWidget from "@/components/ai/AiCoachWidget";
import PageSpotlightTour from "@/components/PageSpotlightTour";

export default function AppShell({
  profile,
  spaces,
  activeSpace,
  announcements = [],
  initialNotifications = [],
  children,
}) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState(initialNotifications);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState([]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleReadOne(notif) {
    setNotifOpen(false);
    if (!notif.read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
      );
      await markNotificationReadAction(activeSpace.id, notif.id);
    }
  }

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await markAllNotificationsReadAction(activeSpace.id);
  }
  const [groupState, groupFormAction, creatingGroup] = useActionState(
    createGroupSpaceAction,
    null
  );

  useEffect(() => {
    if (groupState?.error) {
      sileo.error({ title: groupState.error });
    }
  }, [groupState]);

  const basePath = `/spaces/${activeSpace.id}`;

  const navItems = [
    { label: "Dashboard", href: basePath, icon: LayoutGrid, exact: true },
    { label: "Tasks", href: `${basePath}/tasks`, icon: CheckSquare },
    { label: "Goals", href: `${basePath}/goals`, icon: Target },
    { label: "Year Plan", href: `${basePath}/plan`, icon: CalendarDays },
    { label: "Money Planner", href: `${basePath}/money`, icon: PiggyBank },
    ...(activeSpace.type === "group"
      ? [
          {
            label: "Contributions",
            href: `${basePath}/contributions`,
            icon: ReceiptText,
          },
        ]
      : []),
    { label: "Check-in", href: `${basePath}/checkin`, icon: ClipboardCheck },
    ...(activeSpace.type === "group"
      ? [{ label: "Members", href: `${basePath}/members`, icon: Users }]
      : []),
    { label: "Settings", href: `${basePath}/settings`, icon: Settings },
  ];

  const mobileBottomItems = navItems.slice(0, 4);

  function isActive(item) {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  async function handleSignOut() {
    try {
      await authClient.signOut();
    } catch {
      // Continue to server-side token wipe
    }
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Continue
    }
    // Hard navigation wipes Next.js client router cache and in-memory state
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/auth/sign-in";
  }

  const initials = (profile?.displayName || "TW")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F6F7FA] text-slate-900">
      {/* Top Bar — identical airy minimal style to Twelve Admin */}
      <header className="sticky top-0 z-30 bg-[#F6F7FA]/90 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: Mobile Drawer Button + Wordmark + Compact Space Switcher Pill */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden h-9 w-9 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 hover:text-slate-900 shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>

            <Link href={basePath} className="flex items-center shrink-0">
              <TwelveLogo size={36} hideWordmarkOnMobile />
            </Link>

            {/* Space Switcher Pill */}
            <div className="relative ml-1">
              <button
                type="button"
                onClick={() => setSwitcherOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full bg-white border border-slate-200/80 hover:border-slate-300 px-3.5 py-1.5 shadow-[0_1px_4px_rgba(15,23,42,0.03)] transition max-w-[190px] sm:max-w-[240px]"
              >
                <span className="h-5 w-5 rounded-full bg-[#FFE6D0] text-[#FF5A00] flex items-center justify-center shrink-0">
                  {activeSpace.type === "personal" ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <Users className="h-3 w-3" />
                  )}
                </span>
                <span className="text-xs font-semibold text-slate-800 truncate">
                  {activeSpace.name}
                </span>
                <span className="hidden sm:inline text-[11px] text-slate-400">
                  {activeSpace.planYear}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform ${
                    switcherOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {switcherOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setSwitcherOpen(false)}
                  />
                  <div className="absolute left-0 mt-2 w-64 z-40 rounded-3xl border border-slate-200/80 bg-white shadow-xl p-2 space-y-1">
                    <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Your Spaces
                    </div>
                    {spaces.map((space) => (
                      <Link
                        key={space.id}
                        href={`/spaces/${space.id}`}
                        onClick={() => setSwitcherOpen(false)}
                        className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-xs transition ${
                          space.id === activeSpace.id
                            ? "bg-[#2038E2] text-white font-semibold"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {space.type === "personal" ? (
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Users className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span className="truncate">{space.name}</span>
                        </span>
                        <span
                          className={`text-[11px] ${
                            space.id === activeSpace.id
                              ? "text-slate-300"
                              : "text-slate-400"
                          }`}
                        >
                          {space.planYear}
                        </span>
                      </Link>
                    ))}

                    <div className="border-t border-slate-100 my-1" />
                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        setCreateGroupOpen(true);
                      }}
                      className="w-full flex items-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold text-[#2038E2] hover:bg-[#2038E2]/8 transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Create group space
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right: Quick Actions + Profile */}
          <div className="flex items-center gap-2">
            <Link
              href={`${basePath}/tasks`}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200/90 hover:border-[#2038E2]/40 hover:bg-[#EBF4FF]/50 text-[#1A1A1A] px-4 py-2 text-xs font-semibold shadow-2xs transition"
            >
              <Plus className="h-3.5 w-3.5 text-[#2038E2]" />
              Add Task
            </Link>

            <Link
              href={`${basePath}/goals`}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-2 text-xs font-semibold shadow-2xs transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Goal
            </Link>

            {/* In-App Notifications Bell (right before Settings) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                title="Notifications"
                aria-label="Notifications"
                className="relative h-9 w-9 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 hover:text-[#2038E2] hover:border-slate-300 transition"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#FF5A00] text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 z-40 rounded-3xl border border-slate-200/80 bg-white shadow-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-[#1A1A1A]">
                        Notifications
                        {unreadCount > 0 ? ` (${unreadCount})` : ""}
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2038E2] hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>

                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        You&apos;re all caught up — no notifications yet.
                      </div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {notifications.map((n) => (
                          <Link
                            key={n.id}
                            href={n.href || basePath}
                            onClick={() => handleReadOne(n)}
                            className={`block px-4 py-3 hover:bg-slate-50 transition ${
                              n.read ? "bg-white" : "bg-[#EBF4FF]/45"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-semibold text-[#1A1A1A] leading-snug">
                                {n.title}
                              </div>
                              {!n.read && (
                                <span className="h-2 w-2 rounded-full bg-[#2038E2] shrink-0 mt-1" />
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">
                              {n.body}
                            </p>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <Link
              href={`${basePath}/settings`}
              title="Space Settings"
              className="hidden sm:flex h-9 w-9 rounded-full bg-white border border-slate-200/80 items-center justify-center text-slate-600 hover:text-slate-900 hover:border-slate-300 transition"
            >
              <Settings className="h-4 w-4" />
            </Link>

            <div className="hidden sm:flex items-center gap-2.5 pl-2 ml-1 border-l border-slate-200">
              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#007BFF] to-[#2038E2] text-white text-xs font-semibold flex items-center justify-center shadow-xs">
                {initials}
              </div>
              <div className="hidden md:block leading-tight">
                <div className="text-xs font-semibold text-slate-900 max-w-[120px] truncate">
                  {profile.displayName}
                </div>
                <div className="text-[11px] text-slate-500">
                  {activeSpace.currency} · {activeSpace.planYear}
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw] bg-white h-full p-4 shadow-xl flex flex-col">
            <div className="flex items-center justify-between pb-4 mb-3 border-b border-slate-100">
              <span className="font-bold text-slate-900">twelve</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="h-8 w-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="space-y-1 flex-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 rounded-full px-3.5 py-2.5 text-xs font-medium transition ${
                      active
                        ? "bg-[#2038E2] text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              <div className="pt-2 mt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.dispatchEvent(
                      new CustomEvent("twelve:open-ai", {
                        detail: { mode: "chat" },
                      })
                    );
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#2038E2] to-[#007BFF] hover:opacity-95 text-white px-4 py-2.5 text-xs font-bold shadow-sm transition"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FFE6D0]" />
                  <span>Twelve AI Coach</span>
                </button>
              </div>
            </nav>

            <button
              type="button"
              onClick={handleSignOut}
              className="mt-4 w-full flex items-center justify-center gap-2 rounded-full bg-slate-100 hover:bg-slate-200 py-2.5 text-xs font-semibold text-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      )}

      {/* Body: Fixed Left Rail + Main Workspace */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-8">
        <aside
          className={`hidden lg:flex flex-col fixed top-22 z-20 transition-all duration-200 ${
            expanded ? "w-52" : "w-14"
          }`}
        >
          <div className="bg-white rounded-[28px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-2 flex flex-col gap-1.5 max-h-[calc(100vh-7rem)] overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={`flex items-center gap-3 rounded-full transition ${
                    expanded ? "px-3 py-2.5" : "h-10 w-10 justify-center mx-auto"
                  } ${
                    active
                      ? "bg-[#2038E2] text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {expanded && (
                    <span className="text-xs font-medium truncate">
                      {item.label}
                    </span>
                  )}
                </Link>
              );
            })}

            <div className="border-t border-slate-100 my-1" />

            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("twelve:open-ai", {
                    detail: { mode: "chat" },
                  })
                )
              }
              title="Open Twelve AI Coach"
              className={`flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#2038E2] hover:opacity-95 text-white shadow-xs transition active:scale-95 ${
                expanded ? "px-3.5 py-2.5" : "h-10 w-10 justify-center mx-auto"
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              {expanded && (
                <span className="text-xs font-bold truncate">Twelve AI</span>
              )}
            </button>

            <div className="border-t border-slate-100 my-1" />

            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              title={expanded ? "Collapse sidebar" : "Expand sidebar"}
              className={`flex items-center gap-3 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition ${
                expanded ? "px-3 py-2" : "h-10 w-10 justify-center mx-auto"
              }`}
            >
              {expanded ? (
                <>
                  <PanelLeftClose className="h-4 w-4 shrink-0" />
                  <span className="text-xs font-medium">Collapse</span>
                </>
              ) : (
                <PanelLeftOpen className="h-4 w-4 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className={`flex items-center gap-3 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition ${
                expanded ? "px-3 py-2" : "h-10 w-10 justify-center mx-auto"
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {expanded && (
                <span className="text-xs font-medium">Sign out</span>
              )}
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main
          className={`min-w-0 space-y-6 transition-all duration-200 ${
            expanded ? "lg:pl-58" : "lg:pl-20"
          }`}
        >
          {announcements
            .filter((a) => !dismissedIds.includes(a.id))
            .map((a) => (
              <div
                key={a.id}
                className="rounded-[20px] bg-[#EBF4FF] border border-[#2038E2]/20 px-4 py-3 flex items-start justify-between gap-3 shadow-[0_2px_8px_rgba(32,56,226,0.05)]"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="h-7 w-7 rounded-full bg-[#2038E2] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Megaphone className="h-3.5 w-3.5" />
                  </span>
                  <div className="text-xs leading-relaxed min-w-0">
                    <strong className="text-[#1A1A1A]">{a.title}:</strong>{" "}
                    <span className="text-slate-700">{a.body}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedIds((prev) => [...prev, a.id])}
                  aria-label="Dismiss announcement"
                  className="p-1 rounded-full hover:bg-white/70 text-slate-400 hover:text-slate-700 shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav (large tap targets for phones) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200/80 grid grid-cols-4">
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2.5 gap-1 text-[11px] font-medium ${
                active ? "text-[#1A1A1A] font-semibold" : "text-slate-400"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Create Group Modal */}
      {createGroupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-[28px] bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold text-slate-900">
                Create a group space
              </h2>
              <button
                type="button"
                onClick={() => setCreateGroupOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-5">
              Share goals, quarterly plans, and savings targets with your
              partner, family, or friends.
            </p>

            <form action={groupFormAction} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Group name
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  placeholder="e.g. Our Home 2026"
                  className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Currency
                  </label>
                  <select
                    name="currency"
                    defaultValue={activeSpace.currency || "NGN"}
                    className="w-full rounded-full border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Plan year
                  </label>
                  <input
                    type="number"
                    name="planYear"
                    defaultValue={activeSpace.planYear}
                    min={2024}
                    max={2040}
                    className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                  />
                </div>
              </div>

              {groupState?.error && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                  {groupState.error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateGroupOpen(false)}
                  className="rounded-full px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingGroup}
                  className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
                >
                  {creatingGroup && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Create group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Floating Twelve AI Coach Widget */}
      <AiCoachWidget space={activeSpace} />

      {/* First-Time Per-Page Spotlight Walkthroughs */}
      <PageSpotlightTour initialCompletedTours={profile?.completedTours} />
    </div>
  );
}
