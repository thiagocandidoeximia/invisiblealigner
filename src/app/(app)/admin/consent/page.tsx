import { Card, CardTitle } from "@/components/ui/card";
import { getCurrentConsent } from "../actions";
import { ConsentForm } from "./form";

export const dynamic = "force-dynamic";

export default async function ConsentPage() {
  const current = await getCurrentConsent();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Termo de consentimento</h1>
        <p className="text-sm text-muted-light">
          Cada publicação gera uma nova versão imutável. Eventos passados
          continuam referenciando a versão que estava ativa quando rodaram —
          é a trilha de auditoria LGPD.
        </p>
      </div>
      <Card>
        <CardTitle className="mb-4">
          {current
            ? `Versão atual: ${current.version}`
            : "Nenhuma versão publicada"}
        </CardTitle>
        <ConsentForm initialBody={current?.body ?? ""} />
      </Card>
    </div>
  );
}
