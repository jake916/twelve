"use client";

import { useActionState, useEffect, useState } from "react";
import { sileo } from "sileo";
import {
  checkAdminEmailAction,
  verifyAdmin2FAAction,
} from "@/app/actions/admin";
import AuthSplitShell from "@/components/AuthSplitShell";
import { TwelveMark } from "@/components/TwelveLogo";
import {
  ShieldCheck,
  Mail,
  KeyRound,
  Loader2,
  ArrowLeft,
  Copy,
  Check,
  Smartphone,
} from "lucide-react";

export default function Admin2FAForm({
  nextUrl,
  initialEmail = "",
  invited = false,
}) {
  const [emailState, emailAction, checkingEmail] = useActionState(
    checkAdminEmailAction,
    { step: "email" }
  );
  const [totpState, totpAction, verifyingTotp] = useActionState(
    verifyAdmin2FAAction,
    null
  );
  const [resetToEmail, setResetToEmail] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const isTotpStep = !resetToEmail && emailState?.step === "totp";

  useEffect(() => {
    if (emailState?.error) {
      sileo.error({ title: "Access denied", description: emailState.error });
    } else if (emailState?.step === "totp") {
      if (!emailState.twoFactorEnabled) {
        sileo.info({
          title: "Set up your authenticator app",
          description:
            "Scan the QR code in Google Authenticator, Authy, or 1Password.",
        });
      } else {
        sileo.info({
          title: "Admin verified",
          description: "Enter the 6-digit code from your authenticator app.",
        });
      }
    }
  }, [emailState]);

  useEffect(() => {
    if (totpState?.error) {
      sileo.error({ title: "Invalid code", description: totpState.error });
    }
  }, [totpState]);

  function copySecret(secret) {
    navigator.clipboard.writeText(secret);
    setCopiedSecret(true);
    sileo.success({ title: "Setup key copied" });
    setTimeout(() => setCopiedSecret(false), 1800);
  }

  return (
    <AuthSplitShell badge="twelve admin" variant="admin">
      <div className="w-full max-w-[360px] mx-auto space-y-5">
        <div className="text-center">
          <div className="flex justify-center mb-3">
            <TwelveMark size={48} className="shadow-sm" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isTotpStep && !emailState.twoFactorEnabled
              ? "Set up Authenticator"
              : "Twelve Admin"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isTotpStep
              ? `${emailState.email} · ${emailState.roleLabel}`
              : invited
                ? "You've been invited! Confirm your email to connect your authenticator app."
                : "Enter your admin email to continue with your authenticator app."}
          </p>
        </div>

        {!isTotpStep ? (
          /* Step 1: Verify Admin Email & Privileges */
          <form
            action={(fd) => {
              setResetToEmail(false);
              emailAction(fd);
            }}
            className="space-y-4"
          >
            {invited && (
              <div className="rounded-2xl bg-[#FFE6D0]/45 border border-rose-200/70 px-4 py-3 text-xs text-[#1A1A1A] text-center">
                Welcome to the Twelve team! Click <strong>Continue</strong> to
                link your authenticator app.
              </div>
            )}

            <div className="relative">
              <input
                type="email"
                name="email"
                required
                defaultValue={initialEmail}
                autoComplete="email"
                placeholder="Admin email"
                className="w-full rounded-full border border-slate-200 bg-white pl-5 pr-11 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/20 focus:border-[#1A1A1A]"
              />
              <Mail className="h-4 w-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {emailState?.error && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 text-center">
                {emailState.error}
              </div>
            )}

            <button
              type="submit"
              disabled={checkingEmail}
              className="w-full rounded-full bg-[#1A1A1A] hover:bg-[#2038E2] text-white font-medium py-3 px-5 text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {checkingEmail && <Loader2 className="h-4 w-4 animate-spin" />}
              Continue
            </button>
          </form>
        ) : (
          /* Step 2: First-time Authenticator Setup Prompt OR Regular 6-Digit Code */
          <div className="space-y-4">
            {!emailState.twoFactorEnabled && emailState.totpSecret && (
              <div className="rounded-3xl bg-[#FFE6D0]/45 border border-rose-200/70 p-4 space-y-3 text-xs text-slate-700">
                <div className="flex items-center gap-2 font-semibold text-[#1A1A1A]">
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>First-time login: Add your authenticator app</span>
                </div>
                <p className="leading-relaxed text-[11px] text-slate-600">
                  1. Open <strong>Google Authenticator</strong>,{" "}
                  <strong>Authy</strong>, or <strong>1Password</strong> and scan
                  this QR code (or copy the key below).
                </p>

                {emailState.qrSvg && (
                  <div className="flex justify-center">
                    <div
                      className="h-56 w-56 rounded-2xl bg-white p-2 border border-slate-200 shadow-xs [&>svg]:h-full [&>svg]:w-full"
                      dangerouslySetInnerHTML={{ __html: emailState.qrSvg }}
                    />
                  </div>
                )}

                <div className="flex items-center gap-2 rounded-xl bg-white border border-rose-200/70 px-3 py-2">
                  <span className="font-mono text-[11px] tracking-wider text-slate-900 select-all break-all flex-1">
                    {emailState.totpSecret}
                  </span>
                  <button
                    type="button"
                    onClick={() => copySecret(emailState.totpSecret)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 shrink-0"
                    title="Copy setup key"
                  >
                    {copiedSecret ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <p className="text-[11px] text-slate-600">
                  2. Enter the 6-digit code shown in your app to finish setup.
                </p>
              </div>
            )}

            <form action={totpAction} className="space-y-3.5">
              <input type="hidden" name="email" value={emailState.email} />
              <input type="hidden" name="next" value={nextUrl || "/admin"} />

              <div className="relative">
                <input
                  type="text"
                  name="totpCode"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  autoFocus
                  placeholder="Authenticator 6-digit code"
                  className="w-full rounded-full border border-slate-200 bg-white pl-5 pr-11 py-3 text-sm tracking-[0.22em] font-mono text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/20 focus:border-[#1A1A1A]"
                />
                <KeyRound className="h-4 w-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {totpState?.error && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 text-center">
                  {totpState.error}
                </div>
              )}

              <button
                type="submit"
                disabled={verifyingTotp}
                className="w-full rounded-full bg-[#1A1A1A] hover:bg-[#2038E2] text-white font-medium py-3 px-5 text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {verifyingTotp && <Loader2 className="h-4 w-4 animate-spin" />}
                {emailState.twoFactorEnabled
                  ? "Login"
                  : "Activate 2FA & Enter Dashboard"}
              </button>

              <button
                type="button"
                onClick={() => setResetToEmail(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-slate-700 pt-1 transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Use a different email
              </button>
            </form>
          </div>
        )}

        <p className="text-[11px] text-slate-400 text-center">
          Authenticator app required · Sessions expire after 30 minutes of
          inactivity.
        </p>
      </div>
    </AuthSplitShell>
  );
}
