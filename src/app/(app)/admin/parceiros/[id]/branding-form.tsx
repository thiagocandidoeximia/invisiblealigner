"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BrandingProfile } from "@/lib/branding";
import { uploadLogo, saveBrandingAction } from "./actions";

export function BrandingForm({
  partnerId,
  initial,
}: {
  partnerId: string;
  initial: BrandingProfile;
}) {
  const router = useRouter();
  const [color, setColor] = useState(initial.primaryColor);
  const [footer, setFooter] = useState(initial.footerText);
  const [logo, setLogo] = useState<File | null>(null);
  const [logoPath, setLogoPath] = useState<string | null>(initial.logoPath);
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      let nextLogoPath = logoPath;
      if (logo) {
        const fd = new FormData();
        fd.set("file", logo);
        const up = await uploadLogo(partnerId, fd);
        if (!up.ok) {
          setMsg(up.error ?? "Falha no upload.");
          return;
        }
        nextLogoPath = up.path;
        setLogoPath(up.path);
      }
      const data = new FormData();
      data.set("partnerId", partnerId);
      data.set("primaryColor", color);
      data.set("footerText", footer);
      if (nextLogoPath) data.set("logoPath", nextLogoPath);
      const res = await saveBrandingAction(data);
      if (!res.ok) {
        setMsg(res.error ?? "Falha ao salvar.");
        return;
      }
      setMsg("Salvo.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="logo">Logo (PNG, JPG ou WebP — máx. 1 MB)</Label>
        <input
          id="logo"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => setLogo(e.target.files?.[0] ?? null)}
          className="block text-sm"
        />
        {logoPath && !logo && (
          <p className="text-xs text-muted-light">
            Logo atual armazenado. Selecione um arquivo pra substituir.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="color">Cor primária</Label>
        <div className="flex items-center gap-3">
          <input
            id="color"
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-10 w-16 cursor-pointer rounded border border-white/15 bg-transparent"
          />
          <Input
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="max-w-xs"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="footer">Rodapé do PDF</Label>
        <textarea
          id="footer"
          value={footer}
          onChange={(e) => setFooter(e.target.value)}
          rows={5}
          className="w-full rounded-md border border-white/15 bg-surface p-3 text-sm focus:outline-none focus:border-silver"
        />
      </div>

      {msg && <p className="text-sm text-silver">{msg}</p>}

      <Button type="submit" disabled={isPending}>
        {isPending ? "Salvando…" : "Salvar"}
      </Button>
    </form>
  );
}
