"use client";

import { useState, useTransition } from "react";
import { sileo } from "sileo";
import {
  createAnnouncementAction,
  endAnnouncementAction,
} from "@/app/actions/admin";
import {
  Megaphone,
  Loader2,
  StopCircle,
  CheckCircle2,
  Clock,
} from "lucide-react";

const AUDIENCE_LABELS = {
  all: "All users",
  group_members: "Group space members",
  new_users: "New users",
  inactive_30d: "Inactive (30+ days)",
};

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function AnnouncementsClient({ items, canSend }) {
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");
  const [durationDays, setDurationDays] = useState(7);

  function handlePublish(e) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createAnnouncementAction({
        title,
        body,
        audience,
        durationDays,
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        setTitle("");
        setBody("");
        sileo.success({
          title: "Announcement published!",
          description: "Your banner is now live in the Twelve user app.",
        });
      }
    });
  }

  function handleEnd(id) {
    startTransition(async () => {
      const res = await endAnnouncementAction(id);
      if (res?.error) sileo.error({ title: res.error });
      else sileo.success({ title: "Announcement ended" });
    });
  }

  const activeItems = items.filter((a) => a.isActive);
  const pastItems = items.filter((a) => !a.isActive);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Publish in-app banners shown at the top of Twelve user workspaces
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
          Announcements
        </h1>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left 5 Cols: Publish Form */}
        {canSend && (
          <section className="xl:col-span-5 bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4 self-start">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  New Announcement Banner
                </h2>
                <p className="text-xs text-slate-400">
                  Appears immediately to matching users
                </p>
              </div>
              <div className="h-9 w-9 rounded-2xl bg-[#EBF4FF] text-[#2038E2] flex items-center justify-center">
                <Megaphone className="h-4 w-4" />
              </div>
            </div>

            <form onSubmit={handlePublish} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Banner title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. New Funds Allocator is live!"
                  className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Message *
                </label>
                <textarea
                  rows={3}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Short, clear announcement shown inside the banner..."
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Audience
                  </label>
                  <select
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="w-full rounded-full border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700"
                  >
                    <option value="all">All users</option>
                    <option value="group_members">Group space members</option>
                    <option value="new_users">New users</option>
                    <option value="inactive_30d">Inactive (30+ days)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Duration (days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value))}
                    className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-900"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white py-2.5 px-5 text-xs font-semibold shadow-2xs transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Megaphone className="h-3.5 w-3.5" />
                )}
                Publish announcement
              </button>
            </form>
          </section>
        )}

        {/* Right 7 Cols: Active & Past Announcements */}
        <div className={canSend ? "xl:col-span-7 space-y-5" : "xl:col-span-12 space-y-5"}>
          {/* Active */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Live Banners ({activeItems.length})
                </h2>
                <p className="text-xs text-slate-400">
                  Currently visible inside the Twelve app
                </p>
              </div>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>

            {activeItems.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No active announcements right now.
              </div>
            ) : (
              <div className="space-y-3">
                {activeItems.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-2xl bg-[#EBF4FF] border border-[#2038E2]/20 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#1A1A1A]">
                          {a.title}
                        </span>
                        <span className="rounded-full bg-white text-[#2038E2] px-2.5 py-0.5 text-[10px] font-semibold">
                          {AUDIENCE_LABELS[a.audience] || a.audience}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {a.body}
                      </p>
                      <div className="text-[11px] text-slate-500">
                        Live until {formatDate(a.endsAt)}
                      </div>
                    </div>

                    {canSend && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleEnd(a.id)}
                        className="inline-flex items-center gap-1 self-start rounded-full bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 px-3 py-1.5 text-[11px] font-semibold shrink-0 transition"
                      >
                        <StopCircle className="h-3.5 w-3.5" />
                        End now
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Past */}
          {pastItems.length > 0 && (
            <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Past Announcements ({pastItems.length})
                </h2>
                <Clock className="h-4 w-4 text-slate-400" />
              </div>
              <div className="space-y-2.5">
                {pastItems.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800">{a.title}</span>
                      <span className="text-[11px] text-slate-400">
                        Ended {formatDate(a.endsAt)}
                      </span>
                    </div>
                    <p className="text-slate-500">{a.body}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
