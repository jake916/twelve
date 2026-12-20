import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";
import { AuthSplitSkeleton } from "@/components/Skeletons";

export const metadata = {
  title: "Sign in — Twelve",
};

export default function SignInPage() {
  return (
    <Suspense fallback={<AuthSplitSkeleton />}>
      <AuthForm />
    </Suspense>
  );
}
