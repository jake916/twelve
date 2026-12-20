"use client";

import { useActionState, useState } from "react";
import { completeOnboardingAction } from "@/app/actions/spaces";
import { CURRENCIES } from "@/lib/constants";
import { Users, User, Loader2 } from "lucide-react";

export default function OnboardingForm({ defaultName, defaultYear }) {
  const [state, formAction, isPending] = useActionState(
    completeOnboardingAction,
    null
  );
  const [mode, setMode] = useState("personal");

  const yearOptions = [defaultYear - 1, defaultYear, defaultYear + 1];

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7FA] px-4 py-10">
      <div className="w-full max-w-lg rounded-[28px] border border-slate-200/80 bg-white p-7 sm:p-8 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-full bg-[#1A1A1A] text-white flex items-center justify-center font-bold text-sm">
            12
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#1A1A1A]">
              Welcome to Twelve
            </h1>
            <p className="text-xs text-slate-500">
              Let&apos;s set up your space in less than a minute.
            </p>
          </div>
        </div>

        <form action={formAction} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              What should we call you?
            </label>
            <input
              type="text"
              name="displayName"
              required
              defaultValue={defaultName}
              placeholder="Your name"
              className="w-full rounded-full border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Primary currency
              </label>
              <select
                name="currency"
                defaultValue="NGN"
                className="w-full rounded-full border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Plan year
              </label>
              <select
                name="planYear"
                defaultValue={defaultYear}
                className="w-full rounded-full border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              How do you want to start?
            </label>
            <input type="hidden" name="mode" value={mode} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMode("personal")}
                className={`text-left rounded-2xl border p-4 transition ${
                  mode === "personal"
                    ? "border-[#1A1A1A] bg-slate-50"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <User className="h-5 w-5 text-[#1A1A1A] mb-2" />
                <div className="font-semibold text-sm text-slate-900">
                  Personal only
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Private space just for you. You can add groups anytime.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode("group")}
                className={`text-left rounded-2xl border p-4 transition ${
                  mode === "group"
                    ? "border-[#1A1A1A] bg-slate-50"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <Users className="h-5 w-5 text-[#1A1A1A] mb-2" />
                <div className="font-semibold text-sm text-slate-900">
                  Also create a group
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Shared space for a couple, family, or friends.
                </p>
              </button>
            </div>
          </div>

          {mode === "group" && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Group name
              </label>
              <input
                type="text"
                name="groupName"
                required
                placeholder="e.g. Our Home 2026"
                className="w-full rounded-full border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
              />
            </div>
          )}

          {state?.error && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700">
              {state.error}
            </div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white font-semibold py-3.5 px-5 text-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Finish setup
          </button>
        </form>
      </div>
    </div>
  );
}
