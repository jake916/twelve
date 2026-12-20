export default function InviteLoading() {
  return (
    <div className="min-h-screen bg-[#F6F7FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200/80 p-8 space-y-4">
        <div className="h-9 w-28 mx-auto rounded-full bg-slate-200/75 animate-pulse" />
        <div className="h-12 w-12 mx-auto rounded-2xl bg-slate-200/75 animate-pulse" />
        <div className="h-6 w-48 mx-auto rounded-full bg-slate-200/75 animate-pulse" />
        <div className="h-11 w-full rounded-full bg-slate-200/75 animate-pulse" />
      </div>
    </div>
  );
}
