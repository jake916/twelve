import { Suspense } from "react";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { getSessionUser } from "@/lib/auth/server";
import AcceptInviteCard from "@/components/members/AcceptInviteCard";
import TwelveLogo from "@/components/TwelveLogo";
import { Users, AlertTriangle, CheckCircle2, ArrowRight } from "lucide-react";

export const instant = false;

const { invites, spaces, profiles, spaceMembers } = schema;

async function InviteInner({ paramsPromise }) {
  const { token } = await paramsPromise;
  const user = await getSessionUser();

  const db = getAdminDb();
  const [inviteRow] = await db
    .select({
      id: invites.id,
      spaceId: invites.spaceId,
      email: invites.email,
      role: invites.role,
      status: invites.status,
      expiresAt: invites.expiresAt,
      groupName: spaces.name,
      spaceType: spaces.type,
      planYear: spaces.planYear,
      currency: spaces.currency,
      billingMode: spaces.billingMode,
      paidSeats: spaces.paidSeats,
      inviterName: profiles.displayName,
    })
    .from(invites)
    .innerJoin(spaces, eq(invites.spaceId, spaces.id))
    .leftJoin(profiles, eq(invites.createdBy, profiles.id))
    .where(eq(invites.token, token))
    .limit(1);

  const now = new Date();
  const isExpired = inviteRow ? new Date(inviteRow.expiresAt) <= now : false;
  const isValid =
    Boolean(inviteRow) &&
    inviteRow.spaceType === "group" &&
    inviteRow.status === "pending" &&
    !isExpired;

  let alreadyMember = false;
  let currentMemberCount = 0;
  if (isValid) {
    const membersInSpace = await db
      .select({ userId: spaceMembers.userId })
      .from(spaceMembers)
      .where(eq(spaceMembers.spaceId, inviteRow.spaceId));
    currentMemberCount = membersInSpace.length;
    if (user) {
      alreadyMember = membersInSpace.some((m) => m.userId === user.id);
    }
  }

  const seatsFull =
    isValid &&
    inviteRow.billingMode === "admin_pays" &&
    currentMemberCount >= (Number(inviteRow.paidSeats) || 1);

  const nextUrl = encodeURIComponent(`/invite/${token}`);
  const emailMismatch =
    Boolean(isValid && user && inviteRow?.email) &&
    inviteRow.email.trim().toLowerCase() !==
      String(user?.email || "").trim().toLowerCase();

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200/80 shadow-[0_8px_32px_rgba(15,23,42,0.06)] overflow-hidden">
        {/* Brand Crossroads Gradient Top Accent */}
        <div className="h-2.5 w-full bg-crossroads" />

        <div className="p-7 sm:p-8 space-y-6">
          {/* Brand Header */}
          <div className="flex items-center justify-center">
            <TwelveLogo size={42} />
          </div>

          {!isValid ? (
            <div className="text-center space-y-4">
              <div className="h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-xl font-bold text-[#1A1A1A]">
                  Invite link unavailable
                </h1>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {!inviteRow
                    ? "This invite link does not exist."
                    : inviteRow.status === "revoked"
                      ? "This invite link was revoked by a group admin."
                      : inviteRow.status === "accepted"
                        ? "This single-use invite link has already been accepted."
                        : "This invite link has expired. Ask the group owner for a fresh link."}
                </p>
              </div>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-6 py-2.5 text-xs font-semibold transition"
              >
                Go to Twelve
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-5 text-center">
              <div className="h-12 w-12 rounded-2xl bg-[#EBF4FF] text-[#2038E2] flex items-center justify-center mx-auto">
                <Users className="h-6 w-6" />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#FF5A00]">
                  Group Space Invitation
                </p>
                <h1 className="text-2xl font-bold text-[#1A1A1A]">
                  Join {inviteRow.groupName}
                </h1>
                <p className="text-xs text-slate-500 leading-relaxed">
                  <strong className="text-slate-700">
                    {inviteRow.inviterName || "A group admin"}
                  </strong>{" "}
                  invited you to plan and save together in{" "}
                  <strong className="text-slate-700">
                    {inviteRow.groupName}
                  </strong>{" "}
                  ({inviteRow.currency} · {inviteRow.planYear}).
                </p>
              </div>

              {!user ? (
                <div className="space-y-3 pt-2">
                  <div className="rounded-2xl bg-[#FFE6D0]/50 border border-[#FF5A00]/15 p-3.5 text-xs text-slate-700">
                    {inviteRow.email ? (
                      <>
                        This invite is reserved for{" "}
                        <strong className="text-slate-900">
                          {inviteRow.email}
                        </strong>
                        . Sign in or create a Twelve account with that email to
                        join.
                      </>
                    ) : (
                      <>
                        You need a <strong>Twelve account</strong> before
                        joining a group space. Sign in or create your account
                        below and you&apos;ll be brought right back here.
                      </>
                    )}
                  </div>
                  <Link
                    href={`/auth/sign-in?next=${nextUrl}`}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white py-3 px-6 text-sm font-semibold shadow-sm transition"
                  >
                    Sign in to join
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={`/auth/sign-in?mode=sign-up&next=${nextUrl}`}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-[#1A1A1A] py-3 px-6 text-sm font-semibold transition"
                  >
                    Create a Twelve account
                  </Link>
                </div>
              ) : alreadyMember ? (
                <div className="space-y-3 pt-2">
                  <div className="rounded-2xl bg-[#EFFCF6] border border-emerald-200/70 p-3.5 text-xs text-emerald-900 flex items-center justify-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    You&apos;re already a member of{" "}
                    <strong>{inviteRow.groupName}</strong>!
                  </div>
                  <Link
                    href={`/spaces/${inviteRow.spaceId}`}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white py-3 px-6 text-sm font-semibold transition"
                  >
                    Open {inviteRow.groupName}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : emailMismatch ? (
                <div className="space-y-3 pt-2">
                  <div className="rounded-2xl bg-rose-50 border border-rose-200/80 p-4 text-xs text-rose-900 leading-relaxed">
                    This invite was sent specifically to{" "}
                    <strong>{inviteRow.email}</strong>, but you&apos;re
                    currently signed in as <strong>{user.email}</strong>.
                  </div>
                  <Link
                    href={`/auth/sign-in?next=${nextUrl}`}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white py-3 px-6 text-sm font-semibold transition"
                  >
                    Switch account
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 py-2.5 px-6 text-xs font-semibold transition"
                  >
                    Back to my spaces
                  </Link>
                </div>
              ) : (
                <div className="space-y-3 pt-2">
                  <AcceptInviteCard
                    token={token}
                    groupName={inviteRow.groupName}
                    role={inviteRow.role}
                    billingMode={inviteRow.billingMode}
                    seatsFull={seatsFull}
                  />
                  <p className="text-[11px] text-slate-400">
                    Signed in as{" "}
                    <strong className="text-slate-600">{user.email}</strong>
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function InvitePage({ params }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6F7FA] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200/80 p-8 space-y-4">
            <div className="h-9 w-28 mx-auto rounded-full bg-slate-200/75 animate-pulse" />
            <div className="h-12 w-12 mx-auto rounded-2xl bg-slate-200/75 animate-pulse" />
            <div className="h-6 w-48 mx-auto rounded-full bg-slate-200/75 animate-pulse" />
            <div className="h-11 w-full rounded-full bg-slate-200/75 animate-pulse" />
          </div>
        </div>
      }
    >
      <InviteInner paramsPromise={params} />
    </Suspense>
  );
}
