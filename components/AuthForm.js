"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { sileo } from "sileo";
import { authClient } from "@/lib/auth/client";
import AuthSplitShell from "@/components/AuthSplitShell";
import { TwelveMark } from "@/components/TwelveLogo";
import { COUNTRY_CODES } from "@/lib/constants";
import {
  Mail,
  KeyRound,
  Ticket,
  User,
  Phone,
  Loader2,
  ArrowLeft,
} from "lucide-react";

export default function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") || "/";
  // User login must NEVER redirect into /admin or external URLs
  const nextUrl =
    rawNext.startsWith("/") &&
    !rawNext.startsWith("//") &&
    !rawNext.startsWith("/admin")
      ? rawNext
      : "/";

  const [mode, setMode] = useState("sign-in"); // 'sign-in' | 'sign-up'
  const [step, setStep] = useState("form"); // 'form' | 'otp'
  const [showWaitlist, setShowWaitlist] = useState(false);

  // Live admin-controlled sign-up settings
  const [signupMode, setSignupMode] = useState("invite_only");
  const [waitlistEnabled, setWaitlistEnabled] = useState(true);
  const [configLoaded, setConfigLoaded] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+234");
  const [phone, setPhone] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [otp, setOtp] = useState("");

  // Feedback & cross-flow suggestions
  const [error, setError] = useState("");
  const [suggestAction, setSuggestAction] = useState(null); // 'sign-up' | 'sign-in' | null
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/check-email")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data?.signupMode) setSignupMode(data.signupMode);
        if (typeof data?.waitlistEnabled === "boolean") {
          setWaitlistEnabled(data.waitlistEnabled);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setConfigLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  function switchMode(nextMode) {
    setMode(nextMode);
    setStep("form");
    setShowWaitlist(false);
    setError("");
    setSuggestAction(null);
    setOtp("");
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setError("");
    setSuggestAction(null);
    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    try {
      const checkRes = await fetch("/api/auth/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          email: normalizedEmail,
          inviteCode:
            mode === "sign-up" && signupMode === "invite_only"
              ? inviteCode.trim()
              : undefined,
        }),
      });
      const checkData = await checkRes.json();

      if (!checkData.allowed) {
        const msg = checkData.error || "Unable to continue with this email.";
        setError(msg);
        if (checkData.suggestSignUp) setSuggestAction("sign-up");
        if (checkData.suggestSignIn) setSuggestAction("sign-in");
        sileo.error({ title: "Cannot continue", description: msg });
        setLoading(false);
        return;
      }

      // Send 6-digit verification code to email
      const otpRes = await authClient.emailOtp.sendVerificationOtp({
        email: normalizedEmail,
        type: "sign-in",
      });

      if (otpRes?.error) {
        const msg =
          otpRes.error.message || "Could not send verification code to email.";
        setError(msg);
        sileo.error({ title: "Could not send code", description: msg });
        setLoading(false);
        return;
      }

      setStep("otp");
      sileo.success({
        title: "Verification code sent",
        description: `Check ${normalizedEmail} for your 6-digit code.`,
      });
    } catch (err) {
      const msg = err?.message || "Something went wrong. Please try again.";
      setError(msg);
      sileo.error({ title: "Error", description: msg });
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    try {
      const res = await authClient.signIn.emailOtp({
        email: normalizedEmail,
        otp: otp.trim(),
      });

      if (res?.error) {
        const msg =
          res.error.message || "Invalid or expired verification code.";
        setError(msg);
        sileo.error({ title: "Verification failed", description: msg });
        setLoading(false);
        return;
      }

      // Clear any stale admin session cookie in this browser before entering user app
      await fetch("/api/auth/clear-admin-session", { method: "POST" }).catch(
        () => {}
      );

      if (mode === "sign-up") {
        const cleanPhone = phone.trim().replace(/^0+/, "");
        const fullPhone = cleanPhone ? `${countryCode}${cleanPhone}` : null;

        const completeRes = await fetch("/api/auth/complete-signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: name.trim(),
            phoneNumber: fullPhone,
            inviteCode:
              signupMode === "invite_only" ? inviteCode.trim() : undefined,
          }),
        });

        const completeData = await completeRes.json();
        if (!completeRes.ok || !completeData.ok) {
          const msg =
            completeData?.error || "Could not finish creating your profile.";
          setError(msg);
          sileo.error({ title: "Sign-up issue", description: msg });
          setLoading(false);
          return;
        }

        sileo.success({
          title: "Account created!",
          description: "Welcome to Twelve.",
        });
      } else {
        sileo.success({ title: "Welcome back to Twelve" });
      }

      router.push(nextUrl);
      router.refresh();
    } catch (err) {
      const msg = err?.message || "Verification failed. Please try again.";
      setError(msg);
      sileo.error({ title: "Error", description: msg });
      setLoading(false);
    }
  }

  async function handleResendCode() {
    setError("");
    setLoading(true);
    try {
      const otpRes = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim().toLowerCase(),
        type: "sign-in",
      });
      if (otpRes?.error) {
        const msg = otpRes.error.message || "Could not resend code.";
        setError(msg);
        sileo.error({ title: "Resend failed", description: msg });
      } else {
        sileo.success({
          title: "Code resent",
          description: `A fresh 6-digit code was sent to ${email.trim()}.`,
        });
      }
    } catch (err) {
      setError(err?.message || "Could not resend code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleWaitlistSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not join waitlist.");
        sileo.error({ title: data.error || "Could not join waitlist." });
      } else {
        sileo.success({
          title: "You're on the waitlist!",
          description: data.message,
        });
        setShowWaitlist(false);
      }
    } catch (err) {
      setError(err?.message || "Could not join waitlist.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthSplitShell badge="twelve" variant="user">
      <div className="w-full max-w-[360px] mx-auto">
        {/* Top Mark & Heading */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <TwelveMark size={48} className="shadow-sm" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {step === "otp"
              ? "Check your email"
              : showWaitlist
                ? "Join the waitlist"
                : mode === "sign-in"
                  ? "Welcome home"
                  : "Create your account"}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {step === "otp"
              ? `Enter the 6-digit code sent to ${email}`
              : showWaitlist
                ? "Leave your email and we'll send you a Twelve invite code."
                : mode === "sign-in"
                  ? "Enter your email to receive a 6-digit login code."
                  : "Set up your Twelve account in seconds."}
          </p>
        </div>

        {/* Login / Create Account Pill Switcher */}
        {step === "form" && (
          <div className="grid grid-cols-2 rounded-full bg-slate-100 p-1 mb-5">
            <button
              type="button"
              onClick={() => switchMode("sign-in")}
              className={`py-2 text-xs font-semibold rounded-full transition ${
                mode === "sign-in" && !showWaitlist
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => switchMode("sign-up")}
              className={`py-2 text-xs font-semibold rounded-full transition ${
                mode === "sign-up" || showWaitlist
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Create account
            </button>
          </div>
        )}

        {/* Waitlist Form */}
        {step === "form" && showWaitlist ? (
          <form onSubmit={handleWaitlistSubmit} className="space-y-3.5">
            <div className="relative">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="w-full rounded-full border border-slate-200 bg-white pl-5 pr-11 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
              <Mail className="h-4 w-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {error && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#2038E2] hover:bg-[#2038E2] text-white font-medium py-3 px-5 text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Join waitlist
            </button>

            <button
              type="button"
              onClick={() => {
                setShowWaitlist(false);
                setError("");
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-slate-700 pt-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Create account
            </button>
          </form>
        ) : step === "form" ? (
          /* Step 1: Login OR Create Account Form */
          mode === "sign-up" && configLoaded && signupMode === "closed" ? (
            <div className="rounded-3xl bg-slate-50 border border-slate-200/80 p-5 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-800">
                Sign-ups are currently paused
              </p>
              <p className="text-xs text-slate-500">
                Existing users can still log in anytime.
              </p>
              {waitlistEnabled && (
                <button
                  type="button"
                  onClick={() => setShowWaitlist(true)}
                  className="rounded-full bg-[#2038E2] hover:bg-[#2038E2] text-white px-5 py-2.5 text-xs font-semibold transition"
                >
                  Join the waitlist
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleFormSubmit} className="space-y-3.5">
              {mode === "sign-up" && (
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-full border border-slate-200 bg-white pl-5 pr-11 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  />
                  <User className="h-4 w-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              {/* Email */}
              <div className="relative">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setSuggestAction(null);
                  }}
                  placeholder="Email"
                  className="w-full rounded-full border border-slate-200 bg-white pl-5 pr-11 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />
                <Mail className="h-4 w-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Phone Number with Country Code Picker (Create Account only) */}
              {mode === "sign-up" && (
                <div className="flex items-center rounded-full border border-slate-200 bg-white focus-within:ring-2 focus-within:ring-emerald-700/20 focus-within:border-emerald-700 overflow-hidden">
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="bg-slate-50 border-r border-slate-200 pl-4 pr-2 py-3 text-xs font-medium text-slate-700 focus:outline-none cursor-pointer"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <div className="relative flex-1">
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) =>
                        setPhone(e.target.value.replace(/[^\d\s-]/g, ""))
                      }
                      placeholder="Phone number"
                      className="w-full bg-transparent pl-3.5 pr-10 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    <Phone className="h-4 w-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              )}

              {/* Invite Code (shown automatically when Admin sets invite_only) */}
              {mode === "sign-up" && signupMode === "invite_only" && (
                <div className="space-y-1.5">
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={inviteCode}
                      onChange={(e) =>
                        setInviteCode(e.target.value.toUpperCase())
                      }
                      placeholder="Invite code (e.g. TWELVE-8F3K)"
                      className="w-full rounded-full border border-emerald-300 bg-emerald-50/40 pl-5 pr-11 py-3 text-sm font-mono uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                    />
                    <Ticket className="h-4 w-4 text-emerald-700 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  {waitlistEnabled && (
                    <div className="text-right pr-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowWaitlist(true);
                          setError("");
                        }}
                        className="text-[11px] font-medium text-emerald-700 hover:text-emerald-900"
                      >
                        Don&apos;t have a code? Join the waitlist
                      </button>
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 text-center space-y-2">
                  <div>{error}</div>
                  {suggestAction === "sign-up" && (
                    <button
                      type="button"
                      onClick={() => switchMode("sign-up")}
                      className="inline-block font-semibold text-emerald-800 underline"
                    >
                      Create an account with this email →
                    </button>
                  )}
                  {suggestAction === "sign-in" && (
                    <button
                      type="button"
                      onClick={() => switchMode("sign-in")}
                      className="inline-block font-semibold text-emerald-800 underline"
                    >
                      Switch to Login →
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-[#2038E2] hover:bg-[#2038E2] text-white font-medium py-3 px-5 text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60 mt-1"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "sign-in"
                  ? "Send login code"
                  : "Send verification code"}
              </button>
            </form>
          )
        ) : (
          /* Step 2: 6-Digit Email Verification Code */
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                autoFocus
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="6-digit email code"
                className="w-full rounded-full border border-slate-200 bg-white pl-5 pr-11 py-3 text-sm tracking-[0.22em] font-mono text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
              <KeyRound className="h-4 w-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {error && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || otp.length < 6}
              className="w-full rounded-full bg-[#2038E2] hover:bg-[#2038E2] text-white font-medium py-3 px-5 text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "sign-in" ? "Verify & Login" : "Verify & Complete Sign Up"}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep("form");
                  setOtp("");
                  setError("");
                }}
                className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={handleResendCode}
                disabled={loading}
                className="text-emerald-700 hover:text-emerald-900 font-medium"
              >
                Resend code
              </button>
            </div>
          </form>
        )}
      </div>
    </AuthSplitShell>
  );
}
