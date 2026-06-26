import { eq } from "drizzle-orm";
import { db } from "./db";
import { partnerBranding } from "./schema";

export const DEFAULT_PRIMARY_COLOR = "#0B0C0E";
export const DEFAULT_FOOTER =
  "Simulação ilustrativa gerada por inteligência artificial. Esta imagem não constitui plano de tratamento, diagnóstico ou garantia de resultado. Consulte sempre seu ortodontista.";

export type BrandingProfile = {
  userId: string;
  logoPath: string | null;
  primaryColor: string;
  footerText: string;
};

export async function getBranding(userId: string): Promise<BrandingProfile> {
  const [row] = await db
    .select()
    .from(partnerBranding)
    .where(eq(partnerBranding.userId, userId))
    .limit(1);
  return {
    userId,
    logoPath: row?.logoPath ?? null,
    primaryColor: row?.primaryColor ?? DEFAULT_PRIMARY_COLOR,
    footerText: row?.footerText ?? DEFAULT_FOOTER,
  };
}
