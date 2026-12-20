"use client";

import { useTransition } from "react";
import { sileo } from "sileo";
import { acceptGroupInviteAction } from "@/app/actions/members";
import { Loader2, Users, ArrowRight } from "lucide-react";

export default function AcceptInviteCard({ token, groupName, role }) {
  const [isPending, startTransition] = useTransition();

  function handleAccept() {
    startTransition(async () => {
      const res = await acceptGroupInviteAction(token);
      if (res?.error) {
        sileo.error({ title: res.error });
      }
    });
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleAccept}
      className="w-full rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white py-3 px-6 text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Users className="h-4 w-4" />
      )}
      Accept &amp; Join {groupName} ({role})
      {!isPending && <ArrowRight className="h-4 w-4" />}
    </button>
  );
}
