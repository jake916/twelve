"use client";

import { useActionState, useEffect, useState } from "react";
import { sileo } from "sileo";
import { updateSignupSettingsAction } from "@/app/actions/admin";
import { Lock, Globe, ShieldOff, Loader2, CheckCircle2 } from "lucide-react";

export default function SignupSettingsClient({ settings }) {
  const [state, formAction, isPending] = useActionState(
    updateSignupSettingsAction,
    null
  );
  const [mode, setMode] = useState(settings.signup_mode || "invite_only");

  useEffect(() => {
    if (state?.success) sileo.success({ title: state.success });
    else if (state?.error) sileo.error({ title: state.error });
  }, [state]);

  const modes = [
    {
      id: "invite_only",
      title: "Invite code only",
      desc: "New accounts must enter a valid TWELVE-XXXX code.",
      icon: Lock,
    },
    {
      id: "open",
      title: "Open sign-up",
      desc: "Anyone can create an account without an invite code.",
      icon: Globe,
    },
    {
      id: "closed",
      title: "Closed",
      desc: "Pause all new registrations while keeping existing users active.",
      icon: ShieldOff,
    },
  ];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Control how new people join Twelve
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
          Sign-up Settings
        </h1>
      </div>

      <form
        action={formAction}
        className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-6 space-y-6"
      >
        {/* Sign-up mode */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Sign-up Mode
          </label>
          <input type="hidden" name="signupMode" value={mode} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {modes.map((m) => {
              const Icon = m.icon;
              const selected = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`text-left rounded-2xl border p-4 transition ${
                    selected
                      ? "border-[#1A1A1A] bg-slate-50 shadow-2xs"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 mb-2 ${
                      selected ? "text-[#1A1A1A]" : "text-slate-400"
                    }`}
                  />
                  <div className="text-sm font-semibold text-slate-900">
                    {m.title}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{m.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-slate-900">
                Enable waitlist
              </div>
              <div className="text-xs text-slate-500">
                Allow people without an invite code to join the waitlist.
              </div>
            </div>
            <input
              type="checkbox"
              name="waitlistEnabled"
              defaultChecked={settings.waitlist_enabled !== false}
              className="h-4 w-4 rounded accent-[#1A1A1A]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-slate-900">
                Require email verification before first sign-in
              </div>
              <div className="text-xs text-slate-500">
                Recommended on by default to prevent fake accounts.
              </div>
            </div>
            <input
              type="checkbox"
              name="requireEmailVerification"
              defaultChecked={settings.require_email_verification !== false}
              className="h-4 w-4 rounded accent-[#1A1A1A]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-slate-900">
                Block disposable email providers
              </div>
              <div className="text-xs text-slate-500">
                Automatically reject throwaway email domains on sign-up.
              </div>
            </div>
            <input
              type="checkbox"
              name="blockDisposableEmails"
              defaultChecked={settings.block_disposable_emails !== false}
              className="h-4 w-4 rounded accent-[#1A1A1A]"
            />
          </label>
        </div>

        {/* Domains */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Allowed email domains (optional pilot)
            </label>
            <textarea
              name="allowedDomains"
              rows={3}
              defaultValue={(settings.allowed_email_domains || []).join("\n")}
              placeholder="Leave blank to allow all domains&#10;example.com"
              className="w-full rounded-2xl border border-slate-200 px-3.5 py-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Blocked email domains
            </label>
            <textarea
              name="blockedDomains"
              rows={3}
              defaultValue={(settings.blocked_email_domains || []).join("\n")}
              placeholder="spamdomain.com"
              className="w-full rounded-2xl border border-slate-200 px-3.5 py-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
            />
          </div>
        </div>

        {/* Audit reason */}
        <div className="pt-2 border-t border-slate-100">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Reason for change (recorded in Audit Log)
          </label>
          <input
            type="text"
            name="reason"
            placeholder="e.g. Opening beta to Lagos launch group"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
          />
        </div>

        {state?.error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
            {state.error}
          </div>
        )}
        {state?.success && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {state.success}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-6 py-2.5 text-xs font-semibold flex items-center gap-2 disabled:opacity-60 transition"
          >
            {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save sign-up settings
          </button>
        </div>
      </form>
    </div>
  );
}
