import { desc, eq, ilike, and, lt } from "drizzle-orm";
import { db } from "./db";
import { cases, type NewCase } from "./schema";
import { deletePath, uploadPng } from "./storage";

export const DEFAULT_RETENTION_DAYS = 90;

export type SaveCaseInput = {
  userId: string;
  patientLabel: string | null;
  consentVersion: string;
  source: Buffer;
  result: Buffer;
  composite?: Buffer;
  notes?: string | null;
  model: string;
  size: string;
  quality: string;
};

export async function saveCase(input: SaveCaseInput): Promise<string> {
  // Pre-generate the UUID so we can use it in the storage path.
  const id = crypto.randomUUID();
  const base = `cases/${input.userId}/${id}`;

  const [sourcePath, resultPath, compositePath] = await Promise.all([
    uploadPng(`${base}/source.png`, input.source),
    uploadPng(`${base}/result.png`, input.result),
    input.composite
      ? uploadPng(`${base}/composite.png`, input.composite)
      : Promise.resolve(null as string | null),
  ]);

  const deleteAt = new Date(
    Date.now() + DEFAULT_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );

  const row: NewCase = {
    id,
    userId: input.userId,
    patientLabel: input.patientLabel,
    patientConsent: true,
    consentTextVersion: input.consentVersion,
    sourcePath,
    resultPath,
    compositePath,
    notes: input.notes ?? null,
    model: input.model,
    size: input.size,
    quality: input.quality,
    deleteAt,
  };
  try {
    await db.insert(cases).values(row);
  } catch (e) {
    // DB insert failed after the S3 uploads succeeded — clean up the now-orphaned
    // objects so the purge job (which only walks DB rows) doesn't miss them.
    await Promise.allSettled([
      deletePath(`${base}/source.png`),
      deletePath(`${base}/result.png`),
      ...(compositePath ? [deletePath(`${base}/composite.png`)] : []),
    ]);
    throw e;
  }

  return id;
}

export async function listCasesFor(userId: string, query?: string, limit = 50) {
  const conds = query
    ? and(eq(cases.userId, userId), ilike(cases.patientLabel, `%${query}%`))
    : eq(cases.userId, userId);
  return db
    .select()
    .from(cases)
    .where(conds)
    .orderBy(desc(cases.createdAt))
    .limit(limit);
}

export async function getCaseForUser(caseId: string, userId: string) {
  const [c] = await db
    .select()
    .from(cases)
    .where(and(eq(cases.id, caseId), eq(cases.userId, userId)))
    .limit(1);
  return c ?? null;
}

export async function deleteCase(caseId: string, userId: string) {
  const c = await getCaseForUser(caseId, userId);
  if (!c) return false;
  await Promise.all(
    [c.sourcePath, c.resultPath, c.compositePath]
      .filter((p): p is string => !!p)
      .map(deletePath),
  );
  await db.delete(cases).where(eq(cases.id, c.id));
  return true;
}

export async function purgeExpired(): Promise<number> {
  const expired = await db
    .select()
    .from(cases)
    .where(lt(cases.deleteAt, new Date()));
  for (const c of expired) {
    await Promise.all(
      [c.sourcePath, c.resultPath, c.compositePath]
        .filter((p): p is string => !!p)
        .map(deletePath),
    );
    await db.delete(cases).where(eq(cases.id, c.id));
  }
  return expired.length;
}
