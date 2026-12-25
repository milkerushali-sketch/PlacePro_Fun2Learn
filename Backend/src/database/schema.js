import { index, pgEnum, pgTable, unique, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["STUDENT", "ADMIN"]);
export const userStatusEnum = pgEnum("user_status", ["ACTIVE", "SUSPENDED"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  placeproStudentId: varchar("placepro_student_id", { length: 191 }).unique(),
  placeproEmail: varchar("placepro_email", { length: 320 }),
  placeproFullName: varchar("placepro_full_name", { length: 120 }),
  placeproStatus: varchar("placepro_status", { length: 32 }),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: text("password_hash"),
  role: userRoleEnum("role").notNull().default("STUDENT"),
  status: userStatusEnum("status").notNull().default("ACTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
}, (table) => ({
  roleStatusIdx: index("users_role_status_idx").on(table.role, table.status),
}));

export const studentProfiles = pgTable("student_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionIdHash: varchar("session_id_hash", { length: 64 }).notNull().unique(),
  csrfTokenHash: varchar("csrf_token_hash", { length: 64 }).notNull(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userExpiryIdx: index("sessions_user_expiry_idx").on(table.userId, table.expiresAt),
}));

export const externalIdentities = pgTable("external_identities", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 64 }).notNull(),
  externalStudentId: varchar("external_student_id", { length: 191 }).notNull(),
  verifiedEmail: varchar("verified_email", { length: 320 }).notNull(),
  displayName: varchar("display_name", { length: 120 }).notNull(),
  accountStatus: varchar("account_status", { length: 32 }).notNull().default("ACTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  providerExternalUnique: unique("external_identities_provider_external_unique").on(table.provider, table.externalStudentId),
  providerEmailUnique: unique("external_identities_provider_email_unique").on(table.provider, table.verifiedEmail),
  userProviderUnique: unique("external_identities_user_provider_unique").on(table.userId, table.provider),
}));
