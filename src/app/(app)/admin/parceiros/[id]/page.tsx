import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { getBranding } from "@/lib/branding";
import { BrandingForm } from "./branding-form";

export const dynamic = "force-dynamic";

export default async function PartnerBrandingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [partner] = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  if (!partner) notFound();
  const branding = await getBranding(id);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">
          Co-branding · {partner.name}
        </h1>
        <p className="text-sm text-muted-light">
          Logo, cor e texto de rodapé que aparecem no PDF entregue ao paciente
          gerado pelas prévias deste parceiro.
        </p>
      </div>
      <Card>
        <CardTitle className="mb-4">Identidade visual</CardTitle>
        <BrandingForm partnerId={id} initial={branding} />
      </Card>
    </div>
  );
}
