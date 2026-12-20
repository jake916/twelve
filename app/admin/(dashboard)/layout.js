import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import AdminShell from "@/components/admin/AdminShell";
import { ShellSkeleton } from "@/components/Skeletons";

export const instant = false;

export const metadata = {
  title: "Twelve Admin",
};

async function ProtectedAdminLayoutInner({ children }) {
  const admin = await requireAdmin("VIEW_OVERVIEW", "/admin");
  return <AdminShell admin={admin}>{children}</AdminShell>;
}

export default function ProtectedAdminLayout({ children }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <ProtectedAdminLayoutInner>{children}</ProtectedAdminLayoutInner>
    </Suspense>
  );
}
