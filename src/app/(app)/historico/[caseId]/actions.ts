"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { deleteCase } from "@/lib/cases";

export async function deleteCaseAction(formData: FormData) {
  const session = await auth();
  if (!session) throw new Error("Unauthorized");
  const id = String(formData.get("caseId") ?? "");
  const ok = await deleteCase(id, session.user.id);
  if (!ok) throw new Error("Caso não encontrado.");
  revalidatePath("/historico");
  return { ok: true };
}
