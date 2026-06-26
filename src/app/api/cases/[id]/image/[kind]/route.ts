import { auth } from "@/lib/auth";
import { getCaseForUser } from "@/lib/cases";
import { downloadBytes } from "@/lib/storage";

export const runtime = "nodejs";

type Kind = "source" | "result" | "composite";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; kind: Kind }> },
) {
  const session = await auth();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const { id, kind } = await params;
  if (!["source", "result", "composite"].includes(kind)) {
    return new Response("Bad kind", { status: 400 });
  }

  const c = await getCaseForUser(id, session.user.id);
  if (!c) return new Response("Not found", { status: 404 });

  const path =
    kind === "source"
      ? c.sourcePath
      : kind === "result"
        ? c.resultPath
        : c.compositePath;
  if (!path) return new Response("No image", { status: 404 });

  const data = await downloadBytes(path);
  if (!data) return new Response("Not found", { status: 404 });

  const url = new URL(req.url);
  const download = url.searchParams.get("download") === "1";
  const wParam = url.searchParams.get("w");
  const width = wParam
    ? Math.min(2048, Math.max(64, parseInt(wParam, 10) || 0))
    : 0;

  // Case images are immutable once generated, so we can resize on the fly and
  // cache hard. Thumbnails (?w=) come back as compact WebP — the full-res PNGs
  // were several MB each, which made the history grid crawl.
  let body: Buffer = data;
  let contentType = "image/png";
  if (width && !download) {
    try {
      const sharp = (await import("sharp")).default;
      body = await sharp(data)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
      contentType = "image/webp";
    } catch {
      body = data;
      contentType = "image/png";
    }
  }

  const headers: Record<string, string> = {
    "Content-Type": contentType,
    // Short private cache: still fast within a session, but a deleted/purged
    // case stops being served from cache within an hour (LGPD retention).
    "Cache-Control": "private, max-age=3600, must-revalidate",
  };
  if (download) {
    const baseName = (c.patientLabel ?? "previa").replace(/[^\w-]+/g, "_");
    headers["Content-Disposition"] = `attachment; filename="${baseName}-${kind}.png"`;
  }
  return new Response(new Uint8Array(body), { headers });
}
