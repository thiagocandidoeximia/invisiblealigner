import { and, count, eq, gte, or, sql } from "drizzle-orm";
import { db } from "./db";
import { usageEvents, users } from "./schema";

// A generation can take up to ~60s; pad to 3 min so an in-flight reservation
// (logged as a pending event) still counts toward quota while it runs.
const RESERVE_WINDOW_MS = 3 * 60 * 1000;

export class QuotaError extends Error {
  constructor(public remaining: number) {
    super("QUOTA_EXHAUSTED");
  }
}

function monthStartUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function usedThisMonth(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(usageEvents)
    .where(
      and(
        eq(usageEvents.userId, userId),
        eq(usageEvents.success, true),
        gte(usageEvents.ts, monthStartUtc()),
      ),
    );
  return Number(row?.n ?? 0);
}

export async function remaining(userId: string): Promise<number | null> {
  const [user] = await db
    .select({ q: users.monthlyQuota })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user || user.q === null) return null;
  const used = await usedThisMonth(userId);
  return Math.max(0, user.q - used);
}

export async function assertCanGenerate(userId: string): Promise<void> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user || !user.active) throw new Error("Usuário inativo.");
  if (user.monthlyQuota === null) return;
  const used = await usedThisMonth(userId);
  if (used >= user.monthlyQuota) {
    throw new QuotaError(0);
  }
}

export type ReserveResult =
  | { ok: true; id: string }
  | { ok: false; reason: "inactive" | "quota" };

/**
 * Atomically reserve a generation slot. A per-user advisory lock serializes the
 * check+insert so N concurrent requests can't all pass the quota check. Inserts
 * a pending usage_event (success=false) that counts toward quota during the
 * window; finalizeGeneration() later marks it success or records the failure.
 */
export async function reserveGeneration(
  userId: string,
): Promise<ReserveResult> {
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`);
    const [user] = await tx
      .select({ q: users.monthlyQuota, active: users.active })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!user || !user.active) return { ok: false, reason: "inactive" };
    if (user.q !== null) {
      const since = new Date(Date.now() - RESERVE_WINDOW_MS);
      const [row] = await tx
        .select({ n: count() })
        .from(usageEvents)
        .where(
          and(
            eq(usageEvents.userId, userId),
            gte(usageEvents.ts, monthStartUtc()),
            // confirmed successes (whole month) + any very recent event
            // (in-flight reservations / recent attempts)
            or(eq(usageEvents.success, true), gte(usageEvents.ts, since)),
          ),
        );
      if (Number(row?.n ?? 0) >= user.q) return { ok: false, reason: "quota" };
    }
    const [ins] = await tx
      .insert(usageEvents)
      .values({ userId, success: false })
      .returning({ id: usageEvents.id });
    return { ok: true, id: ins.id };
  });
}

/**
 * Finalize a reserved generation. Success → mark the row success=true with
 * metadata (counts toward quota for the month). Failure → keep it as a
 * success=false audit record (no longer counts toward quota after the window).
 */
export async function finalizeGeneration(
  reservationId: string,
  data: {
    success: boolean;
    model?: string;
    size?: string;
    quality?: string;
    error?: string | null;
    consentVersion?: string | null;
    caseId?: string | null;
  },
): Promise<void> {
  await db
    .update(usageEvents)
    .set({
      success: data.success,
      model: data.model ?? null,
      size: data.size ?? null,
      quality: data.quality ?? null,
      error: data.error ?? null,
      consentVersion: data.consentVersion ?? null,
      caseId: data.caseId ?? null,
    })
    .where(eq(usageEvents.id, reservationId));
}
