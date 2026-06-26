import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listPartners } from "../actions";
import { PartnersTable } from "./table";

export const dynamic = "force-dynamic";

export default async function PartnersPage() {
  const partners = await listPartners();
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold">Parceiros</h1>
          <p className="text-sm text-muted-light">
            {partners.length} cadastrado{partners.length === 1 ? "" : "s"}
          </p>
        </div>
        <Link href="/admin/parceiros/novo">
          <Button>Novo parceiro</Button>
        </Link>
      </div>
      <Card className="p-0 overflow-hidden">
        <PartnersTable rows={partners} />
      </Card>
    </div>
  );
}
