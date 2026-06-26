import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getCaseForUser } from "@/lib/cases";
import { Card, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";
import { DeleteCaseButton } from "./delete-button";

export const dynamic = "force-dynamic";

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");
  const { caseId } = await params;
  const c = await getCaseForUser(caseId, session.user.id);
  if (!c) {
    return (
      <Card>
        <p className="text-sm text-red-400">Caso não encontrado.</p>
        <Link href="/historico" className="text-sm underline">
          Voltar
        </Link>
      </Card>
    );
  }

  const before = `/api/cases/${c.id}/image/source?w=1280`;
  const after = `/api/cases/${c.id}/image/result?w=1280`;
  const composite = `/api/cases/${c.id}/image/composite`;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold">
            {c.patientLabel ?? "(sem referência)"}
          </h1>
          <p className="text-sm text-muted-light">
            {formatDateTime(c.createdAt)} · {c.model} · {c.size}
          </p>
          {c.deleteAt && (
            <p className="text-xs text-silver-dark">
              Purga automática em {formatDateTime(c.deleteAt)}
            </p>
          )}
        </div>
        <DeleteCaseButton caseId={c.id} />
      </div>

      <Card className="space-y-4">
        <CardTitle>Antes / Depois</CardTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs uppercase tracking-wider text-silver">
              ANTES
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={before} alt="Antes" className="w-full rounded-md" />
          </div>
          <div>
            <p className="mb-1 text-xs uppercase tracking-wider text-silver">
              DEPOIS
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={after} alt="Depois" className="w-full rounded-md" />
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href={`${composite}?download=1`} download>
            <Button>Baixar antes/depois</Button>
          </a>
          <a href={`${after}?download=1`} download>
            <Button variant="secondary">Baixar só o resultado</Button>
          </a>
          <Link href={`/api/cases/${c.id}/pdf`}>
            <Button variant="secondary">Baixar PDF</Button>
          </Link>
        </div>
      </Card>

      {c.notes && (
        <Card className="space-y-2">
          <CardTitle>Notas</CardTitle>
          <p className="text-sm whitespace-pre-wrap text-silver-light">
            {c.notes}
          </p>
        </Card>
      )}

      <Card className="space-y-2">
        <CardTitle>Auditoria de consentimento</CardTitle>
        <p className="text-sm text-muted-light">
          Versão do termo confirmada no momento da geração:{" "}
          <code>{c.consentTextVersion ?? "—"}</code>
        </p>
      </Card>
    </div>
  );
}
