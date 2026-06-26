import { desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { consentTexts, users } from "@/lib/schema";
import { remaining } from "@/lib/quota";
import { GeneratorClient } from "./generator-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();
  if (!session) return null;

  const [consent, partner, leftThisMonth] = await Promise.all([
    db
      .select()
      .from(consentTexts)
      .orderBy(desc(consentTexts.publishedAt))
      .limit(1)
      .then((r) => r[0] ?? null),
    db
      .select({
        name: users.name,
        monthlyQuota: users.monthlyQuota,
      })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1)
      .then((r) => r[0]),
    remaining(session.user.id),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Prévia ortodôntica</h1>
        <p className="mt-1 text-sm text-muted-light">
          Reposicionamento de dentes preservando cor, forma, volume, lábios,
          gengiva e iluminação.
        </p>
        <p className="mt-1 text-xs text-silver-dark">{partner?.name}</p>
        {leftThisMonth !== null && (
          <p
            className={`mt-2 text-xs ${
              leftThisMonth <= 5 ? "text-amber-400" : "text-muted-light"
            }`}
          >
            {leftThisMonth > 0
              ? `Restam ${leftThisMonth} prévias neste mês (cota: ${partner?.monthlyQuota}).`
              : "Cota mensal esgotada — contate o administrador."}
          </p>
        )}
      </div>
      <GeneratorClient
        consent={consent}
        quotaExhausted={leftThisMonth === 0}
      />
    </div>
  );
}
