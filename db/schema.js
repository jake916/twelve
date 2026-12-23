import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  numeric,
  date,
  timestamp,
  jsonb,
  primaryKey,
  index,
} from "drizzle-orm/pg-core";

/**
 * 1. profiles — keyed by Neon Auth user id
 */
export const profiles = pgTable("profiles", {
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull(),
  email: text("email"),
  phoneNumber: text("phone_number"),
  avatarUrl: text("avatar_url"),
  currency: text("currency").notNull().default("NGN"),
  emailPreferences: jsonb("email_preferences")
    .notNull()
    .default({
      taskReminders: true,
      goalDeadlines: true,
      savingsReminders: true,
      checkinReminders: true,
    }),
  onboarded: boolean("onboarded").notNull().default(false),
  completedTours: jsonb("completed_tours").notNull().default([]),
  aiCredits: integer("ai_credits").notNull().default(30),
  userStatus: text("user_status").notNull().default("active"), // 'active' | 'suspended' | 'pending_verification' | 'deleted'
  statusReason: text("status_reason"),
  statusChangedAt: timestamp("status_changed_at", { withTimezone: true }),
  signupMethod: text("signup_method").notNull().default("open"), // 'invite_code' | 'group_invite' | 'open'
  country: text("country"),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * 2. spaces — personal or group
 */
export const spaces = pgTable(
  "spaces",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    type: text("type").notNull(), // 'personal' | 'group'
    ownerId: text("owner_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    planYear: integer("plan_year").notNull(),
    currency: text("currency").notNull().default("NGN"),
    spaceStatus: text("space_status").notNull().default("active"), // 'active' | 'suspended' | 'closed'
    billingMode: text("billing_mode").notNull().default("free"), // 'free' | 'admin_pays' | 'member_pays'
    paidSeats: integer("paid_seats").notNull().default(1),
    billingExpiresAt: timestamp("billing_expires_at", { withTimezone: true }),
    statusReason: text("status_reason"),
    statusChangedAt: timestamp("status_changed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("spaces_owner_idx").on(table.ownerId)]
);

/**
 * 3. space_members — membership and roles per space
 */
export const spaceMembers = pgTable(
  "space_members",
  {
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"), // 'owner' | 'admin' | 'member'
    paidUntil: timestamp("paid_until", { withTimezone: true }),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.spaceId, table.userId] }),
    index("space_members_user_idx").on(table.userId),
  ]
);

/**
 * 4. invites — group invites (email or shareable link)
 */
export const invites = pgTable(
  "invites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    email: text("email"),
    token: text("token").notNull().unique(),
    role: text("role").notNull().default("member"), // 'admin' | 'member'
    status: text("status").notNull().default("pending"), // 'pending' | 'accepted' | 'revoked'
    createdBy: text("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("invites_space_idx").on(table.spaceId)]
);

/**
 * 5. goals — yearly goals scoped to a space
 */
export const goals = pgTable(
  "goals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category").notNull().default("General"),
    ownerUserId: text("owner_user_id"), // null = shared by everyone
    visibility: text("visibility").notNull().default("shared"), // 'shared' | 'private'
    targetDate: date("target_date"),
    status: text("status").notNull().default("not_started"), // 'not_started' | 'in_progress' | 'done'
    priority: integer("priority").notNull().default(2), // 1 = high, 2 = medium, 3 = low
    planYear: integer("plan_year").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [index("goals_space_year_idx").on(table.spaceId, table.planYear)]
);

/**
 * 6. goal_steps — checklist steps inside a goal
 */
export const goalSteps = pgTable(
  "goal_steps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    done: boolean("done").notNull().default(false),
    dueMonth: integer("due_month"), // 1..12
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    index("goal_steps_goal_idx").on(table.goalId),
    index("goal_steps_space_idx").on(table.spaceId),
  ]
);

/**
 * 7. plan_items — year, quarter, and month items
 */
export const planItems = pgTable(
  "plan_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id").references(() => goals.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    level: text("level").notNull(), // 'year' | 'quarter' | 'month'
    quarter: integer("quarter"), // 1..4
    month: integer("month"), // 1..12
    planYear: integer("plan_year").notNull(),
    done: boolean("done").notNull().default(false),
    carriedOverFrom: uuid("carried_over_from"),
    notes: text("notes"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("plan_items_space_year_idx").on(table.spaceId, table.planYear),
  ]
);

/**
 * 8. money_goals — financial savings targets
 */
export const moneyGoals = pgTable(
  "money_goals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id").references(() => goals.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    targetAmount: numeric("target_amount", { precision: 16, scale: 2 }).notNull(),
    savedSoFar: numeric("saved_so_far", { precision: 16, scale: 2 })
      .notNull()
      .default("0"),
    deadline: date("deadline").notNull(),
    priority: integer("priority").notNull().default(2), // 1 = highest priority
    type: text("type").notNull().default("one_off"), // 'one_off' | 'recurring'
    recurrence: text("recurrence"), // 'monthly' | 'yearly' | null
    currency: text("currency").notNull().default("NGN"),
    exchangeRate: numeric("exchange_rate", { precision: 16, scale: 6 }),
    splitMode: text("split_mode").notNull().default("none"), // 'none' | 'even' | 'income_ratio' | 'custom'
    splitConfig: jsonb("split_config"),
    planYear: integer("plan_year").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("money_goals_space_year_idx").on(table.spaceId, table.planYear),
  ]
);

/**
 * 9. contributions — logged deposits toward a money goal
 */
export const contributions = pgTable(
  "contributions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    moneyGoalId: uuid("money_goal_id")
      .notNull()
      .references(() => moneyGoals.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    amount: numeric("amount", { precision: 16, scale: 2 }).notNull(),
    month: text("month").notNull(), // 'YYYY-MM'
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("contributions_goal_idx").on(table.moneyGoalId),
    index("contributions_space_idx").on(table.spaceId),
  ]
);

/**
 * 10. finance_profile — space-level monthly income and fixed expenses
 */
export const financeProfile = pgTable("finance_profile", {
  id: uuid("id").defaultRandom().primaryKey(),
  spaceId: uuid("space_id")
    .notNull()
    .unique()
    .references(() => spaces.id, { onDelete: "cascade" }),
  monthlyIncome: numeric("monthly_income", { precision: 16, scale: 2 })
    .notNull()
    .default("0"),
  monthlyFixedExpenses: numeric("monthly_fixed_expenses", {
    precision: 16,
    scale: 2,
  })
    .notNull()
    .default("0"),
  cushionPercent: integer("cushion_percent").notNull().default(10),
  investPercent: integer("invest_percent").notNull().default(10),
  customSavingsAmount: numeric("custom_savings_amount", {
    precision: 16,
    scale: 2,
  })
    .notNull()
    .default("0"),
  customInvestAmount: numeric("custom_invest_amount", {
    precision: 16,
    scale: 2,
  })
    .notNull()
    .default("0"),
  budgetPrinciple: text("budget_principle").notNull().default("50_30_20"),
  expenseItems: jsonb("expense_items").notNull().default([]),
  businessProfile: jsonb("business_profile").notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * 11. checkins — monthly reflections (each member can add their own in groups)
 */
export const checkins = pgTable(
  "checkins",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    planYear: integer("plan_year").notNull(),
    month: integer("month").notNull(), // 1..12
    wins: text("wins"),
    misses: text("misses"),
    nextMonthFocus: text("next_month_focus"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("checkins_space_month_idx").on(
      table.spaceId,
      table.planYear,
      table.month
    ),
  ]
);

/**
 * 12. activity_log — audit / recent activity feed per space
 */
export const activityLog = pgTable(
  "activity_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    meta: jsonb("meta"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("activity_log_space_created_idx").on(table.spaceId, table.createdAt),
  ]
);

/**
 * 12b. tasks — daily & weekly actionable tasks (standalone or linked to a Goal)
 */
export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    goalId: uuid("goal_id").references(() => goals.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    notes: text("notes"),
    dueDate: date("due_date"),
    priority: integer("priority").notNull().default(2), // 1=High, 2=Medium, 3=Low
    done: boolean("done").notNull().default(false),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    assigneeId: text("assignee_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("tasks_space_due_idx").on(table.spaceId, table.dueDate),
    index("tasks_goal_idx").on(table.goalId),
  ]
);

/**
 * 12c. notifications — in-app notifications bell per user
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    spaceId: uuid("space_id").references(() => spaces.id, {
      onDelete: "cascade",
    }),
    type: text("type").notNull(), // 'group_invite' | 'task_assigned' | 'task_reminder' | 'goal_deadline' | 'savings_reminder' | 'checkin_reminder' | 'welcome'
    title: text("title").notNull(),
    body: text("body").notNull(),
    href: text("href"),
    read: boolean("read").notNull().default(false),
    dedupeKey: text("dedupe_key"), // prevents duplicate daily reminders
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("notifications_user_read_idx").on(table.userId, table.read),
    index("notifications_user_created_idx").on(table.userId, table.createdAt),
  ]
);

/**
 * 12d. ai_conversations — saved Twelve AI Coach threads per user & space
 */
export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("New conversation"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("ai_conversations_user_space_idx").on(
      table.userId,
      table.spaceId,
      table.updatedAt
    ),
  ]
);

/**
 * 12e. ai_messages — individual user & assistant messages inside an AI conversation
 */
export const aiMessages = pgTable(
  "ai_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => aiConversations.id, { onDelete: "cascade" }),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // 'user' | 'assistant'
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("ai_messages_conv_created_idx").on(
      table.conversationId,
      table.createdAt
    ),
  ]
);

/**
 * 12f. ai_memories — persistent facts Twelve AI learns on the go per user & space
 */
export const aiMemories = pgTable(
  "ai_memories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    category: text("category").notNull().default("business"), // 'business' | 'pricing' | 'preference' | 'constraint' | 'win'
    fact: text("fact").notNull(),
    source: text("source").notNull().default("auto"), // 'auto' | 'manual'
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("ai_memories_user_space_idx").on(
      table.userId,
      table.spaceId,
      table.createdAt
    ),
  ]
);

// =============================================================================
// TWELVE ADMIN DASHBOARD TABLES (13 tables)
// Privacy guarantee: Admins see counts, statuses, and metadata only.
// No admin table or policy bypasses RLS on user content tables.
// =============================================================================

/**
 * 13. admin_roles — separate from space roles
 */
export const adminRoles = pgTable("admin_roles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // 'super_admin' | 'admin' | 'support' | 'viewer'
  active: boolean("active").notNull().default(true),
  totpSecret: text("totp_secret"),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  lastSignInAt: timestamp("last_sign_in_at", { withTimezone: true }),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * 14. admin_actions — append-only audit log (UPDATE & DELETE blocked in Postgres)
 */
export const adminActions = pgTable(
  "admin_actions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    adminId: text("admin_id").notNull(),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(), // 'user' | 'group' | 'invite_code' | 'setting' | 'admin' | 'route'
    targetId: text("target_id"),
    reason: text("reason"),
    before: jsonb("before"),
    after: jsonb("after"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("admin_actions_created_idx").on(table.createdAt),
    index("admin_actions_target_idx").on(table.targetType, table.targetId),
  ]
);

/**
 * 15. admin_notes — internal support notes on users or groups
 */
export const adminNotes = pgTable(
  "admin_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    targetType: text("target_type").notNull(), // 'user' | 'group'
    targetId: text("target_id").notNull(),
    authorId: text("author_id").notNull(),
    note: text("note").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("admin_notes_target_idx").on(table.targetType, table.targetId),
  ]
);

/**
 * 16. invite_codes — launch gate invite codes (e.g. TWELVE-8F3K)
 */
export const inviteCodes = pgTable(
  "invite_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull().unique(), // stored uppercase & trimmed
    label: text("label").notNull(),
    maxUses: integer("max_uses").notNull().default(1),
    usesCount: integer("uses_count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    status: text("status").notNull().default("active"), // 'active' | 'exhausted' | 'expired' | 'revoked'
    createdBy: text("created_by").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("invite_codes_status_idx").on(table.status)]
);

/**
 * 17. invite_code_uses — tracks which accounts used each invite code
 */
export const inviteCodeUses = pgTable(
  "invite_code_uses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    codeId: uuid("code_id")
      .notNull()
      .references(() => inviteCodes.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    usedAt: timestamp("used_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("invite_code_uses_code_idx").on(table.codeId),
    index("invite_code_uses_user_idx").on(table.userId),
  ]
);

/**
 * 18. waitlist — users waiting for sign-up approval
 */
export const waitlist = pgTable("waitlist", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  joinedAt: timestamp("joined_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  status: text("status").notNull().default("waiting"), // 'waiting' | 'approved' | 'removed'
  approvedBy: text("approved_by"),
  codeId: uuid("code_id").references(() => inviteCodes.id, {
    onDelete: "set null",
  }),
});

/**
 * 19. login_events — sign-in history & failed sign-in monitoring
 */
export const loginEvents = pgTable(
  "login_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id"),
    email: text("email"),
    time: timestamp("time", { withTimezone: true }).notNull().defaultNow(),
    deviceType: text("device_type"),
    approximateLocation: text("approximate_location"),
    result: text("result").notNull(), // 'success' | 'failed'
  },
  (table) => [
    index("login_events_user_time_idx").on(table.userId, table.time),
  ]
);

/**
 * 20. reports — user-submitted abuse / problem reports
 */
export const reports = pgTable("reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  reporterId: text("reporter_id").notNull(),
  targetType: text("target_type").notNull(), // 'user' | 'group' | 'bug'
  targetId: text("target_id"),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"), // 'new' | 'in_review' | 'resolved'
  assignedTo: text("assigned_to"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * 21. support_messages — in-app Contact Support inbox
 */
export const supportMessages = pgTable("support_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id"),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  status: text("status").notNull().default("open"), // 'open' | 'pending' | 'closed'
  assignedTo: text("assigned_to"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * 22. announcements — in-app banner announcements
 */
export const announcements = pgTable("announcements", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  audience: text("audience").notNull().default("all"), // 'all' | 'new_users' | 'inactive_30d' | 'group_members'
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * 23. feature_flags — product rollout switches
 */
export const featureFlags = pgTable("feature_flags", {
  key: text("key").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  rolloutPercent: integer("rollout_percent").notNull().default(100),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * 24. app_settings — sign-up mode, domains, verification, limits
 */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * 25. data_requests — user export & deletion queues (30-day recovery window)
 */
export const dataRequests = pgTable("data_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // 'export' | 'delete'
  status: text("status").notNull().default("pending"), // 'pending' | 'approved' | 'completed' | 'cancelled'
  requestedAt: timestamp("requested_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

/**
 * 26. payment_transactions — idempotent ledger for Flutterwave AI credits & Group Space billing
 */
export const paymentTransactions = pgTable(
  "payment_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    txRef: text("tx_ref").notNull().unique(),
    flwTransactionId: text("flw_transaction_id"),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    spaceId: uuid("space_id").references(() => spaces.id, {
      onDelete: "set null",
    }),
    kind: text("kind").notNull(), // 'ai_credits' | 'group_create' | 'group_add_seats' | 'group_renew' | 'member_join' | 'member_renew'
    amountNgn: integer("amount_ngn").notNull(),
    currency: text("currency").notNull().default("NGN"),
    status: text("status").notNull().default("pending"), // 'pending' | 'completed' | 'failed'
    provider: text("provider").notNull().default("flutterwave"), // 'flutterwave' | 'preview'
    meta: jsonb("meta").notNull().default({}),
    fulfilledAt: timestamp("fulfilled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("payment_tx_user_idx").on(table.userId),
    index("payment_tx_space_idx").on(table.spaceId),
  ]
);
