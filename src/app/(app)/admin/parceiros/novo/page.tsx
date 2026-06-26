import { Card, CardTitle } from "@/components/ui/card";
import { NewPartnerForm } from "./form";

export default function NewPartnerPage() {
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Novo parceiro</h1>
        <p className="text-sm text-muted-light">
          Sem fluxo de e-mail — a senha inicial é gerada aqui e exibida uma
          única vez. Copie e repasse pelo canal certo. O parceiro será
          obrigado a trocar no primeiro acesso.
        </p>
      </div>
      <Card>
        <CardTitle className="mb-4">Dados</CardTitle>
        <NewPartnerForm />
      </Card>
    </div>
  );
}
