import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listCasesFor } from "@/lib/cases";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HistoricoPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");
  const { q } = await searchParams;
  const list = await listCasesFor(session.user.id, q?.trim() || undefined);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Histórico de prévias</h1>
        <p className="text-sm text-muted-light">
          Casos salvos com consentimento. Cada caso é purgado automaticamente
          após 90 dias.
        </p>
      </div>

      <form className="max-w-sm">
        <Input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Buscar por nome do paciente"
        />
      </form>

      {!list.length ? (
        <Card>
          <p className="text-sm text-muted-light">
            {q
              ? "Nenhum caso encontrado."
              : "Nenhum caso salvo ainda. As próximas prévias com consentimento aparecem aqui."}
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => (
            <Link
              key={c.id}
              href={`/historico/${c.id}`}
              className="block rounded-lg border border-white/10 bg-surface overflow-hidden hover:border-silver transition"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/cases/${c.id}/image/composite?w=480`}
                alt={c.patientLabel ?? "Caso"}
                loading="lazy"
                className="w-full aspect-[2/1] object-cover"
              />
              <div className="p-4 space-y-1">
                <p className="text-sm font-semibold">
                  {c.patientLabel ?? "(sem referência)"}
                </p>
                <p className="text-xs text-muted-light">
                  {formatDate(c.createdAt)} · {c.size}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
