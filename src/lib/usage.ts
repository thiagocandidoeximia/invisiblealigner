import { db } from "./db";
import { usageEvents } from "./schema";

export type LogEventInput = {
  userId: string;
  model: string;
  size: string;
  quality: string;
  success: boolean;
  error?: string | null;
  consentVersion?: string | null;
  caseId?: string | null;
};

export async function logEvent(input: LogEventInput) {
  await db.insert(usageEvents).values({
    userId: input.userId,
    model: input.model,
    size: input.size,
    quality: input.quality,
    success: input.success,
    error: input.error ?? null,
    consentVersion: input.consentVersion ?? null,
    caseId: input.caseId ?? null,
  });
}
