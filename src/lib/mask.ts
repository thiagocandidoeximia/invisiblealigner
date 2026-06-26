import sharp from "sharp";
import { pickTargetSize } from "./openai";

export type Target = { w: number; h: number };

/**
 * Letterbox an RGB image into target size with neutral gray padding.
 * Returns the padded buffer, the offset where the inner image was placed,
 * and the inner image dimensions (post-resize, pre-padding).
 */
export async function letterboxRgb(
  buf: Buffer,
  target: Target,
): Promise<{ buffer: Buffer; offset: { x: number; y: number }; inner: Target }> {
  const meta = await sharp(buf).metadata();
  const w = meta.width ?? target.w;
  const h = meta.height ?? target.h;
  const srcRatio = w / h;
  const tgtRatio = target.w / target.h;

  let newW: number, newH: number;
  if (srcRatio > tgtRatio) {
    newW = target.w;
    newH = Math.max(1, Math.round(target.w / srcRatio));
  } else {
    newH = target.h;
    newW = Math.max(1, Math.round(target.h * srcRatio));
  }
  const offX = Math.floor((target.w - newW) / 2);
  const offY = Math.floor((target.h - newH) / 2);

  const resized = await sharp(buf)
    .resize(newW, newH, { fit: "fill" })
    .toFormat("png")
    .toBuffer();

  const buffer = await sharp({
    create: {
      width: target.w,
      height: target.h,
      channels: 3,
      background: { r: 32, g: 32, b: 32 },
    },
  })
    .composite([{ input: resized, left: offX, top: offY }])
    .png()
    .toBuffer();

  return { buffer, offset: { x: offX, y: offY }, inner: { w: newW, h: newH } };
}

/**
 * Letterbox a single-channel mask (L) into target size.
 * Region outside the inner image becomes 0 (= keep, don't edit).
 */
export async function letterboxMaskL(
  maskL: Buffer,
  target: Target,
  offset: { x: number; y: number },
  inner: Target,
): Promise<Buffer> {
  const resized = await sharp(maskL)
    .resize(inner.w, inner.h, { fit: "fill", kernel: "nearest" })
    .toColorspace("b-w")
    .png()
    .toBuffer();

  // Sharp's `create` requires channels in {2,3,4}. Use 3 + grayscale to get L.
  return sharp({
    create: {
      width: target.w,
      height: target.h,
      channels: 3,
      background: { r: 0, g: 0, b: 0 },
    },
  })
    .composite([{ input: resized, left: offset.x, top: offset.y }])
    .grayscale()
    .removeAlpha()
    .png()
    .toBuffer();
}

/**
 * Build the RGBA mask the OpenAI images.edit endpoint expects:
 * alpha=0 where the model should edit, alpha=255 elsewhere.
 * RGB channels are ignored by the API; we fill with white.
 */
export async function buildAlphaMask(
  maskL: Buffer,
  size: Target,
): Promise<Buffer> {
  // Read the L mask as raw pixels
  const { data, info } = await sharp(maskL)
    .resize(size.w, size.h, { fit: "fill", kernel: "nearest" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Build RGBA: white pixels everywhere, alpha=0 where mask is bright (>127)
  const rgba = Buffer.alloc(info.width * info.height * 4);
  const channels = info.channels;
  for (let i = 0, j = 0; i < data.length; i += channels, j += 4) {
    const v = data[i];
    rgba[j] = 255;
    rgba[j + 1] = 255;
    rgba[j + 2] = 255;
    rgba[j + 3] = v > 127 ? 0 : 255;
  }

  return sharp(rgba, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png()
    .toBuffer();
}

/**
 * Heurística HSV (porta do `auto_teeth_mask` Python) — fallback quando o
 * usuário não pinta. Retorna um buffer L (single channel) com 255 onde
 * detectou dente, 0 caso contrário.
 */
export async function autoTeethMask(rgb: Buffer, size: Target): Promise<Buffer> {
  const { data, info } = await sharp(rgb)
    .resize(size.w, size.h, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const out = Buffer.alloc(info.width * info.height);

  for (let y = 0; y < info.height; y++) {
    const yFrac = y / info.height;
    const inRoi = yFrac > 0.1 && yFrac < 0.9;
    for (let x = 0; x < info.width; x++) {
      const xFrac = x / info.width;
      const inRoiX = xFrac > 0.05 && xFrac < 0.95;
      if (!inRoi || !inRoiX) continue;

      const i = (y * info.width + x) * 3;
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      const { h, s, v } = rgbToHsv(r, g, b);

      const bright = v > 130;
      const lowSat = s < 110;
      const warm = h < 40 || h > 150;

      if (bright && lowSat && warm) {
        out[y * info.width + x] = 255;
      }
    }
  }

  return sharp(out, {
    raw: { width: info.width, height: info.height, channels: 1 },
  })
    .png()
    .toBuffer();
}

function rgbToHsv(r: number, g: number, b: number) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 30; // OpenCV-style H in [0..180)
    if (h < 0) h += 180;
  }
  const s = max === 0 ? 0 : (d / max) * 255;
  return { h, s, v: max };
}

export { pickTargetSize };
