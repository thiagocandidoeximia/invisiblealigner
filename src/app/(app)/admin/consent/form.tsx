"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { publishConsentText } from "../actions";

export function ConsentForm({ initialBody }: { initialBody: string }) {
  const router = useRouter();
  const [body, setBody] = useState(initialBody);
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null);
    const fd = new FormData();
    fd.set("body", body);
    startTransition(async () => {
      const res = await publishConsentText(fd);
      if (!res.ok) {
        setMsg(res.error ?? "Falha ao publicar.");
        return;
      }
      setMsg("Nova versão publicada.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={12}
        className="w-full rounded-md border border-white/15 bg-surface p-3 text-sm font-mono focus:outline-none focus:border-silver"
        placeholder="Exemplo: 'Confirmo que tenho consentimento expresso do paciente para processar esta imagem com fins de simulação ortodôntica…'"
        required
      />
      {msg && <p className="text-sm text-silver">{msg}</p>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Publicando…" : "Publicar nova versão"}
      </Button>
    </form>
  );
}
