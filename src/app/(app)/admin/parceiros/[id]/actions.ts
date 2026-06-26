"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { uploadPng } from "@/lib/storage";
import { upsertBranding } from "../../actions";

async function assertAdmin() {
  const session = await auth();
  if (!session || session.user.role !== "admin") throw new Error("Acesso negado.");
  return session;
}

export type UploadLogoResult =
  | { ok: true; path: string }
  | { ok: false; error: string };

export async function uploadLogo(
  partnerId: string,
  formData: FormData,
): Promise<UploadLogoResult> {
  await assertAdmin();
  const file = formData.get("file");
  if (!(file instanceof Blob))
    return { ok: false, error: "Arquivo ausente." };
  if (file.size > 1024 * 1024) return { ok: false, error: "Máx. 1 MB." };
  const buf = Buffer.from(await file.arrayBuffer());
  // Normalize any uploaded format (PNG/JPEG/WebP) to PNG so the stored logo is
  // always a real PNG — the PDF embeds it as data:image/png, so a raw JPEG saved
  // under .png would render blank.
  let png: Buffer;
  try {
    const sharp = (await import("sharp")).default;
    png = await sharp(buf).png().toBuffer();
  } catch {
    return { ok: false, error: "Arquivo de imagem inválido." };
  }
  const path = await uploadPng(`branding/${partnerId}/logo.png`, png);
  return { ok: true, path };
}

export type SaveBrandingResult = { ok: true } | { ok: false; error: string };

export async function saveBrandingAction(
  formData: FormData,
): Promise<SaveBrandingResult> {
  await assertAdmin();
  const partnerId = String(formData.get("partnerId") ?? "");
  if (!partnerId) return { ok: false, error: "ID inválido." };
  const primaryColor = String(formData.get("primaryColor") ?? "");
  const footerText = String(formData.get("footerText") ?? "");
  const logoPath = formData.get("logoPath")
    ? String(formData.get("logoPath"))
    : null;
  await upsertBranding(partnerId, {
    primaryColor: primaryColor || null,
    footerText: footerText || null,
    logoPath,
  });
  revalidatePath(`/admin/parceiros/${partnerId}`);
  return { ok: true };
}
