"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword } from "./actions";

export function ChangePasswordForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const next = String(fd.get("next") ?? "");
    const confirm = String(fd.get("confirm") ?? "");
    if (next.length < 8) {
      setError("Senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (next !== confirm) {
      setError("Confirmação não confere.");
      return;
    }
    startTransition(async () => {
      const res = await changePassword(fd);
      if (res?.error) {
        setError(res.error);
        return;
      }
      // Password changed and session cleared server-side — re-login with the new one.
      router.push("/login?changed=1");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="current">Senha atual</Label>
        <Input id="current" name="current" type="password" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="next">Nova senha (mín. 8 caracteres)</Label>
        <Input id="next" name="next" type="password" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm">Confirme a nova senha</Label>
        <Input id="confirm" name="confirm" type="password" required />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <Button type="submit" variant="primary" className="w-full" disabled={isPending}>
        {isPending ? "Salvando..." : "Salvar nova senha"}
      </Button>
    </form>
  );
}
