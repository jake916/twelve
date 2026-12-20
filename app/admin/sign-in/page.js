import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAdminAuthState } from "@/lib/admin/auth";
import Admin2FAForm from "@/components/admin/Admin2FAForm";
import { AuthSplitSkeleton } from "@/components/Skeletons";

export const instant = false;

export const metadata = {
  title: "Admin Sign In — Twelve",
};

async function AdminSignInInner({ searchParamsPromise }) {
  const searchParams = await searchParamsPromise;
  const nextUrl =
    typeof searchParams?.next === "string" &&
    searchParams.next.startsWith("/admin")
      ? searchParams.next
      : "/admin";
  const initialEmail =
    typeof searchParams?.email === "string" ? searchParams.email : "";
  const invited = searchParams?.invited === "1";

  const state = await getAdminAuthState();
  if (state.status === "ready") {
    redirect(nextUrl);
  }

  return (
    <Admin2FAForm
      nextUrl={nextUrl}
      initialEmail={initialEmail}
      invited={invited}
    />
  );
}

export default function AdminSignInPage({ searchParams }) {
  return (
    <Suspense fallback={<AuthSplitSkeleton />}>
      <AdminSignInInner searchParamsPromise={searchParams} />
    </Suspense>
  );
}
