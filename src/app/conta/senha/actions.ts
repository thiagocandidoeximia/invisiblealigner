"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { auth, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";

export async function changePassword(formData: FormData) {
  const session = await auth();
  if (!session) return { error: "Sessão inválida." };

  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  if (next.length < 8) return { error: "Senha deve ter pelo menos 8 caracteres." };

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);
  if (!user) return { error: "Usuário não encontrado." };

  const ok = await bcrypt.compare(current, user.hashedPassword);
  if (!ok) return { error: "Senha atual incorreta." };

  const hashed = await bcrypt.hash(next, 12);
  await db
    .update(users)
    .set({ hashedPassword: hashed, mustChangePassword: false })
    .where(eq(users.id, user.id));

  // The JWT still carries the stale mustChangePassword=true, which would bounce
  // the user straight back here via middleware. Sign out so they re-login and
  // get a fresh token with the flag cleared.
  await signOut({ redirect: false });

  return { ok: true };
}
