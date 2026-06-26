import Link from "next/link";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getKpis, getCurrentConsent } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const [kpis, consent] = await Promise.all([getKpis(), getCurrentConsent()]);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Painel administrativo</h1>
        <p className="text-sm text-muted-light">
          Visão geral do mês corrente e atalhos.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi title="Parceiros ativos" value={kpis.activeUsers} />
        <Kpi title="Gerações no mês" value={kpis.monthTotal} />
        <Kpi title="Sucessos" value={kpis.monthSuccess} />
        <Kpi title="Casos salvos" value={kpis.monthCases} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="space-y-3">
          <CardTitle>Parceiros</CardTitle>
          <CardDescription>
            Cadastre, edite cota, desative ou resete senha.
          </CardDescription>
          <div className="flex gap-2">
            <Link href="/admin/parceiros">
              <Button variant="secondary">Ver todos</Button>
            </Link>
            <Link href="/admin/parceiros/novo">
              <Button>Novo parceiro</Button>
            </Link>
          </div>
        </Card>

        <Card className="space-y-3">
          <CardTitle>Uso</CardTitle>
          <CardDescription>
            Eventos detalhados de geração e export CSV.
          </CardDescription>
          <Link href="/admin/uso">
            <Button variant="secondary">Ver uso</Button>
          </Link>
        </Card>
      </div>

      <Card className="space-y-3">
        <CardTitle>Termo de consentimento</CardTitle>
        <CardDescription>
          Texto exibido ao dentista antes de cada geração. Cada publicação
          gera uma versão nova; eventos passados ficam vinculados à versão
          que estava ativa quando rodaram.
        </CardDescription>
        {consent ? (
          <div className="space-y-1">
            <p className="text-xs text-muted-light">
              Versão atual: <code>{consent.version}</code>
            </p>
            <pre className="whitespace-pre-wrap text-sm text-silver-light">
              {consent.body}
            </pre>
          </div>
        ) : (
          <p className="text-sm text-red-400">
            ⚠️ Nenhum texto publicado ainda. Publique antes de liberar
            parceiros — a geração depende disso.
          </p>
        )}
        <Link href="/admin/consent">
          <Button variant="secondary">Editar / publicar nova versão</Button>
        </Link>
      </Card>
    </div>
  );
}

function Kpi({ title, value }: { title: string; value: number | string }) {
  return (
    <Card className="space-y-1">
      <p className="text-xs uppercase tracking-wider text-silver-dark">
        {title}
      </p>
      <p className="text-3xl font-bold">{value}</p>
    </Card>
  );
}
