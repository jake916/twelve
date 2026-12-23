"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import {
  renameAiConversationAction,
  deleteAiConversationAction,
  addAiMemoryAction,
  deleteAiMemoryAction,
  applyAiBlueprintAction,
} from "@/app/actions/ai";
import { createTaskAction } from "@/app/actions/tasks";
import { formatMoney } from "@/lib/constants";
import { TwelveMark } from "@/components/TwelveLogo";
import {
  BusinessProfileStory,
  BusinessProfileSummary,
} from "@/components/ai/BusinessProfileStory";
import AiCreditTopUpModal from "@/components/ai/AiCreditTopUpModal";
import {
  Sparkles,
  X,
  Send,
  Briefcase,
  Brain,
  SquarePen,
  Trash2,
  Loader2,
  Plus,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Check,
  Menu,
  MessageSquare,
  Search,
  ArrowLeft,
  Pencil,
  RotateCcw,
  Target,
  PiggyBank,
  Calendar,
  ArrowUpRight,
  Square,
  Zap,
} from "lucide-react";

const MEMORY_CATEGORIES = [
  { id: "business", label: "Business", cls: "bg-[#EBF4FF] text-[#2038E2]" },
  { id: "pricing", label: "Pricing", cls: "bg-[#FFE6D0] text-[#FF5A00]" },
  { id: "preference", label: "Preference", cls: "bg-slate-100 text-slate-700" },
  { id: "constraint", label: "Constraint", cls: "bg-amber-50 text-amber-800" },
  { id: "win", label: "Win", cls: "bg-emerald-50 text-emerald-700" },
];

const MEMORY_CAT_MAP = Object.fromEntries(
  MEMORY_CATEGORIES.map((c) => [c.id, c])
);

let tempMsgSeq = 0;
function nextTempId(prefix) {
  tempMsgSeq += 1;
  return `${prefix}_${tempMsgSeq}`;
}

function formatShortDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function renderInline(text) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-[#1A1A1A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function parseAiLines(content) {
  const rawLines = String(content || "").split("\n");
  const blocks = [];
  let inNextActions = false;

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) {
      blocks.push({ type: "spacer" });
      continue;
    }
    if (line.startsWith("### ") || line.startsWith("## ")) {
      const heading = line.replace(/^#{2,3}\s+/, "");
      inNextActions = heading.toLowerCase().includes("next action");
      blocks.push({ type: "heading", text: heading });
      continue;
    }
    const bulletMatch = line.match(/^([-*•]|\d+\.)\s+(.*)$/);
    if (bulletMatch) {
      blocks.push({
        type: "bullet",
        text: bulletMatch[2],
        isAction: inNextActions,
      });
      continue;
    }
    blocks.push({ type: "paragraph", text: line });
  }
  return blocks;
}

function parseMessageSegments(content) {
  const raw = String(content || "");
  const segments = [];
  const regex = /```twelve-action\s*([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(raw)) !== null) {
    const before = raw.slice(lastIndex, match.index).trim();
    if (before) segments.push({ type: "text", text: before });
    try {
      const parsed = JSON.parse(match[1].trim());
      if (
        parsed &&
        (parsed.kind === "goal_blueprint" ||
          parsed.kind === "update_goal_blueprint" ||
          parsed.kind === "money_goal" ||
          parsed.kind === "update_money_goal")
      ) {
        segments.push({ type: "action", data: parsed });
      }
    } catch {
      // Ignore malformed JSON block
    }
    lastIndex = match.index + match[0].length;
  }

  let tail = raw.slice(lastIndex);
  // Hide an in-progress streaming ```twelve-action block cleanly as a building shimmer
  const openFenceIdx = tail.indexOf("```twelve-action");
  if (openFenceIdx !== -1) {
    const beforeFence = tail.slice(0, openFenceIdx).trim();
    if (beforeFence) segments.push({ type: "text", text: beforeFence });
    segments.push({ type: "action_loading" });
    tail = "";
  } else if (tail.trim()) {
    segments.push({ type: "text", text: tail.trim() });
  }

  return segments;
}

function AiThinkingDots() {
  return (
    <div
      className="flex items-center gap-1.5 py-1"
      aria-label="Twelve AI is thinking"
    >
      <span
        className="h-2 w-2 rounded-full bg-[#2038E2] animate-bounce"
        style={{ animationDelay: "0ms", animationDuration: "0.9s" }}
      />
      <span
        className="h-2 w-2 rounded-full bg-[#007BFF] animate-bounce"
        style={{ animationDelay: "150ms", animationDuration: "0.9s" }}
      />
      <span
        className="h-2 w-2 rounded-full bg-[#FF5A00] animate-bounce"
        style={{ animationDelay: "300ms", animationDuration: "0.9s" }}
      />
    </div>
  );
}

function AiActionCard({
  action,
  cardKey,
  currency,
  spaceId,
  appliedResult,
  applying,
  onApply,
  onCloseDrawer,
}) {
  const isGoal =
    action.kind === "goal_blueprint" ||
    action.kind === "update_goal_blueprint";
  const isUpdate =
    action.kind === "update_goal_blueprint" ||
    action.kind === "update_money_goal";
  const taskList = Array.isArray(action.tasks) ? action.tasks : [];

  return (
    <div className="mt-3 rounded-2xl bg-white border border-[#2038E2]/20 shadow-[0_4px_18px_rgba(32,56,226,0.06)] p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="h-9 w-9 rounded-xl bg-[#EBF4FF] text-[#2038E2] flex items-center justify-center shrink-0">
            {isGoal ? (
              <Target className="h-4 w-4" />
            ) : (
              <PiggyBank className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#FF5A00]">
              {isUpdate
                ? isGoal
                  ? "Update Existing Goal"
                  : "Update Money Goal"
                : isGoal
                  ? "Goal & Task Blueprint"
                  : "Money Goal Template"}
            </div>
            <div className="text-sm font-bold text-[#1A1A1A] leading-snug">
              {isGoal ? action.title : action.name}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500">
              {isGoal && action.category && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                  {action.category}
                </span>
              )}
              {(action.targetDate || action.deadline) && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  Due {action.targetDate || action.deadline}
                </span>
              )}
            </div>
          </div>
        </div>

        {(action.targetAmount || action.moneyGoal?.targetAmount) && (
          <div className="text-right shrink-0">
            <div className="text-[10px] text-slate-400">Target</div>
            <div className="text-sm font-bold text-[#2038E2] tabular-nums">
              {formatMoney(
                action.targetAmount || action.moneyGoal?.targetAmount,
                currency
              )}
            </div>
          </div>
        )}
      </div>

      {isGoal && taskList.length > 0 && (
        <div className="rounded-xl bg-[#F6F7FA] p-3 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {isUpdate ? "Updated Task Checklist" : "Included Task Checklist"} ({taskList.length})
          </div>
          {taskList.map((t, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-2 text-xs text-slate-700"
            >
              <span className="truncate">• {t.title}</span>
              {t.dueDate && (
                <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                  {t.dueDate}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {appliedResult ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              {appliedResult.updated
                ? "Existing goal updated!"
                : "Added to your workspace!"}
            </span>
            <Link
              href={
                appliedResult.goalId
                  ? `/spaces/${spaceId}/goals/${appliedResult.goalId}`
                  : `/spaces/${spaceId}/money`
              }
              onClick={onCloseDrawer}
              className="inline-flex items-center gap-1 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-3.5 py-1.5 text-xs font-semibold transition"
            >
              {appliedResult.goalId ? "View Goal" : "Open Money Planner"}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </>
        ) : (
          <button
            type="button"
            disabled={applying}
            onClick={() => onApply(cardKey, action)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-2 text-xs font-semibold shadow-2xs transition disabled:opacity-60"
          >
            {applying ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isUpdate ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {isUpdate
              ? isGoal
                ? "Update Existing Goal"
                : "Update Money Goal"
              : isGoal
                ? `Apply Blueprint (${taskList.length} task${taskList.length === 1 ? "" : "s"})`
                : "Add Money Goal to Twelve"}
          </button>
        )}
      </div>
    </div>
  );
}

function FormattedAiMessage({
  content,
  msgId,
  currency,
  spaceId,
  onAddTask,
  addedTasks,
  appliedCards,
  applyingCardKey,
  onApplyCard,
  onCloseDrawer,
}) {
  const segments = parseMessageSegments(content);

  return (
    <div className="space-y-2 text-sm leading-relaxed text-slate-700">
      {segments.map((seg, sIdx) => {
        if (seg.type === "action_loading") {
          return (
            <div
              key={`al_${sIdx}`}
              className="mt-3 rounded-2xl bg-white border border-slate-200/80 p-4 space-y-2.5 animate-pulse"
            >
              <div className="h-3 w-32 rounded-full bg-slate-200/80" />
              <div className="h-4 w-48 rounded-full bg-slate-200/80" />
              <div className="h-9 w-40 rounded-full bg-slate-200/80" />
            </div>
          );
        }

        if (seg.type === "action") {
          const cardKey = `${msgId}_card_${sIdx}`;
          return (
            <AiActionCard
              key={cardKey}
              action={seg.data}
              cardKey={cardKey}
              currency={currency}
              spaceId={spaceId}
              appliedResult={appliedCards[cardKey]}
              applying={applyingCardKey === cardKey}
              onApply={onApplyCard}
              onCloseDrawer={onCloseDrawer}
            />
          );
        }

        const blocks = parseAiLines(seg.text);
        return (
          <div key={`txt_${sIdx}`} className="space-y-2">
            {blocks.map((block, idx) => {
              if (block.type === "spacer")
                return <div key={idx} className="h-1" />;

              if (block.type === "heading") {
                return (
                  <h4
                    key={idx}
                    className="text-xs font-bold uppercase tracking-wider text-[#2038E2] pt-2.5 first:pt-0"
                  >
                    {renderInline(block.text)}
                  </h4>
                );
              }

              if (block.type === "bullet") {
                const cleanTaskTitle = block.text
                  .replace(/\*\*/g, "")
                  .replace(/^\s*[-•]\s*/, "")
                  .slice(0, 120);
                const alreadyAdded = addedTasks.has(cleanTaskTitle);

                return (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-3 pl-1"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#2038E2] shrink-0" />
                      <span className="min-w-0">
                        {renderInline(block.text)}
                      </span>
                    </div>
                    {block.isAction && onAddTask && (
                      <button
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => onAddTask(cleanTaskTitle)}
                        className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                          alreadyAdded
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-[#EBF4FF] hover:bg-[#2038E2] text-[#2038E2] hover:text-white"
                        }`}
                      >
                        {alreadyAdded ? (
                          <>
                            <Check className="h-3 w-3" />
                            Added
                          </>
                        ) : (
                          <>
                            <Plus className="h-3 w-3" />
                            Task
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              }

              return <p key={idx}>{renderInline(block.text)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function AiCoachWidget({ space }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("chat"); // 'chat' | 'profile' | 'memory'
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Data state
  const [loadingInit, setLoadingInit] = useState(false);
  const [loadingConvId, setLoadingConvId] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [convSearch, setConvSearch] = useState("");
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [memories, setMemories] = useState([]);
  const [snapshot, setSnapshot] = useState(null);
  const [aiCredits, setAiCredits] = useState(null);
  const [topUpOpen, setTopUpOpen] = useState(false);

  // Composer, inline edit, rename & applied action cards state
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [addedTasks, setAddedTasks] = useState(() => new Set());
  const [appliedCards, setAppliedCards] = useState({});
  const [applyingCardKey, setApplyingCardKey] = useState(null);
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editingMsgText, setEditingMsgText] = useState("");
  const [renamingConvId, setRenamingConvId] = useState(null);
  const [renamingConvTitle, setRenamingConvTitle] = useState("");

  // Manual memory composer
  const [newMemoryFact, setNewMemoryFact] = useState("");
  const [newMemoryCat, setNewMemoryCat] = useState("business");

  // Full-screen Spotify Wrapped Business Profile Story overlay state
  const [storyOpen, setStoryOpen] = useState(false);
  const [storyFresh, setStoryFresh] = useState(false);

  const messagesEndRef = useRef(null);
  const loadedSpaceRef = useRef(null);
  const abortControllerRef = useRef(null);

  async function refreshWorkspaceData(silent = false) {
    if (!silent) setLoadingInit(true);
    try {
      const res = await fetch(
        `/api/ai/conversations?spaceId=${encodeURIComponent(space.id)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      setConversations(data.conversations || []);
      setMemories(data.memories || []);
      setSnapshot(data.snapshot || null);
      if (typeof data.aiCredits === "number") {
        setAiCredits(data.aiCredits);
      }
    } catch {
      // Ignore transient errors
    } finally {
      if (!silent) setLoadingInit(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    if (loadedSpaceRef.current === space.id && snapshot) return;
    loadedSpaceRef.current = space.id;
    refreshWorkspaceData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, space.id]);

  // Allow Dashboard banner, Sidebar button, or any page to open Twelve AI or its Setup Story directly
  useEffect(() => {
    const onOpenAi = (e) => {
      const mode = e?.detail?.mode || "chat";
      setOpen(true);
      if (mode === "story") {
        setStoryFresh(false);
        setStoryOpen(true);
      } else {
        setView("chat");
      }
    };
    window.addEventListener("twelve:open-ai", onOpenAi);
    return () => window.removeEventListener("twelve:open-ai", onOpenAi);
  }, []);

  useEffect(() => {
    if (open && view === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, view]);

  useEffect(() => {
    if (!open || storyOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        if (renamingConvId) {
          setRenamingConvId(null);
          setRenamingConvTitle("");
        } else if (editingMsgId) {
          setEditingMsgId(null);
          setEditingMsgText("");
        } else {
          setOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, storyOpen, editingMsgId, renamingConvId]);

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) =>
      String(c.title || "").toLowerCase().includes(q)
    );
  }, [conversations, convSearch]);

  const activeConversation = conversations.find((c) => c.id === activeConvId);

  async function selectConversation(conv) {
    if (loadingConvId || streaming) return;
    setLoadingConvId(conv.id);
    setActiveConvId(conv.id);
    setView("chat");
    setMobileSidebarOpen(false);
    setMessages([]);
    try {
      const res = await fetch(
        `/api/ai/conversations?spaceId=${encodeURIComponent(space.id)}&conversationId=${encodeURIComponent(conv.id)}`
      );
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      }
    } catch {
      sileo.error({ title: "Could not load conversation" });
    } finally {
      setLoadingConvId(null);
    }
  }

  function startNewChat() {
    if (loadingConvId || streaming) return;
    setActiveConvId(null);
    setMessages([]);
    setView("chat");
    setMobileSidebarOpen(false);
  }

  async function handleApplyActionCard(cardKey, actionData) {
    if (applyingCardKey) return;
    setApplyingCardKey(cardKey);
    try {
      const res = await applyAiBlueprintAction(space.id, actionData);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        setAppliedCards((prev) => ({ ...prev, [cardKey]: res }));
        sileo.success({
          title: res.updated
            ? res.kind === "goal_blueprint"
              ? "Existing Goal updated!"
              : "Money Goal updated!"
            : res.kind === "goal_blueprint"
              ? "Goal Blueprint added!"
              : "Money Goal added!",
          description: res.updated
            ? "Your goal, deadline, and linked items have been updated in place."
            : res.kind === "goal_blueprint"
              ? `Created goal${res.moneyGoalId ? ", linked money goal," : ""} and ${res.tasksCreated} task${res.tasksCreated === 1 ? "" : "s"}.`
              : "Synced with your Money Planner.",
        });
        refreshWorkspaceData(true);
      }
    } finally {
      setApplyingCardKey(null);
    }
  }

  function startRenameConversation(e, conv) {
    e.stopPropagation();
    setRenamingConvId(conv.id);
    setRenamingConvTitle(conv.title || "");
  }

  async function commitRenameConversation(convId) {
    const clean = renamingConvTitle.trim();
    setRenamingConvId(null);
    setRenamingConvTitle("");
    if (!clean) return;
    const current = conversations.find((c) => c.id === convId);
    if (current && current.title === clean) return;

    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, title: clean } : c))
    );
    const res = await renameAiConversationAction(space.id, convId, clean);
    if (res?.error) {
      if (current) {
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, title: current.title } : c))
        );
      }
      sileo.error({ title: res.error });
    } else {
      sileo.success({ title: "Chat renamed" });
    }
  }

  function handleStopStreaming() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setStreaming(false);
    setMessages((prev) => {
      if (
        prev.length > 0 &&
        prev[prev.length - 1].role === "assistant" &&
        !String(prev[prev.length - 1].content || "").trim()
      ) {
        return prev.slice(0, -1);
      }
      return prev;
    });
  }

  async function handleDeleteConversation(e, convId) {
    e.stopPropagation();
    const res = await deleteAiConversationAction(space.id, convId);
    if (res?.error) {
      sileo.error({ title: res.error });
      return;
    }
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    if (activeConvId === convId) {
      setActiveConvId(null);
      setMessages([]);
    }
    sileo.success({ title: "Conversation deleted" });
  }

  const bp = snapshot?.businessProfile || {};
  const savedProfileStep = Number(bp.setupStep) || 0;
  const isProfileCompleted = Boolean(
    bp.setupCompleted ||
      (savedProfileStep === 0 &&
        (bp.whatYouSell || bp.pricingModel || bp.growthGoal))
  );
  const profileProgressPct =
    !isProfileCompleted && savedProfileStep > 0
      ? Math.min(95, Math.max(12, Math.round((savedProfileStep / 8) * 100)))
      : 0;

  function handleProfileUpdated(nextProfile) {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            businessProfile: nextProfile,
            hasBusinessProfile: Boolean(
              nextProfile.whatYouSell ||
                nextProfile.pricingModel ||
                nextProfile.earnerType ||
                nextProfile.growthGoal
            ),
          }
        : prev
    );
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("twelve:ai-profile-updated", { detail: nextProfile })
      );
    }
  }

  function openBusinessProfile() {
    setMobileSidebarOpen(false);
    if (isProfileCompleted) {
      setView("profile");
    } else {
      setStoryFresh(false);
      setStoryOpen(true);
    }
  }

  function handleAddManualMemory(e) {
    e.preventDefault();
    if (!newMemoryFact.trim()) return;
    startTransition(async () => {
      const res = await addAiMemoryAction(space.id, {
        category: newMemoryCat,
        fact: newMemoryFact,
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else if (res?.memory) {
        setMemories((prev) => [res.memory, ...prev]);
        setNewMemoryFact("");
        sileo.success({ title: "Added to AI memory!" });
      }
    });
  }

  async function handleDeleteMemory(memoryId) {
    const res = await deleteAiMemoryAction(space.id, memoryId);
    if (res?.error) {
      sileo.error({ title: res.error });
    } else {
      setMemories((prev) => prev.filter((m) => m.id !== memoryId));
      sileo.success({ title: "Memory removed" });
    }
  }

  async function handleAddTaskFromAi(taskTitle) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const res = await createTaskAction(space.id, {
      title: taskTitle,
      dueDate: todayStr,
      priority: 2,
    });
    if (res?.error) {
      sileo.error({ title: res.error });
    } else {
      setAddedTasks((prev) => new Set(prev).add(taskTitle));
      sileo.success({
        title: "Added to Tasks!",
        description: taskTitle,
      });
    }
  }

  async function streamAiResponse({
    payload,
    tempUserId = null,
    tempAiId,
    fallbackTitle,
    prevMemCount,
  }) {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        if (res.status === 402 || errData.code === "OUT_OF_CREDITS") {
          setAiCredits(0);
          setTopUpOpen(true);
          setMessages((prev) => prev.filter((m) => m.id !== tempAiId));
          sileo.info({
            title: "You're out of AI credits",
            description: "Top up from ₦1,000 for 100 messages to keep chatting.",
          });
          return;
        }
        const errMsg = errData.error || "Could not reach Twelve AI.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAiId
              ? { ...m, content: `*(Error: ${errMsg})*`, isError: true }
              : m
          )
        );
        sileo.error({ title: errMsg });
        return;
      }

      const returnedConvId = res.headers.get("X-Conversation-Id");
      const returnedUserMsgId = res.headers.get("X-User-Message-Id");
      const returnedTitle = decodeURIComponent(
        res.headers.get("X-Conversation-Title") || fallbackTitle || "New chat"
      );

      if (tempUserId && returnedUserMsgId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempUserId ? { ...m, id: returnedUserMsgId } : m
          )
        );
      }

      const finalConvId = returnedConvId || activeConvId;
      if (returnedConvId && returnedConvId !== activeConvId) {
        setActiveConvId(returnedConvId);
        setConversations((prev) => [
          {
            id: returnedConvId,
            title: returnedTitle,
            updatedAt: new Date().toISOString(),
          },
          ...prev.filter((c) => c.id !== returnedConvId),
        ]);
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          accumulated += decoder.decode(value, { stream: true });
          const current = accumulated;
          const hasErr = current.trim().startsWith("*(Error:");
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAiId ? { ...m, content: current, isError: hasErr } : m
            )
          );
        }
      }

      // Refresh real DB message IDs (so newly sent messages can be edited cleanly) & check new memories
      if (finalConvId && !accumulated.trim().startsWith("*(Error:")) {
        const [msgRes, convRes] = await Promise.all([
          fetch(
            `/api/ai/conversations?spaceId=${encodeURIComponent(space.id)}&conversationId=${encodeURIComponent(finalConvId)}`
          ),
          fetch(
            `/api/ai/conversations?spaceId=${encodeURIComponent(space.id)}`
          ),
        ]);
        if (msgRes.ok) {
          const msgData = await msgRes.json();
          if (Array.isArray(msgData.messages) && msgData.messages.length > 0) {
            setMessages(msgData.messages);
          }
        }
        if (convRes.ok) {
          const fresh = await convRes.json();
          const freshMems = fresh.memories || [];
          setMemories(freshMems);
          if (typeof fresh.aiCredits === "number") {
            setAiCredits(fresh.aiCredits);
          }
          if (freshMems.length > prevMemCount) {
            sileo.info({
              title: "AI Memory updated",
              description: "Twelve AI remembered a new detail about your business.",
            });
          }
        }
      }
    } catch (err) {
      if (err?.name === "AbortError") {
        // User intentionally stopped generation; keep any partial text cleanly
        return;
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempAiId
            ? {
                ...m,
                content: "*(Error: Network error — please retry.)*",
                isError: true,
              }
            : m
        )
      );
      sileo.error({ title: "Network error — please try again." });
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setStreaming(false);
    }
  }

  async function sendMessage(overrideText = null) {
    const text = String(overrideText ?? input).trim();
    if (!text || streaming) return;

    setInput("");
    setEditingMsgId(null);
    setView("chat");
    setStreaming(true);

    const tempUserId = nextTempId("u");
    const tempAiId = nextTempId("a");
    setMessages((prev) => [
      ...prev,
      { id: tempUserId, role: "user", content: text },
      { id: tempAiId, role: "assistant", content: "" },
    ]);

    await streamAiResponse({
      payload: {
        spaceId: space.id,
        conversationId: activeConvId,
        message: text,
      },
      tempUserId,
      tempAiId,
      fallbackTitle: text.slice(0, 50),
      prevMemCount: memories.length,
    });
  }

  async function handleRetryLast() {
    if (streaming) return;
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;

    setStreaming(true);
    const tempAiId = nextTempId("a");

    // Replace trailing assistant message (or append fresh placeholder)
    setMessages((prev) => {
      const copy = [...prev];
      if (copy.length > 0 && copy[copy.length - 1].role === "assistant") {
        copy[copy.length - 1] = { id: tempAiId, role: "assistant", content: "" };
      } else {
        copy.push({ id: tempAiId, role: "assistant", content: "" });
      }
      return copy;
    });

    await streamAiResponse({
      payload: {
        spaceId: space.id,
        conversationId: activeConvId,
        message: lastUser.content,
        retry: Boolean(activeConvId),
      },
      tempAiId,
      fallbackTitle: lastUser.content.slice(0, 50),
      prevMemCount: memories.length,
    });
  }

  async function handleRetryUserMessage(msgIndex, msg) {
    if (streaming || !msg?.content) return;
    setEditingMsgId(null);
    setEditingMsgText("");
    setStreaming(true);

    const tempUserId = nextTempId("u");
    const tempAiId = nextTempId("a");
    const isRealUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        String(msg.id || "")
      );

    // Truncate everything after this user message and regenerate from here
    setMessages((prev) => [
      ...prev.slice(0, msgIndex),
      { id: tempUserId, role: "user", content: msg.content },
      { id: tempAiId, role: "assistant", content: "" },
    ]);

    await streamAiResponse({
      payload: {
        spaceId: space.id,
        conversationId: activeConvId,
        message: msg.content,
        ...(isRealUuid
          ? { editMessageId: msg.id }
          : { retry: Boolean(activeConvId) }),
      },
      tempUserId,
      tempAiId,
      fallbackTitle: msg.content.slice(0, 50),
      prevMemCount: memories.length,
    });
  }

  async function handleSaveEditMessage(msgIndex, msgId) {
    const updatedText = editingMsgText.trim();
    if (!updatedText || streaming) return;

    setEditingMsgId(null);
    setEditingMsgText("");
    setStreaming(true);

    const tempUserId = nextTempId("u");
    const tempAiId = nextTempId("a");
    const isRealUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        String(msgId || "")
      );

    // Truncate local messages from the edited message onward and add fresh placeholder
    setMessages((prev) => [
      ...prev.slice(0, msgIndex),
      { id: tempUserId, role: "user", content: updatedText },
      { id: tempAiId, role: "assistant", content: "" },
    ]);

    await streamAiResponse({
      payload: {
        spaceId: space.id,
        conversationId: activeConvId,
        message: updatedText,
        editMessageId: isRealUuid ? msgId : undefined,
      },
      tempUserId,
      tempAiId,
      fallbackTitle: updatedText.slice(0, 50),
      prevMemCount: memories.length,
    });
  }

  const currency = snapshot?.currency || space.currency || "NGN";
  const starterPrompts = [
    {
      title: snapshot?.hasShortfall
        ? `Close my ${formatMoney(snapshot.shortfallAmount, currency)}/mo gap`
        : "Model how to grow my monthly income",
      prompt: snapshot?.hasShortfall
        ? `My Money Goals currently have a monthly shortfall of ${formatMoney(snapshot.shortfallAmount, currency)}. Based on my business and current numbers, draw out a realistic income-growth & pricing plan to close this gap.`
        : "Based on my business profile and goals, suggest 3 concrete ways I can grow my monthly income and reach my goals faster.",
    },
    {
      title: "Review my pricing & offers",
      prompt:
        "Audit how I currently make money and price my work. Suggest higher-value packages, retainers, or pricing adjustments with clear monthly revenue math.",
    },
    {
      title: "Audit my monthly budget",
      prompt:
        "Audit my current monthly income, Funds Allocator split, and named fixed expenses. Tell me what looks healthy and where I can optimize.",
    },
    {
      title: "Turn my top goal into a 90-day plan",
      prompt:
        "Look at my top priority goal and open tasks, and build a focused 90-day execution & revenue plan with weekly actions.",
    },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F6F7FA] border-r border-slate-200/80">
      {/* Top Brand + New Chat */}
      <div className="p-4 space-y-3 border-b border-slate-200/70">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <TwelveMark size={30} />
            <div>
              <div className="text-sm font-bold text-[#1A1A1A] leading-none">
                Twelve AI
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Growth &amp; Money Coach
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="lg:hidden h-8 w-8 rounded-full hover:bg-slate-200/70 flex items-center justify-center text-slate-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          disabled={Boolean(loadingConvId) || streaming}
          onClick={startNewChat}
          className="w-full rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white py-2.5 px-4 text-xs font-semibold shadow-2xs transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <SquarePen className="h-3.5 w-3.5" />
          New Chat
        </button>

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={convSearch}
            onChange={(e) => setConvSearch(e.target.value)}
            placeholder="Search chats..."
            className="w-full rounded-full bg-white border border-slate-200/80 pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2038E2]/15"
          />
        </div>
      </div>

      {/* Saved Conversations List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Conversations ({filteredConversations.length})
        </div>

        {filteredConversations.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-400">
            {convSearch ? "No matching chats" : "No saved chats yet"}
          </div>
        ) : (
          filteredConversations.map((c) => {
            const active = view === "chat" && activeConvId === c.id;
            const isLoadingThis = loadingConvId === c.id;
            const isLocked = Boolean(loadingConvId) || streaming;
            const isRenaming = renamingConvId === c.id;

            if (isRenaming) {
              return (
                <div
                  key={c.id}
                  onClick={(e) => e.stopPropagation()}
                  className="rounded-2xl px-2.5 py-2 bg-white border border-[#2038E2] shadow-2xs flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    autoFocus
                    value={renamingConvTitle}
                    onChange={(e) => setRenamingConvTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitRenameConversation(c.id);
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        setRenamingConvId(null);
                        setRenamingConvTitle("");
                      }
                    }}
                    className="flex-1 min-w-0 text-xs font-semibold text-[#1A1A1A] bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => commitRenameConversation(c.id)}
                    title="Save title"
                    className="h-6 w-6 rounded-full bg-[#2038E2] text-white flex items-center justify-center shrink-0"
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingConvId(null);
                      setRenamingConvTitle("");
                    }}
                    title="Cancel"
                    className="h-6 w-6 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            }

            return (
              <div
                key={c.id}
                onClick={() => {
                  if (!isLocked) selectConversation(c);
                }}
                aria-disabled={isLocked}
                className={`group rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 transition ${
                  isLocked && !isLoadingThis
                    ? "opacity-50 pointer-events-none"
                    : "cursor-pointer"
                } ${
                  active
                    ? "bg-white text-[#1A1A1A] shadow-2xs border border-slate-200/80"
                    : "text-slate-600 hover:bg-white/70 hover:text-[#1A1A1A]"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {isLoadingThis ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#2038E2]" />
                  ) : (
                    <MessageSquare
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-[#2038E2]" : "text-slate-400"
                      }`}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {c.title}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {isLoadingThis ? "Loading…" : formatShortDate(c.updatedAt)}
                    </div>
                  </div>
                </div>
                {!isLocked && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => startRenameConversation(e, c)}
                      title="Rename chat"
                      className="h-6 w-6 rounded-full opacity-60 sm:opacity-0 group-hover:opacity-100 hover:bg-[#EBF4FF] text-slate-400 hover:text-[#2038E2] flex items-center justify-center transition"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteConversation(e, c.id)}
                      title="Delete chat"
                      className="h-6 w-6 rounded-full opacity-60 sm:opacity-0 group-hover:opacity-100 hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Settings & Memory Shortcuts */}
      <div className="p-3 border-t border-slate-200/70 space-y-1">
        <button
          type="button"
          onClick={openBusinessProfile}
          className={`w-full flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold transition ${
            view === "profile"
              ? "bg-[#2038E2] text-white"
              : "text-slate-700 hover:bg-white"
          }`}
        >
          <span className="flex items-center gap-2">
            <Briefcase className="h-3.5 w-3.5" />
            My Business Profile
          </span>
          {isProfileCompleted ? (
            <span
              className={`h-2 w-2 rounded-full ${
                view === "profile" ? "bg-emerald-300" : "bg-emerald-500"
              }`}
            />
          ) : profileProgressPct > 0 ? (
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                view === "profile"
                  ? "bg-white/20 text-white"
                  : "bg-[#FFE6D0] text-[#FF5A00]"
              }`}
            >
              {profileProgressPct}%
            </span>
          ) : (
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                view === "profile"
                  ? "bg-white/20 text-white"
                  : "bg-[#FFE6D0] text-[#FF5A00]"
              }`}
            >
              Set up
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setView("memory");
            setMobileSidebarOpen(false);
          }}
          className={`w-full flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold transition ${
            view === "memory"
              ? "bg-[#2038E2] text-white"
              : "text-slate-700 hover:bg-white"
          }`}
        >
          <span className="flex items-center gap-2">
            <Brain className="h-3.5 w-3.5" />
            AI Memory
          </span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              view === "memory"
                ? "bg-white/20 text-white"
                : "bg-slate-200/80 text-slate-700"
            }`}
          >
            {memories.length}
          </span>
        </button>

        {/* Personal AI Credits Balance Card */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3 flex items-center justify-between gap-2 mb-1">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              AI Credits
            </div>
            <div className="text-sm font-bold text-[#1A1A1A] inline-flex items-center gap-1 tabular-nums">
              <Zap className="h-3.5 w-3.5 text-[#FF5A00]" />
              {aiCredits === null ? "—" : aiCredits}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTopUpOpen(true)}
            className="rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-3 py-1.5 text-[11px] font-semibold transition shrink-0"
          >
            Top up
          </button>
        </div>

        <button
          type="button"
          onClick={() => setOpen(false)}
          className="w-full flex items-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold text-slate-500 hover:text-[#1A1A1A] hover:bg-white transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {space.name}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Floating AI Coach Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Twelve AI Coach"
        className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 group inline-flex items-center gap-2 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-3 shadow-[0_10px_30px_rgba(32,56,226,0.35)] hover:shadow-[0_14px_36px_rgba(32,56,226,0.45)] transition-all active:scale-95"
      >
        <span className="relative flex items-center justify-center">
          <Sparkles className="h-4.5 w-4.5" />
          {snapshot?.hasShortfall && (
            <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#FF5A00] ring-2 ring-[#2038E2]" />
          )}
        </span>
        <span className="hidden sm:inline text-xs font-semibold tracking-tight">
          Twelve AI
        </span>
      </button>

      {/* Full-Screen Twelve AI Workspace */}
      {open && (
        <div className="fixed inset-0 z-50 bg-white flex flex-col">
          {/* Top Crossroads Accent Strip */}
          <div className="h-1 w-full bg-crossroads shrink-0" />

          <div className="flex-1 flex min-h-0 relative">
            {/* Desktop Left Sidebar */}
            <aside className="hidden lg:block w-72 shrink-0 h-full">
              {sidebarContent}
            </aside>

            {/* Mobile Slide-Out Sidebar */}
            {mobileSidebarOpen && (
              <div className="fixed inset-0 z-50 lg:hidden flex">
                <div
                  className="fixed inset-0 bg-[#1A1A1A]/40 backdrop-blur-[2px]"
                  onClick={() => setMobileSidebarOpen(false)}
                />
                <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
                  {sidebarContent}
                </div>
              </div>
            )}

            {/* Main Right Workspace */}
            <div className="flex-1 flex flex-col min-w-0 bg-white">
              {/* Top Header Bar */}
              <header className="h-14 px-4 sm:px-6 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileSidebarOpen(true)}
                    aria-label="Open conversations"
                    className="lg:hidden h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200/80 flex items-center justify-center text-slate-700 shrink-0"
                  >
                    <Menu className="h-4 w-4" />
                  </button>
                  <div className="min-w-0 flex items-center gap-1.5">
                    {view === "chat" &&
                    activeConversation &&
                    renamingConvId === activeConversation.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={renamingConvTitle}
                          onChange={(e) => setRenamingConvTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              commitRenameConversation(activeConversation.id);
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              setRenamingConvId(null);
                              setRenamingConvTitle("");
                            }
                          }}
                          className="rounded-full border border-[#2038E2] bg-white px-3 py-1 text-xs font-bold text-[#1A1A1A] focus:outline-none w-48 sm:w-64"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            commitRenameConversation(activeConversation.id)
                          }
                          title="Save title"
                          className="h-7 w-7 rounded-full bg-[#2038E2] text-white flex items-center justify-center shrink-0"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingConvId(null);
                            setRenamingConvTitle("");
                          }}
                          title="Cancel"
                          className="h-7 w-7 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <h2 className="text-sm font-bold text-[#1A1A1A] truncate">
                          {view === "profile"
                            ? "My Business & Income Profile"
                            : view === "memory"
                              ? "AI Memory"
                              : activeConversation?.title || "New Strategy Chat"}
                        </h2>
                        {view === "chat" && activeConversation && !streaming && (
                          <button
                            type="button"
                            onClick={(e) =>
                              startRenameConversation(e, activeConversation)
                            }
                            title="Rename conversation"
                            className="h-7 w-7 rounded-full hover:bg-slate-100 text-slate-400 hover:text-[#2038E2] flex items-center justify-center transition shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {snapshot && snapshot.monthlyIncome > 0 && (
                    <span
                      className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                        snapshot.hasShortfall
                          ? "bg-[#FFE6D0] text-[#FF5A00]"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {snapshot.hasShortfall ? (
                        <>
                          <AlertTriangle className="h-3 w-3" />
                          Gap: {formatMoney(snapshot.shortfallAmount, currency)}/mo
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          Surplus: {formatMoney(snapshot.surplusAmount, currency)}/mo
                        </>
                      )}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    title="Close Twelve AI"
                    className="h-9 w-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-[#1A1A1A] transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </header>

              {/* VIEW: MY BUSINESS & INCOME PROFILE SUMMARY */}
              {view === "profile" && (
                <BusinessProfileSummary
                  spaceId={space.id}
                  profile={bp}
                  onProfileChange={handleProfileUpdated}
                  onReplayStory={() => {
                    setStoryFresh(true);
                    setStoryOpen(true);
                  }}
                  onBackToChat={() => setView("chat")}
                />
              )}

              {/* VIEW: AI MEMORY MANAGER */}
              {view === "memory" && (
                <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
                  <div className="max-w-2xl mx-auto space-y-6">
                    <div>
                      <h3 className="text-2xl font-bold text-[#1A1A1A]">
                        AI Memory
                      </h3>
                      <p className="text-sm text-slate-500 mt-1 leading-relaxed">
                        Twelve AI learns durable facts about your business,
                        pricing, preferences, and wins as you chat — and uses
                        them in every future conversation. You have full control
                        to add or remove anything here.
                      </p>
                    </div>

                    {/* Manual Add Memory Form */}
                    <form
                      onSubmit={handleAddManualMemory}
                      className="bg-[#F6F7FA] rounded-[24px] border border-slate-200/70 p-4 flex flex-col sm:flex-row gap-2.5"
                    >
                      <select
                        value={newMemoryCat}
                        onChange={(e) => setNewMemoryCat(e.target.value)}
                        className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
                      >
                        {MEMORY_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={newMemoryFact}
                        onChange={(e) => setNewMemoryFact(e.target.value)}
                        placeholder="Teach Twelve AI something (e.g. I prefer referrals over cold calls)..."
                        className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20"
                      />
                      <button
                        type="submit"
                        disabled={isPending || !newMemoryFact.trim()}
                        className="rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-5 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Remember
                      </button>
                    </form>

                    {/* Saved Memories List */}
                    {memories.length === 0 ? (
                      <div className="rounded-[24px] bg-slate-50 border border-dashed border-slate-200 p-10 text-center space-y-2">
                        <Brain className="h-7 w-7 text-slate-300 mx-auto" />
                        <div className="text-sm font-bold text-slate-800">
                          No memories saved yet
                        </div>
                        <p className="text-xs text-slate-500 max-w-sm mx-auto">
                          As you chat about your business, pricing, wins, and
                          preferences, Twelve AI will automatically save key
                          facts here.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {memories.map((m) => {
                          const cat =
                            MEMORY_CAT_MAP[m.category] || MEMORY_CATEGORIES[0];
                          return (
                            <div
                              key={m.id}
                              className="rounded-2xl bg-white border border-slate-200/80 p-4 flex items-start justify-between gap-3"
                            >
                              <div className="space-y-1.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${cat.cls}`}
                                  >
                                    {cat.label}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    {m.source === "auto"
                                      ? "Learned from chat"
                                      : "Added manually"}{" "}
                                    · {formatShortDate(m.createdAt)}
                                  </span>
                                </div>
                                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                                  {m.fact}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteMemory(m.id)}
                                title="Forget memory"
                                className="h-8 w-8 rounded-full hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center shrink-0 transition"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* VIEW: MAIN CHAT CANVAS */}
              {view === "chat" && (
                <>
                  <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
                    <div className="max-w-3xl mx-auto space-y-5">
                      {loadingConvId ? (
                        <div className="space-y-5 py-4 animate-pulse">
                          <div className="flex justify-end">
                            <div className="h-11 w-56 rounded-3xl rounded-br-md bg-[#2038E2]/15" />
                          </div>
                          <div className="h-32 w-full rounded-3xl rounded-bl-md bg-slate-100" />
                          <div className="flex justify-end">
                            <div className="h-10 w-44 rounded-3xl rounded-br-md bg-[#2038E2]/15" />
                          </div>
                          <div className="h-24 w-11/12 rounded-3xl rounded-bl-md bg-slate-100" />
                        </div>
                      ) : loadingInit && messages.length === 0 ? (
                        <div className="space-y-4 py-12">
                          <div className="h-5 w-48 rounded-full bg-slate-200/75 animate-pulse mx-auto" />
                          <div className="h-24 w-full rounded-3xl bg-slate-100 animate-pulse" />
                          <div className="grid grid-cols-2 gap-3">
                            <div className="h-20 rounded-2xl bg-slate-100 animate-pulse" />
                            <div className="h-20 rounded-2xl bg-slate-100 animate-pulse" />
                          </div>
                        </div>
                      ) : messages.length === 0 ? (
                        <div className="space-y-6 pt-6 sm:pt-12">
                          <div className="text-center space-y-3 max-w-xl mx-auto">
                            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE6D0] text-[#FF5A00] px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                              <TrendingUp className="h-3.5 w-3.5" />
                              Connected to your live plan &amp; memory
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A1A1A]">
                              How can we grow your income &amp; goals today?
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                              I see your live income, expenses, Money Goals,
                              tasks, and everything I&apos;ve learned about your
                              business. Ask me to close an income gap, model new
                              pricing, or build an execution plan.
                            </p>
                            {!isProfileCompleted && (
                              <button
                                type="button"
                                onClick={openBusinessProfile}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF4FF] hover:bg-[#DDEAFF] text-[#2038E2] px-4 py-2 text-xs font-semibold transition"
                              >
                                <Briefcase className="h-3.5 w-3.5" />
                                {profileProgressPct > 0
                                  ? `Continue your Business Profile (${profileProgressPct}% done)`
                                  : "Set up your Business & Income Profile (60 sec)"}
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                            {starterPrompts.map((item) => (
                              <button
                                key={item.title}
                                type="button"
                                onClick={() => sendMessage(item.prompt)}
                                className="text-left rounded-2xl border border-slate-200/80 hover:border-[#2038E2] hover:bg-[#EBF4FF]/40 bg-white p-4 transition group flex flex-col justify-between gap-2.5 shadow-[0_1px_4px_rgba(15,23,42,0.03)]"
                              >
                                <span className="text-sm font-semibold text-[#1A1A1A] leading-snug">
                                  {item.title}
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2038E2]">
                                  Start strategy
                                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        messages.map((m, idx) => {
                          const isLast = idx === messages.length - 1;
                          const isErrorMsg =
                            m.isError ||
                            String(m.content || "")
                              .trim()
                              .startsWith("*(Error:");

                          return (
                            <div
                              key={m.id}
                              className={`flex ${
                                m.role === "user"
                                  ? "justify-end"
                                  : "justify-start"
                              }`}
                            >
                              {m.role === "user" ? (
                                editingMsgId === m.id ? (
                                  <div className="w-full max-w-[85%] rounded-3xl border border-[#2038E2] bg-white p-3.5 shadow-sm space-y-2.5">
                                    <textarea
                                      rows={2}
                                      autoFocus
                                      value={editingMsgText}
                                      onChange={(e) =>
                                        setEditingMsgText(e.target.value)
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === "Escape") {
                                          e.preventDefault();
                                          setEditingMsgId(null);
                                          setEditingMsgText("");
                                        } else if (
                                          e.key === "Enter" &&
                                          !e.shiftKey
                                        ) {
                                          e.preventDefault();
                                          handleSaveEditMessage(idx, m.id);
                                        }
                                      }}
                                      className="w-full text-sm text-[#1A1A1A] focus:outline-none resize-none"
                                    />
                                    <div className="flex justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMsgId(null);
                                          setEditingMsgText("");
                                        }}
                                        className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        disabled={
                                          streaming || !editingMsgText.trim()
                                        }
                                        onClick={() =>
                                          handleSaveEditMessage(idx, m.id)
                                        }
                                        className="rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
                                      >
                                        Save &amp; Resend
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex flex-col items-end gap-1.5 max-w-[85%]">
                                    <div className="rounded-3xl rounded-br-md bg-[#2038E2] text-white px-5 py-3 text-sm leading-relaxed shadow-2xs">
                                      {m.content}
                                    </div>
                                    {!streaming && (
                                      <div className="flex items-center gap-1 pr-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingMsgId(m.id);
                                            setEditingMsgText(m.content);
                                          }}
                                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-[#2038E2] hover:bg-[#EBF4FF] transition"
                                        >
                                          <Pencil className="h-3 w-3" />
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleRetryUserMessage(idx, m)
                                          }
                                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-[#2038E2] hover:bg-[#EBF4FF] transition"
                                        >
                                          <RotateCcw className="h-3 w-3" />
                                          Retry
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )
                              ) : (
                                <div className="w-full space-y-2">
                                  <div
                                    className={`w-full rounded-3xl rounded-bl-md border px-5 py-4 ${
                                      isErrorMsg
                                        ? "bg-rose-50/70 border-rose-200/80"
                                        : "bg-[#F6F7FA] border-slate-200/70"
                                    }`}
                                  >
                                    {m.content ? (
                                      isErrorMsg ? (
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                          <div className="text-xs text-rose-800 leading-relaxed">
                                            {m.content.replace(
                                              /^\*\(Error:\s*|\)\*$/g,
                                              ""
                                            )}
                                          </div>
                                          <button
                                            type="button"
                                            disabled={streaming}
                                            onClick={handleRetryLast}
                                            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-3.5 py-1.5 text-xs font-semibold shrink-0 transition disabled:opacity-50"
                                          >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                            Retry
                                          </button>
                                        </div>
                                      ) : (
                                        <FormattedAiMessage
                                          content={m.content}
                                          msgId={m.id}
                                          currency={currency}
                                          spaceId={space.id}
                                          onAddTask={handleAddTaskFromAi}
                                          addedTasks={addedTasks}
                                          appliedCards={appliedCards}
                                          applyingCardKey={applyingCardKey}
                                          onApplyCard={handleApplyActionCard}
                                          onCloseDrawer={() => setOpen(false)}
                                        />
                                      )
                                    ) : (
                                      <AiThinkingDots />
                                    )}
                                  </div>

                                  {isLast &&
                                    !streaming &&
                                    m.content &&
                                    !isErrorMsg && (
                                      <div className="flex items-center gap-2 pl-2">
                                        <button
                                          type="button"
                                          onClick={handleRetryLast}
                                          className="inline-flex items-center gap-1.5 rounded-full text-[11px] font-semibold text-slate-400 hover:text-[#2038E2] hover:bg-[#EBF4FF] px-2.5 py-1 transition"
                                        >
                                          <RotateCcw className="h-3 w-3" />
                                          Regenerate reply
                                        </button>
                                      </div>
                                    )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  </div>

                  {/* Sticky Bottom Composer (or Out-of-Credits Top-Up Card) */}
                  {aiCredits !== null && aiCredits <= 0 ? (
                    <div className="px-4 sm:px-8 py-4 border-t border-slate-100 bg-white shrink-0">
                      <div className="max-w-3xl mx-auto rounded-3xl bg-[#FFE6D0]/60 border border-[#FF5A00]/25 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <Zap className="h-5 w-5 text-[#FF5A00] shrink-0 mt-0.5" />
                          <div className="text-xs sm:text-sm text-[#1A1A1A]">
                            <strong>You&apos;ve used all your AI credits.</strong>{" "}
                            <span className="text-slate-600">
                              Top up 100 messages for ₦1,000 (or 300 for ₦2,500) to keep coaching.
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTopUpOpen(true)}
                          className="rounded-full bg-[#FF5A00] hover:bg-[#E65100] text-white px-5 py-2.5 text-xs font-bold shadow-sm transition shrink-0"
                        >
                          Top up credits
                        </button>
                      </div>
                    </div>
                  ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendMessage();
                    }}
                    className="px-4 sm:px-8 py-4 border-t border-slate-100 bg-white shrink-0"
                  >
                    <div className="max-w-3xl mx-auto flex items-end gap-2.5 rounded-3xl border border-slate-200 bg-[#F6F7FA] focus-within:bg-white focus-within:border-[#2038E2] focus-within:ring-2 focus-within:ring-[#2038E2]/15 px-4 py-2.5 transition">
                      <textarea
                        rows={1}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            sendMessage();
                          }
                        }}
                        placeholder="Ask about your budget, pricing model, revenue plan, or goals..."
                        className="flex-1 bg-transparent text-sm text-[#1A1A1A] placeholder:text-slate-400 focus:outline-none resize-none max-h-32 py-1"
                      />
                      {streaming ? (
                        <button
                          type="button"
                          onClick={handleStopStreaming}
                          aria-label="Stop generating"
                          title="Stop generating"
                          className="h-9 px-3.5 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition"
                        >
                          <Square className="h-3 w-3 fill-current" />
                          Stop
                        </button>
                      ) : (
                        <button
                          type="submit"
                          disabled={!input.trim()}
                          aria-label="Send message"
                          className="h-9 w-9 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white flex items-center justify-center shrink-0 transition disabled:opacity-40"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </form>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Spotify Wrapped Business Profile Story Overlay */}
      {storyOpen && (
        <BusinessProfileStory
          spaceId={space.id}
          initialProfile={bp}
          forceStartFresh={storyFresh}
          onProfileChange={handleProfileUpdated}
          onFinishToChat={() => {
            setStoryOpen(false);
            setView("chat");
          }}
          onClose={() => setStoryOpen(false)}
        />
      )}
      {/* AI Credits Top-Up Modal */}
      <AiCreditTopUpModal
        open={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        spaceId={space.id}
        currentCredits={aiCredits ?? 0}
        onCredited={(nextBal) => setAiCredits(nextBal)}
      />
    </>
  );
}
