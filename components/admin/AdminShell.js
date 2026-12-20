"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  Users,
  UsersRound,
  Ticket,
  Clock,
  Megaphone,
  Settings,
  ScrollText,
  ShieldCheck,
  Search,
  LogOut,
  Bell,
  HelpCircle,
  PanelLeftOpen,
  PanelLeftClose,
  Menu,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { ROLE_LABELS, hasCapability } from "@/lib/admin/permissions";
import TwelveLogo from "@/components/TwelveLogo";

export default function AdminShell({ admin, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const lastPingRef = useRef(0);

  // Sliding 30-min idle session keep-alive: refresh cookie on activity/navigation (at most every 3 min)
  useEffect(() => {
    function pingHeartbeat(force = false) {
      const now = Date.now();
      if (!force && now - lastPingRef.current < 3 * 60 * 1000) return;
      lastPingRef.current = now;
      fetch("/admin/api/heartbeat", { method: "POST" }).catch(() => {});
    }

    pingHeartbeat(true);

    const onActivity = () => pingHeartbeat(false);
    window.addEventListener("pointerdown", onActivity, { passive: true });
    window.addEventListener("keydown", onActivity, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
    };
  }, [pathname]);

  const navItems = [
    {
      label: "Overview",
      href: "/admin",
      icon: LayoutGrid,
      exact: true,
      show: true,
    },
    {
      label: "Users",
      href: "/admin/users",
      icon: Users,
      show: true,
    },
    {
      label: "Groups",
      href: "/admin/groups",
      icon: UsersRound,
      show: true,
    },
    {
      label: "Invite Codes",
      href: "/admin/invite-codes",
      icon: Ticket,
      show: hasCapability(admin.role, "MANAGE_INVITE_CODES"),
    },
    {
      label: "Waitlist",
      href: "/admin/waitlist",
      icon: Clock,
      show: hasCapability(admin.role, "VIEW_USERS_GROUPS"),
    },
    {
      label: "Announcements",
      href: "/admin/announcements",
      icon: Megaphone,
      show: hasCapability(admin.role, "VIEW_OVERVIEW"),
    },
    {
      label: "Sign-up Settings",
      href: "/admin/settings",
      icon: Settings,
      show: hasCapability(admin.role, "MANAGE_SETTINGS"),
    },
    {
      label: "Audit Log",
      href: "/admin/audit-log",
      icon: ScrollText,
      show: hasCapability(admin.role, "READ_AUDIT_LOG"),
    },
    {
      label: "Admin Team",
      href: "/admin/admins",
      icon: ShieldCheck,
      show: hasCapability(admin.role, "MANAGE_ADMINS"),
    },
  ].filter((item) => item.show);

  function isActive(item) {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  function handleGlobalSearch(e) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/admin/users?q=${encodeURIComponent(q)}`);
  }

  async function handleAdminSignOut() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Continue
    }
    try {
      await authClient.signOut();
    } catch {
      // Safe if no user session
    }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/admin/sign-in";
  }

  const initials = (admin.profile?.displayName || "AD")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F6F7FA] text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F6F7FA]/90 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left Wordmark + Mobile Sidebar Toggle */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden h-9 w-9 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 hover:text-slate-900"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/admin" className="flex items-center group">
              <TwelveLogo size={36} badge="admin" />
            </Link>
          </div>

          {/* Right Utility Icons + Admin Profile */}
          <div className="flex items-center gap-2">
            {hasCapability(admin.role, "READ_AUDIT_LOG") && (
              <Link
                href="/admin/audit-log"
                title="Audit Log"
                className="h-9 w-9 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:border-slate-300 transition"
              >
                <Bell className="h-4 w-4" />
              </Link>
            )}
            {hasCapability(admin.role, "MANAGE_SETTINGS") && (
              <Link
                href="/admin/settings"
                title="Sign-up Settings"
                className="h-9 w-9 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:border-slate-300 transition"
              >
                <Settings className="h-4 w-4" />
              </Link>
            )}
            <Link
              href="/"
              title="Back to Twelve App"
              className="hidden sm:flex h-9 w-9 rounded-full bg-white border border-slate-200/80 items-center justify-center text-slate-600 hover:text-slate-900 hover:border-slate-300 transition"
            >
              <HelpCircle className="h-4 w-4" />
            </Link>

            <div className="flex items-center gap-2.5 pl-2 ml-1 border-l border-slate-200">
              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#007BFF] to-[#2038E2] text-white text-xs font-semibold flex items-center justify-center shadow-xs">
                {initials}
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-xs font-semibold text-slate-900">
                  {admin.profile?.displayName}
                </div>
                <div className="text-[11px] text-slate-500">
                  {ROLE_LABELS[admin.role] || admin.role}
                </div>
              </div>
              <button
                type="button"
                onClick={handleAdminSignOut}
                title="Sign out of Admin"
                className="h-8 w-8 rounded-full hover:bg-slate-200/70 flex items-center justify-center text-slate-500 hover:text-slate-800 transition"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] bg-white h-full p-4 shadow-xl flex flex-col">
            <div className="flex items-center justify-between pb-4 mb-3 border-b border-slate-100">
              <span className="font-bold text-slate-900">twelve admin</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="h-8 w-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    onClick={() => setMobileNavOpen(false)}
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
            </nav>
          </div>
        </div>
      )}

      {/* Body: Fixed Left Rail + Main Content */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        {/* Fixed Collapsible Slim Icon Rail */}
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
                  prefetch={false}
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
          </div>
        </aside>

        {/* Main Workspace */}
        <main
          className={`min-w-0 space-y-6 transition-all duration-200 ${
            expanded ? "lg:pl-58" : "lg:pl-20"
          }`}
        >
          {/* Global Pill Search Bar on mobile/tablet or top right via pages */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Usage &amp; operations only — user goals and amounts stay private
              </p>
            </div>
            <form
              onSubmit={handleGlobalSearch}
              className="relative w-full sm:w-80"
            >
              <Search className="h-4 w-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full rounded-full bg-white border border-slate-200/80 pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 shadow-[0_1px_4px_rgba(15,23,42,0.03)] focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15 focus:border-slate-300"
              />
            </form>
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
