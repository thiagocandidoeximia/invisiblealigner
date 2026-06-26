import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getBranding } from "@/lib/branding";
import { getCaseForUser } from "@/lib/cases";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { renderPreviewPdf } from "@/lib/pdf";
import { downloadBytes } from "@/lib/storage";
import { formatDate } from "@/lib/utils";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  const c = await getCaseForUser(id, session.user.id);
  if (!c) return new Response("Not found", { status: 404 });

  const [partner, branding, sourceBuf, resultBuf] = await Promise.all([
    db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, c.userId))
      .limit(1)
      .then((r) => r[0]),
    getBranding(c.userId),
    downloadBytes(c.sourcePath),
    downloadBytes(c.resultPath),
  ]);

  if (!sourceBuf || !resultBuf) {
    return new Response("Imagens indisponíveis", { status: 404 });
  }

  const logoBuf = branding.logoPath ? await downloadBytes(branding.logoPath) : null;
  const logoDataUri = logoBuf
    ? `data:image/png;base64,${logoBuf.toString("base64")}`
    : null;

  // The source photo is the raw upload (often JPEG); @react-pdf reads the MIME
  // from the data URI, so a JPEG advertised as image/png renders blank. Re-encode
  // both images to PNG so the "ANTES" always shows.
  const sharp = (await import("sharp")).default;
  const [beforePng, afterPng] = await Promise.all([
    sharp(sourceBuf).png().toBuffer(),
    sharp(resultBuf).png().toBuffer(),
  ]);

  const pdf = await renderPreviewPdf({
    partnerName: partner?.name ?? "—",
    branding,
    patientLabel: c.patientLabel,
    date: formatDate(c.createdAt),
    beforeDataUri: `data:image/png;base64,${beforePng.toString("base64")}`,
    afterDataUri: `data:image/png;base64,${afterPng.toString("base64")}`,
    logoDataUri,
  });

  const safeName = (c.patientLabel ?? "previa").replace(/[^\w-]+/g, "_");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeName}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
