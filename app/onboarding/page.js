import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import OnboardingForm from "@/components/OnboardingForm";
import { CenteredCardSkeleton } from "@/components/Skeletons";

export const instant = false;

export const metadata = {
  title: "Onboarding — Twelve",
};

async function OnboardingContent() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/auth/sign-in");
  }

  const { profile, personalSpace } = await ensureProfileAndPersonalSpace(user);
  if (profile.onboarded) {
    redirect(`/spaces/${personalSpace.id}`);
  }

  return (
    <OnboardingForm
      defaultName={profile.displayName || user.name || ""}
      defaultYear={personalSpace.planYear || new Date().getFullYear()}
    />
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<CenteredCardSkeleton />}>
      <OnboardingContent />
    </Suspense>
  );
}
