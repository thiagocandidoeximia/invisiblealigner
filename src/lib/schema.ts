import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  hashedPassword: text("hashed_password").notNull(),
  role: text("role", { enum: ["partner", "admin"] })
    .notNull()
    .default("partner"),
  monthlyQuota: integer("monthly_quota"), // null = ilimitado
  active: boolean("active").notNull().default(true),
  mustChangePassword: boolean("must_change_password")
    .notNull()
    .default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const usageEvents = pgTable("usage_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  ts: timestamp("ts").notNull().defaultNow(),
  model: text("model"),
  size: text("size"),
  quality: text("quality"),
  success: boolean("success").notNull(),
  error: text("error"),
  consentVersion: text("consent_version"),
  caseId: uuid("case_id"),
});

export const cases = pgTable("cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  patientLabel: text("patient_label"),
  patientConsent: boolean("patient_consent").notNull().default(false),
  consentTextVersion: text("consent_text_version"),
  sourcePath: text("source_path").notNull(),
  resultPath: text("result_path").notNull(),
  compositePath: text("composite_path"),
  notes: text("notes"),
  model: text("model"),
  size: text("size"),
  quality: text("quality"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  deleteAt: timestamp("delete_at"),
});

export const partnerBranding = pgTable("partner_branding", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  logoPath: text("logo_path"),
  primaryColor: text("primary_color"),
  footerText: text("footer_text"),
});

export const consentTexts = pgTable("consent_texts", {
  version: text("version").primaryKey(),
  body: text("body").notNull(),
  publishedAt: timestamp("published_at").notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type UsageEvent = typeof usageEvents.$inferSelect;
export type Case = typeof cases.$inferSelect;
export type NewCase = typeof cases.$inferInsert;
export type PartnerBranding = typeof partnerBranding.$inferSelect;
export type ConsentText = typeof consentTexts.$inferSelect;
