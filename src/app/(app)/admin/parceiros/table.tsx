"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import {
  deactivatePartner,
  reactivatePartner,
  resetPartnerPassword,
  type PartnerListRow,
} from "../actions";

export function PartnersTable({ rows }: { rows: PartnerListRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reveal, setReveal] = useState<{ id: string; password: string } | null>(null);
  const [, startTransition] = useTransition();

  async function onDeactivate(id: string) {
    if (!confirm("Desativar este parceiro? O acesso fica bloqueado.")) return;
    setBusyId(id);
    const fd = new FormData();
    fd.append("id", id);
    await deactivatePartner(fd);
    setBusyId(null);
    startTransition(() => router.refresh());
  }

  async function onReactivate(id: string) {
    setBusyId(id);
    const fd = new FormData();
    fd.append("id", id);
    await reactivatePartner(fd);
    setBusyId(null);
    startTransition(() => router.refresh());
  }

  async function onReset(id: string) {
    if (
      !confirm(
        "Resetar a senha? A nova senha será exibida UMA vez — copie e repasse pelo canal certo.",
      )
    )
      return;
    setBusyId(id);
    const fd = new FormData();
    fd.append("id", id);
    const res = await resetPartnerPassword(fd);
    setBusyId(null);
    if (res.ok && res.newPassword) {
      setReveal({ id, password: res.newPassword });
    }
  }

  return (
    <div className="overflow-x-auto">
      {reveal && (
        <div className="border-b border-silver/20 bg-surface-light p-4 text-sm">
          <p className="font-semibold text-silver">
            Senha temporária gerada — válida até a primeira troca:
          </p>
          <div className="mt-2 flex items-center gap-3">
            <code className="rounded bg-black px-3 py-1.5 text-base text-white">
              {reveal.password}
            </code>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigator.clipboard.writeText(reveal.password)}
            >
              Copiar
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setReveal(null)}>
              Fechei
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-light">
            Repasse por canal seguro. Se perder, gere nova com &quot;Resetar
            senha&quot;.
          </p>
        </div>
      )}
      <table className="w-full text-sm">
        <thead className="bg-surface-light text-xs uppercase tracking-wider text-silver-dark">
          <tr>
            <th className="px-4 py-3 text-left">Nome</th>
            <th className="px-4 py-3 text-left">E-mail</th>
            <th className="px-4 py-3 text-left">Cota</th>
            <th className="px-4 py-3 text-left">Usado mês</th>
            <th className="px-4 py-3 text-left">Total</th>
            <th className="px-4 py-3 text-left">Último uso</th>
            <th className="px-4 py-3 text-left">Status</th>
            <th className="px-4 py-3 text-left">Ações</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const overQuota =
              p.monthlyQuota !== null && p.usedThisMonth >= p.monthlyQuota;
            return (
              <tr
                key={p.id}
                className="border-t border-white/5 hover:bg-surface-light"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span>{p.name}</span>
                    {p.role === "admin" && (
                      <span className="rounded bg-silver-dark px-1.5 py-0.5 text-[10px] font-bold uppercase text-black">
                        admin
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-light">{p.email}</td>
                <td className="px-4 py-3">
                  {p.monthlyQuota === null ? "—" : p.monthlyQuota}
                </td>
                <td
                  className={`px-4 py-3 ${overQuota ? "text-red-400" : ""}`}
                >
                  {p.usedThisMonth}
                </td>
                <td className="px-4 py-3 text-muted-light">{p.totalUses}</td>
                <td className="px-4 py-3 text-muted-light">
                  {p.lastSeen ? formatDate(p.lastSeen) : "—"}
                </td>
                <td className="px-4 py-3">
                  {!p.active ? (
                    <span className="text-red-400">Inativo</span>
                  ) : p.mustChangePassword ? (
                    <span className="text-amber-400">Aguardando troca</span>
                  ) : (
                    <span className="text-green-400">Ativo</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    <Link href={`/admin/parceiros/${p.id}`}>
                      <Button variant="ghost" size="sm">
                        Co-branding
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onReset(p.id)}
                      disabled={busyId === p.id}
                    >
                      Resetar senha
                    </Button>
                    {p.active ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDeactivate(p.id)}
                        disabled={busyId === p.id}
                      >
                        Desativar
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onReactivate(p.id)}
                        disabled={busyId === p.id}
                      >
                        Reativar
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
          {!rows.length && (
            <tr>
              <td
                colSpan={8}
                className="px-4 py-8 text-center text-muted-light"
              >
                Nenhum parceiro cadastrado.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
