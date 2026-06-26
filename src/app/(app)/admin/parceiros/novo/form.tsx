"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createPartner } from "../../actions";

export function NewPartnerForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ password: string; email: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "");
    startTransition(async () => {
      const res = await createPartner(fd);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCreated({ password: res.initialPassword, email });
      router.refresh();
    });
  }

  if (created) {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-silver/40 bg-black p-4">
          <p className="text-sm font-semibold uppercase tracking-wider text-silver">
            Parceiro criado. Senha temporária:
          </p>
          <div className="mt-3 flex items-center gap-3">
            <code className="rounded bg-surface px-4 py-2 text-lg">
              {created.password}
            </code>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigator.clipboard.writeText(created.password)}
            >
              Copiar
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-light">
            Repasse para <strong>{created.email}</strong> por canal seguro.
            Esta senha NÃO será exibida novamente. Se perder, abra a tabela e
            clique em &quot;Resetar senha&quot;.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setCreated(null);
            }}
          >
            Cadastrar outro
          </Button>
          <Button onClick={() => router.push("/admin/parceiros")}>
            Voltar à lista
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name">Nome</Label>
        <Input id="name" name="name" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="email">E-mail</Label>
        <Input id="email" name="email" type="email" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="monthlyQuota">Cota mensal (vazio = ilimitado)</Label>
        <Input
          id="monthlyQuota"
          name="monthlyQuota"
          type="number"
          min={0}
          placeholder="Ex.: 100"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="role">Papel</Label>
        <select
          id="role"
          name="role"
          defaultValue="partner"
          className="h-10 w-full rounded-md border border-white/15 bg-surface px-3 text-sm"
        >
          <option value="partner">Parceiro</option>
          <option value="admin">Administrador</option>
        </select>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? "Cadastrando…" : "Cadastrar e gerar senha"}
      </Button>
    </form>
  );
}
