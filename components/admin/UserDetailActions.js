"use client";

import { useActionState, useEffect, useState } from "react";
import { sileo } from "sileo";
import {
  updateUserStatusAction,
  softDeleteUserAction,
  addAdminNoteAction,
} from "@/app/actions/admin";
import { Loader2, Ban, RotateCcw, Trash2, MessageSquarePlus } from "lucide-react";

export default function UserDetailActions({
  userId,
  displayName,
  userStatus,
  canSuspend,
  canDelete,
  canAddNotes,
}) {
  const [statusState, statusAction, statusPending] = useActionState(
    updateUserStatusAction,
    null
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    softDeleteUserAction,
    null
  );
  const [noteState, noteAction, notePending] = useActionState(
    addAdminNoteAction,
    null
  );
  const [showDelete, setShowDelete] = useState(false);

  useEffect(() => {
    if (statusState?.success) sileo.success({ title: statusState.success });
    else if (statusState?.error) sileo.error({ title: statusState.error });
  }, [statusState]);

  useEffect(() => {
    if (deleteState?.success) sileo.success({ title: deleteState.success });
    else if (deleteState?.error) sileo.error({ title: deleteState.error });
  }, [deleteState]);

  useEffect(() => {
    if (noteState?.success) sileo.success({ title: noteState.success });
    else if (noteState?.error) sileo.error({ title: noteState.error });
  }, [noteState]);

  const isSuspended = userStatus === "suspended";

  return (
    <div className="space-y-5">
      {/* Suspend / Reactivate Card */}
      {canSuspend && userStatus !== "deleted" && (
        <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <h3 className="text-sm font-semibold text-slate-900">
            Account Access
          </h3>
          <p className="text-xs text-slate-500">
            {isSuspended
              ? "Reactivating restores sign-in access with all user data untouched."
              : "Suspending immediately ends active sessions and blocks sign-in."}
          </p>
          <form action={statusAction} className="space-y-3">
            <input type="hidden" name="userId" value={userId} />
            <input
              type="hidden"
              name="status"
              value={isSuspended ? "active" : "suspended"}
            />
            <input
              type="text"
              name="reason"
              required
              placeholder={
                isSuspended
                  ? "Reason for reactivation *"
                  : "Reason for suspension *"
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
            />
            {statusState?.error && (
              <div className="text-xs text-rose-600">{statusState.error}</div>
            )}
            {statusState?.success && (
              <div className="text-xs text-emerald-600">
                {statusState.success}
              </div>
            )}
            <button
              type="submit"
              disabled={statusPending}
              className={`w-full rounded-full py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2 transition disabled:opacity-60 ${
                isSuspended
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-orange-600 hover:bg-orange-700 text-white"
              }`}
            >
              {statusPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isSuspended ? (
                <RotateCcw className="h-3.5 w-3.5" />
              ) : (
                <Ban className="h-3.5 w-3.5" />
              )}
              {isSuspended ? "Reactivate account" : "Suspend account"}
            </button>
          </form>
        </div>
      )}

      {/* Internal Admin Note */}
      {canAddNotes && (
        <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <h3 className="text-sm font-semibold text-slate-900">
            Add Internal Support Note
          </h3>
          <form action={noteAction} className="space-y-3">
            <input type="hidden" name="targetType" value="user" />
            <input type="hidden" name="targetId" value={userId} />
            <textarea
              name="note"
              rows={3}
              required
              placeholder="Visible only to Twelve admins..."
              className="w-full rounded-2xl border border-slate-200 px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
            />
            {noteState?.error && (
              <div className="text-xs text-rose-600">{noteState.error}</div>
            )}
            {noteState?.success && (
              <div className="text-xs text-emerald-600">{noteState.success}</div>
            )}
            <button
              type="submit"
              disabled={notePending}
              className="w-full rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {notePending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <MessageSquarePlus className="h-3.5 w-3.5" />
              )}
              Save note
            </button>
          </form>
        </div>
      )}

      {/* Soft Delete (Super Admin Only) */}
      {canDelete && userStatus !== "deleted" && (
        <div className="bg-white rounded-[24px] border border-rose-200/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-rose-700">
              Delete Account (30-day window)
            </h3>
            <button
              type="button"
              onClick={() => setShowDelete((v) => !v)}
              className="text-xs font-medium text-rose-600 hover:underline"
            >
              {showDelete ? "Hide" : "Open"}
            </button>
          </div>
          {showDelete && (
            <form action={deleteAction} className="space-y-3">
              <input type="hidden" name="userId" value={userId} />
              <input type="hidden" name="expectedName" value={displayName} />
              <p className="text-xs text-slate-500">
                Type <strong>{displayName}</strong> and provide a reason to soft
                delete this account (recoverable for 30 days).
              </p>
              <input
                type="text"
                name="confirmName"
                required
                placeholder={`Type "${displayName}"`}
                className="w-full rounded-xl border border-rose-200 px-3.5 py-2 text-xs"
              />
              <input
                type="text"
                name="reason"
                required
                placeholder="Reason for deletion *"
                className="w-full rounded-xl border border-rose-200 px-3.5 py-2 text-xs"
              />
              {deleteState?.error && (
                <div className="text-xs text-rose-600">{deleteState.error}</div>
              )}
              {deleteState?.success && (
                <div className="text-xs text-emerald-600">
                  {deleteState.success}
                </div>
              )}
              <button
                type="submit"
                disabled={deletePending}
                className="w-full rounded-full bg-rose-600 hover:bg-rose-700 text-white py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {deletePending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Soft delete account
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
