import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const globalRoleEnum = pgEnum("global_role", ["user", "super_admin"]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended"]);
export const channelStatusEnum = pgEnum("channel_status", [
  "pending_payment",
  "active",
  "grace_period",
  "suspended",
]);
export const channelRoleEnum = pgEnum("channel_role", [
  "owner",
  "host",
  "editor",
]);
export const episodeSourceEnum = pgEnum("episode_source", [
  "live_recording",
  "upload",
]);
export const episodeStatusEnum = pgEnum("episode_status", [
  "processing",
  "published",
  "hidden",
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  globalRole: globalRoleEnum("global_role").notNull().default("user"),
  status: userStatusEnum("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("refresh_tokens_user_idx").on(table.userId)]
);

export const plans = pgTable("plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  priceMonthlyXaf: integer("price_monthly_xaf").notNull(),
  priceYearlyXaf: integer("price_yearly_xaf").notNull(),
  priceMonthlyEurCents: integer("price_monthly_eur_cents").notNull(),
  priceYearlyEurCents: integer("price_yearly_eur_cents").notNull(),
  storageLimitMb: integer("storage_limit_mb").notNull(),
  maxBitrateKbps: integer("max_bitrate_kbps").notNull(),
  maxTeamMembers: integer("max_team_members").notNull(),
  maxConcurrentListeners: integer("max_concurrent_listeners").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const channels = pgTable(
  "channels",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    planId: uuid("plan_id").references(() => plans.id, {
      onDelete: "set null",
    }),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default("Généraliste"),
    logoUrl: text("logo_url"),
    coverUrl: text("cover_url"),
    mountPoint: text("mount_point").notNull().unique(),
    streamSecretHash: text("stream_secret_hash").notNull(),
    status: channelStatusEnum("status").notNull().default("active"),
    isLiveNow: boolean("is_live_now").notNull().default(false),
    autoRecordLive: boolean("auto_record_live").notNull().default(true),
    storageUsedBytes: bigint("storage_used_bytes", { mode: "number" })
      .notNull()
      .default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("channels_status_idx").on(table.status)]
);

export const channelMembers = pgTable(
  "channel_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: channelRoleEnum("role").notNull().default("host"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("channel_members_unique_idx").on(table.channelId, table.userId),
  ]
);

export const shows = pgTable(
  "shows",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default("Talk"),
    coverUrl: text("cover_url"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("shows_channel_idx").on(table.channelId)]
);

export const episodes = pgTable(
  "episodes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    showId: uuid("show_id").references(() => shows.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    coverUrl: text("cover_url"),
    sourceType: episodeSourceEnum("source_type").notNull().default("upload"),
    s3Key64k: text("s3_key_64k"),
    s3Key128k: text("s3_key_128k"),
    size64kBytes: bigint("size_64k_bytes", { mode: "number" })
      .notNull()
      .default(0),
    size128kBytes: bigint("size_128k_bytes", { mode: "number" })
      .notNull()
      .default(0),
    durationSec: integer("duration_sec").notNull().default(0),
    status: episodeStatusEnum("status").notNull().default("published"),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("episodes_channel_published_idx").on(
      table.channelId,
      table.publishedAt
    ),
  ]
);

export const follows = pgTable(
  "follows",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.channelId] })]
);

export const playbackProgress = pgTable(
  "playback_progress",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    episodeId: uuid("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    positionSec: integer("position_sec").notNull().default(0),
    completed: boolean("completed").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.episodeId] })]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    beforeJson: jsonb("before_json"),
    afterJson: jsonb("after_json"),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("audit_logs_created_idx").on(table.createdAt)]
);
