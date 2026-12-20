/**
 * Reusable Twelve Skeleton Loaders
 * Matches the #F6F7FA canvas, white rounded-[24px] bento cards,
 * slim icon rail, and split-screen auth layouts.
 */

export function Bone({ className = "" }) {
  return (
    <div
      className={`animate-pulse bg-slate-200/75 rounded-2xl ${className}`}
      aria-hidden="true"
    />
  );
}

/**
 * Full-page Shell Skeleton (Top Bar + Left Icon Rail + Bento Body)
 */
export function ShellSkeleton() {
  return (
    <div className="min-h-screen bg-[#F6F7FA]">
      {/* Top bar skeleton */}
      <div className="h-16 border-b border-slate-200/70 bg-[#F6F7FA] px-4 sm:px-6 flex items-center justify-between max-w-[1440px] mx-auto">
        <div className="flex items-center gap-3">
          <Bone className="h-9 w-9 rounded-full" />
          <Bone className="h-5 w-20 rounded-full" />
          <Bone className="h-8 w-36 rounded-full hidden sm:block" />
        </div>
        <div className="flex items-center gap-2.5">
          <Bone className="h-9 w-24 rounded-full hidden sm:block" />
          <Bone className="h-9 w-9 rounded-full" />
          <Bone className="h-9 w-9 rounded-full" />
        </div>
      </div>

      {/* Body: Left Rail + Content */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex gap-6">
        <div className="hidden lg:flex flex-col w-14 shrink-0">
          <div className="bg-white rounded-[28px] border border-slate-200/70 p-2 flex flex-col items-center gap-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Bone key={i} className="h-10 w-10 rounded-full" />
            ))}
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <DashboardSkeleton />
        </div>
      </div>
    </div>
  );
}

/**
 * 3-Column Bento Dashboard Skeleton (User Dashboard & Admin Overview)
 */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Bone className="h-3.5 w-44 rounded-full" />
          <Bone className="h-8 w-56 rounded-full" />
        </div>
        <Bone className="h-9 w-48 rounded-full" />
      </div>

      {/* 3-Column Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left tall column */}
        <div className="xl:col-span-3 bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3">
          <div className="flex items-center justify-between mb-2">
            <Bone className="h-5 w-28 rounded-full" />
            <Bone className="h-8 w-8 rounded-full" />
          </div>
          {Array.from({ length: 4 }).map((_, i) => (
            <Bone key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>

        {/* Center 6 cols */}
        <div className="xl:col-span-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 flex flex-col items-center space-y-4">
              <div className="w-full flex justify-between">
                <Bone className="h-5 w-28 rounded-full" />
                <Bone className="h-8 w-8 rounded-full" />
              </div>
              <Bone className="h-36 w-36 rounded-full" />
              <Bone className="h-3.5 w-44 rounded-full" />
            </div>
            <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3">
              <div className="flex justify-between">
                <Bone className="h-5 w-32 rounded-full" />
                <Bone className="h-8 w-8 rounded-full" />
              </div>
              <Bone className="h-20 w-full rounded-2xl" />
              <Bone className="h-20 w-full rounded-2xl" />
            </div>
          </div>

          <div className="bg-white rounded-[24px] border border-slate-200/70 p-6 space-y-4">
            <Bone className="h-5 w-44 rounded-full" />
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex justify-between">
                  <Bone className="h-3 w-32 rounded-full" />
                  <Bone className="h-3 w-20 rounded-full" />
                </div>
                <Bone className="h-2.5 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>

        {/* Right 3 cols */}
        <div className="xl:col-span-3 space-y-5">
          <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3">
            <Bone className="h-5 w-32 rounded-full" />
            <Bone className="h-14 w-full rounded-2xl" />
            <Bone className="h-14 w-full rounded-2xl" />
            <Bone className="h-14 w-full rounded-2xl" />
          </div>
          <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3">
            <Bone className="h-5 w-28 rounded-full" />
            <Bone className="h-14 w-full rounded-2xl" />
            <Bone className="h-14 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Goals List Skeleton
 */
export function GoalsListSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Bone className="h-3.5 w-44 rounded-full" />
          <Bone className="h-8 w-32 rounded-full" />
        </div>
        <div className="flex items-center gap-2.5">
          <Bone className="h-10 w-56 rounded-full" />
          <Bone className="h-10 w-28 rounded-full" />
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-2"
          >
            <Bone className="h-3 w-20 rounded-full" />
            <Bone className="h-7 w-14 rounded-full" />
            <Bone className="h-2.5 w-28 rounded-full" />
          </div>
        ))}
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap justify-between gap-3">
        <Bone className="h-10 w-72 rounded-full" />
        <div className="flex gap-2">
          <Bone className="h-9 w-32 rounded-full" />
          <Bone className="h-9 w-32 rounded-full" />
        </div>
      </div>

      {/* 2-Column Goal Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <Bone className="h-7 w-7 rounded-full shrink-0" />
              <div className="flex-1 space-y-2">
                <Bone className="h-5 w-3/4 rounded-full" />
                <Bone className="h-3 w-full rounded-full" />
              </div>
            </div>
            <div className="flex gap-2 pl-10">
              <Bone className="h-5 w-16 rounded-full" />
              <Bone className="h-5 w-24 rounded-full" />
              <Bone className="h-5 w-20 rounded-full" />
            </div>
            <div className="pt-3 border-t border-slate-100 pl-10 flex items-center justify-between">
              <Bone className="h-3 w-28 rounded-full" />
              <Bone className="h-8 w-24 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Goal Detail + 12-Month Calendar Skeleton
 */
export function GoalDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Bone className="h-8 w-32 rounded-full" />
        <div className="flex gap-2">
          <Bone className="h-8 w-20 rounded-full" />
          <Bone className="h-8 w-20 rounded-full" />
        </div>
      </div>

      {/* Hero Card */}
      <div className="bg-white rounded-[28px] border border-slate-200/70 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4 flex-1">
          <Bone className="h-9 w-9 rounded-full shrink-0" />
          <div className="space-y-3 flex-1">
            <div className="flex gap-2">
              <Bone className="h-5 w-20 rounded-full" />
              <Bone className="h-5 w-24 rounded-full" />
            </div>
            <Bone className="h-8 w-2/3 rounded-full" />
            <Bone className="h-4 w-1/2 rounded-full" />
          </div>
        </div>
        <Bone className="h-28 w-28 rounded-full shrink-0" />
      </div>

      {/* 7 / 5 Bento Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-5">
          <div className="bg-white rounded-[24px] border border-slate-200/70 p-6 space-y-3">
            <Bone className="h-5 w-40 rounded-full" />
            <Bone className="h-2.5 w-full rounded-full" />
            {Array.from({ length: 4 }).map((_, i) => (
              <Bone key={i} className="h-12 w-full rounded-2xl" />
            ))}
          </div>
          <div className="bg-white rounded-[24px] border border-slate-200/70 p-6 space-y-3">
            <div className="flex justify-between">
              <Bone className="h-5 w-48 rounded-full" />
              <Bone className="h-8 w-32 rounded-full" />
            </div>
            <Bone className="h-16 w-full rounded-2xl" />
          </div>
        </div>

        <div className="xl:col-span-5 space-y-5">
          <div className="bg-white rounded-[24px] border border-slate-200/70 p-6 space-y-4">
            <Bone className="h-5 w-40 rounded-full" />
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {Array.from({ length: 12 }).map((_, i) => (
                <Bone key={i} className="h-[72px] w-full rounded-2xl" />
              ))}
            </div>
            <Bone className="h-24 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Table / Settings Page Skeleton (Admin Users, Invite Codes, Audit Log, Settings)
 */
export function TablePageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Bone className="h-3.5 w-48 rounded-full" />
          <Bone className="h-8 w-44 rounded-full" />
        </div>
        <Bone className="h-10 w-36 rounded-full" />
      </div>

      <Bone className="h-10 w-80 rounded-full" />

      <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3">
        <Bone className="h-8 w-full rounded-xl" />
        {Array.from({ length: 6 }).map((_, i) => (
          <Bone key={i} className="h-12 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

/**
 * Full-Width Split Auth Screen Skeleton (/auth/sign-in & /admin/sign-in)
 */
export function AuthSplitSkeleton() {
  return (
    <div className="min-h-screen w-full bg-white p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 items-stretch">
      <div className="flex flex-col justify-center items-center px-6 sm:px-12 py-10">
        <div className="w-full max-w-[340px] space-y-4">
          <Bone className="h-11 w-11 rounded-2xl mx-auto" />
          <Bone className="h-7 w-40 rounded-full mx-auto" />
          <Bone className="h-3.5 w-56 rounded-full mx-auto" />
          <Bone className="h-12 w-full rounded-full mt-6" />
          <Bone className="h-12 w-full rounded-full" />
        </div>
      </div>
      <Bone className="hidden md:block rounded-[28px] min-h-[calc(100vh-2rem)]" />
    </div>
  );
}

/**
 * Centered Card Skeleton (Onboarding)
 */
export function CenteredCardSkeleton() {
  return (
    <div className="min-h-screen bg-[#F6F7FA] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-[28px] border border-slate-200/80 p-8 space-y-5">
        <div className="flex items-center gap-3">
          <Bone className="h-11 w-11 rounded-full" />
          <div className="space-y-2">
            <Bone className="h-5 w-40 rounded-full" />
            <Bone className="h-3 w-52 rounded-full" />
          </div>
        </div>
        <Bone className="h-12 w-full rounded-full" />
        <div className="grid grid-cols-2 gap-4">
          <Bone className="h-12 w-full rounded-full" />
          <Bone className="h-12 w-full rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Bone className="h-24 w-full rounded-2xl" />
          <Bone className="h-24 w-full rounded-2xl" />
        </div>
        <Bone className="h-12 w-full rounded-full" />
      </div>
    </div>
  );
}

/**
 * Year Plan / Calendar Skeleton (Quarter & 12-Month Bento Grid)
 */
export function YearPlanSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Bone className="h-3.5 w-44 rounded-full" />
          <Bone className="h-8 w-44 rounded-full" />
        </div>
        <div className="flex items-center gap-2.5">
          <Bone className="h-10 w-56 rounded-full" />
          <Bone className="h-10 w-28 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <Bone className="h-5 w-24 rounded-full" />
              <Bone className="h-7 w-7 rounded-full" />
            </div>
            <Bone className="h-14 w-full rounded-2xl" />
            <Bone className="h-14 w-full rounded-2xl" />
            <Bone className="h-14 w-full rounded-2xl" />
          </div>
        ))}
      </div>
    </div>
  );
}
