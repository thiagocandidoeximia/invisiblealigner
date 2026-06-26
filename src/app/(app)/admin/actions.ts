"use server";

import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { cases, consentTexts, partnerBranding, usageEvents, users } from "@/lib/schema";

async function assertAdmin() {
  const session = await auth();
  if (!session || session.user.role !== "admin") {
    throw new Error("Acesso negado.");
  }
  return session;
}

function generatePassword(length = 12) {
  // URL-safe base64, sem padding — ~12 chars legíveis
  return randomBytes(Math.ceil((length * 3) / 4))
    .toString("base64url")
    .slice(0, length);
}

export type CreatePartnerResult =
  | { ok: true; initialPassword: string }
  | { ok: false; error: string };

export async function createPartner(formData: FormData): Promise<CreatePartnerResult> {
  await assertAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  const role = (String(formData.get("role") ?? "partner") === "admin"
    ? "admin"
    : "partner") as "partner" | "admin";
  const quotaRaw = formData.get("monthlyQuota");
  const monthlyQuota =
    quotaRaw === null || quotaRaw === "" ? null : Number(quotaRaw);

  if (!email.includes("@")) return { ok: false, error: "E-mail inválido." };
  if (!name) return { ok: false, error: "Nome obrigatório." };
  if (monthlyQuota !== null && (!Number.isFinite(monthlyQuota) || monthlyQuota < 0))
    return { ok: false, error: "Cota inválida." };

  const dup = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (dup.length) return { ok: false, error: "E-mail já cadastrado." };

  const initialPassword = generatePassword();
  const hashed = await bcrypt.hash(initialPassword, 12);
  await db.insert(users).values({
    email,
    name,
    hashedPassword: hashed,
    role,
    monthlyQuota,
    active: true,
    mustChangePassword: true,
  });

  revalidatePath("/admin/parceiros");
  return { ok: true, initialPassword };
}

export async function updatePartner(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const quotaRaw = formData.get("monthlyQuota");
  const monthlyQuota =
    quotaRaw === null || quotaRaw === "" ? null : Number(quotaRaw);
  const active = formData.get("active") === "on";

  if (!id) return { ok: false, error: "ID inválido." };
  await db
    .update(users)
    .set({ name, monthlyQuota, active })
    .where(eq(users.id, id));

  revalidatePath("/admin/parceiros");
  return { ok: true };
}

export async function deactivatePartner(formData: FormData) {
  const session = await assertAdmin();
  const id = String(formData.get("id") ?? "");
  if (id === session.user.id) {
    return { ok: false, error: "Você não pode desativar a si mesmo." };
  }
  await db.update(users).set({ active: false }).where(eq(users.id, id));
  revalidatePath("/admin/parceiros");
  return { ok: true };
}

export async function reactivatePartner(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("id") ?? "");
  await db.update(users).set({ active: true }).where(eq(users.id, id));
  revalidatePath("/admin/parceiros");
  return { ok: true };
}

export async function resetPartnerPassword(
  formData: FormData,
): Promise<{ ok: boolean; newPassword?: string; error?: string }> {
  await assertAdmin();
  const id = String(formData.get("id") ?? "");
  const newPassword = generatePassword();
  const hashed = await bcrypt.hash(newPassword, 12);
  await db
    .update(users)
    .set({ hashedPassword: hashed, mustChangePassword: true })
    .where(eq(users.id, id));
  revalidatePath("/admin/parceiros");
  return { ok: true, newPassword };
}

export async function publishConsentText(formData: FormData) {
  await assertAdmin();
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return { ok: false, error: "Texto vazio." };
  const version = `v-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 16)}`;
  await db.insert(consentTexts).values({ version, body });
  revalidatePath("/admin");
  return { ok: true };
}

export type PartnerListRow = {
  id: string;
  email: string;
  name: string;
  role: "partner" | "admin";
  monthlyQuota: number | null;
  active: boolean;
  mustChangePassword: boolean;
  usedThisMonth: number;
  totalUses: number;
  lastSeen: Date | null;
};

function monthStartUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function listPartners(): Promise<PartnerListRow[]> {
  await assertAdmin();
  const rows = await db.select().from(users).orderBy(desc(users.createdAt));

  const aggregated = await Promise.all(
    rows.map(async (u) => {
      const [used] = await db
        .select({ n: count() })
        .from(usageEvents)
        .where(
          and(
            eq(usageEvents.userId, u.id),
            eq(usageEvents.success, true),
            gte(usageEvents.ts, monthStartUtc()),
          ),
        );
      const [total] = await db
        .select({ n: count() })
        .from(usageEvents)
        .where(eq(usageEvents.userId, u.id));
      const [last] = await db
        .select({ ts: usageEvents.ts })
        .from(usageEvents)
        .where(eq(usageEvents.userId, u.id))
        .orderBy(desc(usageEvents.ts))
        .limit(1);
      return {
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        monthlyQuota: u.monthlyQuota,
        active: u.active,
        mustChangePassword: u.mustChangePassword,
        usedThisMonth: Number(used?.n ?? 0),
        totalUses: Number(total?.n ?? 0),
        lastSeen: last?.ts ?? null,
      } satisfies PartnerListRow;
    }),
  );

  return aggregated;
}

export async function getKpis() {
  await assertAdmin();
  const start = monthStartUtc();
  const [total] = await db
    .select({ n: count() })
    .from(usageEvents)
    .where(gte(usageEvents.ts, start));
  const [success] = await db
    .select({ n: count() })
    .from(usageEvents)
    .where(and(eq(usageEvents.success, true), gte(usageEvents.ts, start)));
  const [active] = await db
    .select({ n: count() })
    .from(users)
    .where(eq(users.active, true));
  const [casesCount] = await db
    .select({ n: count() })
    .from(cases)
    .where(gte(cases.createdAt, start));

  return {
    monthTotal: Number(total?.n ?? 0),
    monthSuccess: Number(success?.n ?? 0),
    monthFail: Number(total?.n ?? 0) - Number(success?.n ?? 0),
    activeUsers: Number(active?.n ?? 0),
    monthCases: Number(casesCount?.n ?? 0),
  };
}

export async function listRecentEvents(limit = 100) {
  await assertAdmin();
  const rows = await db
    .select({
      id: usageEvents.id,
      ts: usageEvents.ts,
      success: usageEvents.success,
      model: usageEvents.model,
      size: usageEvents.size,
      error: usageEvents.error,
      userId: usageEvents.userId,
      userName: users.name,
      userEmail: users.email,
    })
    .from(usageEvents)
    .leftJoin(users, eq(users.id, usageEvents.userId))
    .orderBy(desc(usageEvents.ts))
    .limit(limit);
  return rows;
}

export async function exportUsageCsv(): Promise<string> {
  await assertAdmin();
  const rows = await db
    .select({
      ts: usageEvents.ts,
      partnerEmail: users.email,
      partnerName: users.name,
      model: usageEvents.model,
      size: usageEvents.size,
      quality: usageEvents.quality,
      success: usageEvents.success,
      error: usageEvents.error,
    })
    .from(usageEvents)
    .leftJoin(users, eq(users.id, usageEvents.userId))
    .orderBy(desc(usageEvents.ts));

  const header = [
    "ts",
    "partner_email",
    "partner_name",
    "model",
    "size",
    "quality",
    "success",
    "error",
  ];
  const escape = (s: unknown) => {
    const v = s === null || s === undefined ? "" : String(s);
    return v.includes(",") || v.includes('"') || v.includes("\n")
      ? `"${v.replace(/"/g, '""')}"`
      : v;
  };
  const csv = [header.join(",")]
    .concat(
      rows.map((r) =>
        [
          r.ts?.toISOString(),
          r.partnerEmail,
          r.partnerName,
          r.model,
          r.size,
          r.quality,
          r.success ? "1" : "0",
          r.error,
        ]
          .map(escape)
          .join(","),
      ),
    )
    .join("\n");
  return csv;
}

// Used by the admin to know what consent text is current (also used at gen-time)
export async function getCurrentConsent() {
  const [latest] = await db
    .select()
    .from(consentTexts)
    .orderBy(desc(consentTexts.publishedAt))
    .limit(1);
  return latest ?? null;
}

// Branding mutations (used in Sprint 4 page)
export async function upsertBranding(
  userId: string,
  branding: { primaryColor?: string | null; footerText?: string | null; logoPath?: string | null },
) {
  await assertAdmin();
  const existing = await db
    .select()
    .from(partnerBranding)
    .where(eq(partnerBranding.userId, userId))
    .limit(1);
  if (existing.length) {
    await db
      .update(partnerBranding)
      .set(branding)
      .where(eq(partnerBranding.userId, userId));
  } else {
    await db.insert(partnerBranding).values({
      userId,
      primaryColor: branding.primaryColor ?? null,
      footerText: branding.footerText ?? null,
      logoPath: branding.logoPath ?? null,
    });
  }
  revalidatePath(`/admin/parceiros/${userId}`);
  return { ok: true };
}

// Silence unused warning; sql is intentionally available for future raw queries.
void sql;
