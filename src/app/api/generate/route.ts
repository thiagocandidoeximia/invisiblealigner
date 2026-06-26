import { desc } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { saveCase } from "@/lib/cases";
import { buildComposite, cropLetterbox } from "@/lib/composite";
import { db } from "@/lib/db";
import { consentTexts } from "@/lib/schema";
import { buildAlphaMask, autoTeethMask, letterboxRgb, letterboxMaskL } from "@/lib/mask";
import {
  buildPrompt,
  FALLBACK_MODEL,
  openai,
  PRIMARY_MODEL,
  pickTargetSize,
  QUALITY,
  type Size,
} from "@/lib/openai";
import { finalizeGeneration, reserveGeneration } from "@/lib/quota";
import { enforce as enforceRateLimit, RateLimitError } from "@/lib/rate-limit";
import { logEvent } from "@/lib/usage";
import { toFile } from "openai";

export const runtime = "nodejs";
export const maxDuration = 60;

async function currentConsentVersion(): Promise<string | null> {
  const [row] = await db
    .select({ v: consentTexts.version })
    .from(consentTexts)
    .orderBy(desc(consentTexts.publishedAt))
    .limit(1);
  return row?.v ?? null;
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    await enforceRateLimit(session.user.id);
  } catch (e) {
    if (e instanceof RateLimitError) {
      return Response.json(
        {
          error: `Muitas gerações em pouco tempo. Tente novamente em ${e.retryAfterSec}s.`,
        },
        { status: 429, headers: { "Retry-After": String(e.retryAfterSec) } },
      );
    }
    return Response.json({ error: String(e) }, { status: 403 });
  }

  let modelUsed: string = PRIMARY_MODEL;
  let sizeStr: string = "1024x1024";
  let reservationId: string | null = null;

  try {
    const form = await req.formData();
    const imageBlob = form.get("image");
    const maskBlob = form.get("mask");
    const extraNotes = String(form.get("notes") ?? "");
    const consentVersion = String(form.get("consentVersion") ?? "");
    const patientLabel = String(form.get("patientLabel") ?? "").trim() || null;

    if (!(imageBlob instanceof Blob)) {
      return Response.json({ error: "image ausente" }, { status: 400 });
    }

    const current = await currentConsentVersion();
    if (!current) {
      return Response.json(
        { error: "Termo de consentimento não publicado." },
        { status: 412 },
      );
    }
    if (consentVersion !== current) {
      return Response.json(
        {
          error:
            "Termo de consentimento foi atualizado. Recarregue a página e revise.",
        },
        { status: 412 },
      );
    }

    // Reserve a quota slot atomically before the expensive OpenAI call.
    const reservation = await reserveGeneration(session.user.id);
    if (!reservation.ok) {
      return Response.json(
        {
          error:
            reservation.reason === "quota"
              ? "Quota mensal esgotada. Contate o administrador."
              : "Usuário inativo.",
        },
        { status: reservation.reason === "quota" ? 429 : 403 },
      );
    }
    reservationId = reservation.id;

    const imageBuf = Buffer.from(await imageBlob.arrayBuffer());

    // Detect source size to pick target
    const sharpModule = (await import("sharp")).default;
    const meta = await sharpModule(imageBuf).metadata();
    const target = pickTargetSize(meta.width ?? 1024, meta.height ?? 1024);
    sizeStr = `${target.w}x${target.h}` as Size;

    // Letterbox source image
    const { buffer: apiImage, offset, inner } = await letterboxRgb(
      imageBuf,
      target,
    );

    // Either use the painted mask or auto-detect.
    let maskL: Buffer;
    if (maskBlob instanceof Blob && maskBlob.size > 0) {
      const maskBuf = Buffer.from(await maskBlob.arrayBuffer());
      // The painted mask is a PNG with white-on-transparent. Convert to L.
      // We'll resize to inner size then letterbox to full target.
      const innerL = await sharpModule(maskBuf)
        .resize(inner.w, inner.h, { fit: "fill", kernel: "nearest" })
        .extractChannel("alpha")
        .toBuffer()
        .catch(async () => {
          // If no alpha (e.g. raw black/white PNG), use grayscale luminance.
          return sharpModule(maskBuf)
            .resize(inner.w, inner.h, { fit: "fill", kernel: "nearest" })
            .grayscale()
            .removeAlpha()
            .toBuffer();
        });
      maskL = await letterboxMaskL(innerL, target, offset, inner);
    } else {
      // Auto-detect on the letterboxed image
      maskL = await autoTeethMask(apiImage, target);
    }

    const alphaMask = await buildAlphaMask(maskL, target);

    const promptText = buildPrompt(extraNotes);

    const client = openai();
    const [imageFile, maskFile] = await Promise.all([
      toFile(apiImage, "input.png", { type: "image/png" }),
      toFile(alphaMask, "mask.png", { type: "image/png" }),
    ]);

    const callImagesEdit = (model: string) =>
      client.images.edit({
        model,
        image: imageFile,
        mask: maskFile,
        prompt: promptText,
        // The OpenAI SDK types restrict the union; cast safely — we control the value.
        size: sizeStr as "1024x1024" | "1536x1024" | "1024x1536",
        quality: QUALITY,
        n: 1,
      });

    let result;
    try {
      result = await callImagesEdit(PRIMARY_MODEL);
    } catch (err) {
      const msg = String(err).toLowerCase();
      if (
        msg.includes("must be verified") ||
        msg.includes("verify organization")
      ) {
        modelUsed = FALLBACK_MODEL;
        result = await callImagesEdit(FALLBACK_MODEL);
      } else {
        throw err;
      }
    }

    const item = result.data?.[0];
    if (!item?.b64_json) {
      throw new Error("Resposta vazia da API.");
    }

    // Decode result + build a displayable variant (crop letterbox + match
    // source aspect) and a labeled composite. Persist the case.
    const resultLetterboxedBuf = Buffer.from(item.b64_json, "base64");
    const finalW = meta.width ?? target.w;
    const finalH = meta.height ?? target.h;
    const resultBuf = await cropLetterbox(
      resultLetterboxedBuf,
      offset,
      inner,
      finalW,
      finalH,
    );
    const compositeBuf = await buildComposite(imageBuf, resultBuf);

    const caseId = await saveCase({
      userId: session.user.id,
      patientLabel,
      consentVersion,
      source: imageBuf,
      result: resultBuf,
      composite: compositeBuf,
      notes: extraNotes || null,
      model: modelUsed,
      size: sizeStr,
      quality: QUALITY,
    });

    await finalizeGeneration(reservationId, {
      success: true,
      model: modelUsed,
      size: sizeStr,
      quality: QUALITY,
      consentVersion: consentVersion,
      caseId,
    });

    return Response.json({
      model: modelUsed,
      size: sizeStr,
      b64: resultBuf.toString("base64"),
      caseId,
      offset,
      inner,
      target,
    });
  } catch (e: unknown) {
    const err = e instanceof Error ? e.message : String(e);
    if (reservationId) {
      await finalizeGeneration(reservationId, {
        success: false,
        model: modelUsed,
        size: sizeStr,
        quality: QUALITY,
        error: err.slice(0, 300),
      });
    } else {
      await logEvent({
        userId: session.user.id,
        model: modelUsed,
        size: sizeStr,
        quality: QUALITY,
        success: false,
        error: err.slice(0, 300),
      });
    }
    return Response.json({ error: err }, { status: 500 });
  }
}

