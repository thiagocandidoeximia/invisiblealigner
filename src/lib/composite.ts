import sharp from "sharp";

/**
 * Generate a labeled side-by-side composite (ANTES | DEPOIS).
 * Both images are scaled to the same height.
 */
export async function buildComposite(
  before: Buffer,
  after: Buffer,
): Promise<Buffer> {
  const [bMeta, aMeta] = await Promise.all([
    sharp(before).metadata(),
    sharp(after).metadata(),
  ]);
  const targetH = Math.max(bMeta.height ?? 768, aMeta.height ?? 768);
  const [bw, ah] = await Promise.all([
    sharp(before).resize({ height: targetH }).png().toBuffer({ resolveWithObject: true }),
    sharp(after).resize({ height: targetH }).png().toBuffer({ resolveWithObject: true }),
  ]);

  const gap = 12;
  const labelH = Math.max(32, Math.floor(targetH / 22));
  const totalW = bw.info.width + ah.info.width + gap;
  const totalH = targetH + labelH;

  const svg = `
    <svg width="${totalW}" height="${labelH}">
      <rect width="${totalW}" height="${labelH}" fill="#000"/>
      <text x="16" y="${Math.floor(labelH * 0.7)}" fill="#f0f0f0"
            font-family="Helvetica,Arial,sans-serif" font-weight="bold"
            font-size="${Math.floor(labelH * 0.6)}">ANTES</text>
      <text x="${bw.info.width + gap + 16}" y="${Math.floor(labelH * 0.7)}"
            fill="#f0f0f0" font-family="Helvetica,Arial,sans-serif"
            font-weight="bold" font-size="${Math.floor(labelH * 0.6)}">DEPOIS</text>
    </svg>`;

  return sharp({
    create: {
      width: totalW,
      height: totalH,
      channels: 3,
      background: { r: 0, g: 0, b: 0 },
    },
  })
    .composite([
      { input: Buffer.from(svg), top: 0, left: 0 },
      { input: bw.data, top: labelH, left: 0 },
      { input: ah.data, top: labelH, left: bw.info.width + gap },
    ])
    .png()
    .toBuffer();
}

/**
 * Crop the letterbox padding from a generated image and resize it back to the
 * original source dimensions so the partner sees the result at native ratio.
 */
export async function cropLetterbox(
  resultLetterboxed: Buffer,
  offset: { x: number; y: number },
  inner: { w: number; h: number },
  finalW: number,
  finalH: number,
): Promise<Buffer> {
  return sharp(resultLetterboxed)
    .extract({
      left: offset.x,
      top: offset.y,
      width: inner.w,
      height: inner.h,
    })
    .resize(finalW, finalH, { fit: "fill" })
    .png()
    .toBuffer();
}
