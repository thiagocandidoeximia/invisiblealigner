import OpenAI from "openai";

export function openai() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY not set");
  return new OpenAI({ apiKey });
}

export const PROMPT = `\
You are an orthodontic preview tool. Edit the masked region of this clinical \
intraoral / smile photograph to show the SAME teeth after orthodontic \
alignment treatment with clear aligners.

# HARD CONSTRAINTS — must be followed exactly
1. ONLY reposition the existing teeth: align them in a natural arch, level \
   the incisal edges into a smooth harmonious curve, correct rotations, \
   tipping and minor crowding by repositioning only.
2. DO NOT change tooth color, shade, whiteness, translucency or gloss. \
   Preserve the exact same yellowish/grayish tint that is already there. \
   No whitening effect.
3. DO NOT change tooth shape, length, width, edge contour or proportions. \
   Each tooth must keep its current anatomy and dimensions.
4. DO NOT change tooth volume, thickness or size. No veneers, no crowns, \
   no bonding, no buildup.
5. DO NOT close gaps by adding material — only by repositioning. If a \
   diastema cannot be closed by repositioning alone, leave a smaller gap.
6. DO NOT modify lips, gums, tongue, palate, skin, hair, retractors, or \
   anything outside the masked region. Preserve the original lighting, \
   white balance, contrast, focus and background completely.
7. Preserve all natural imperfections that are not positional: stains, \
   small chips, edge wear, subtle shade variations between teeth, gum \
   recession or asymmetry.

# GOAL
Produce a realistic clinical preview that a dentist could show to a patient \
during an orthodontic evaluation. The patient must remain unmistakably \
recognizable as themselves; only the alignment is improved.

# FAIL CONDITIONS — if you cannot satisfy these, return the image unchanged
- Teeth look whiter or more uniform than the original.
- Tooth shape, length or width has changed.
- The result looks like cosmetic dentistry (veneers / lentes de contato) \
  instead of orthodontics.
- Lips, gums or face have been altered.
`;

export function buildPrompt(extraNotes?: string) {
  if (!extraNotes?.trim()) return PROMPT;
  return `${PROMPT}\n# CASE NOTES\n${extraNotes.trim()}\n`;
}

export const PRIMARY_MODEL = "gpt-image-2";
export const FALLBACK_MODEL = "gpt-image-1";
export const QUALITY = "medium" as const;

export const SUPPORTED_SIZES = [
  { w: 1024, h: 1024 },
  { w: 1536, h: 1024 },
  { w: 1024, h: 1536 },
] as const;

export type Size = `${number}x${number}`;

export function pickTargetSize(w: number, h: number) {
  const ratio = w / h;
  return SUPPORTED_SIZES.reduce((best, candidate) => {
    const bestDiff = Math.abs(best.w / best.h - ratio);
    const candDiff = Math.abs(candidate.w / candidate.h - ratio);
    return candDiff < bestDiff ? candidate : best;
  });
}
