import { Card, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";
import { listRecentEvents } from "../actions";
import { ExportButton } from "./export-button";

export const dynamic = "force-dynamic";

export default async function AdminUsagePage() {
  const events = await listRecentEvents(200);
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold">Uso detalhado</h1>
          <p className="text-sm text-muted-light">
            Eventos recentes (até 200). Para histórico completo, use o export.
          </p>
        </div>
        <ExportButton />
      </div>
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-light text-xs uppercase tracking-wider text-silver-dark">
              <tr>
                <th className="px-4 py-3 text-left">Quando</th>
                <th className="px-4 py-3 text-left">Parceiro</th>
                <th className="px-4 py-3 text-left">Modelo</th>
                <th className="px-4 py-3 text-left">Tamanho</th>
                <th className="px-4 py-3 text-left">Resultado</th>
                <th className="px-4 py-3 text-left">Erro</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="border-t border-white/5">
                  <td className="px-4 py-3 whitespace-nowrap text-muted-light">
                    {e.ts ? formatDateTime(e.ts) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{e.userName ?? "—"}</div>
                    <div className="text-xs text-muted-light">{e.userEmail}</div>
                  </td>
                  <td className="px-4 py-3">{e.model}</td>
                  <td className="px-4 py-3">{e.size}</td>
                  <td className="px-4 py-3">
                    {e.success ? (
                      <span className="text-green-400">OK</span>
                    ) : (
                      <span className="text-red-400">Erro</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-light">
                    {e.error ?? "—"}
                  </td>
                </tr>
              ))}
              {!events.length && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-light">
                    Nenhum evento ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
