"use client";

import { useCallback, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  onPick: (file: File) => void;
  disabled?: boolean;
};

export function UploadZone({ onPick, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const handle = useCallback(
    (file: File | null) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) return;
      if (file.size > 10 * 1024 * 1024) {
        alert("Imagem muito grande (máx. 10 MB).");
        return;
      }
      onPick(file);
    },
    [onPick],
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        handle(e.dataTransfer.files?.[0] ?? null);
      }}
      onClick={() => !disabled && inputRef.current?.click()}
      className={cn(
        "flex h-48 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-white/15 bg-surface text-center transition",
        drag && "border-silver bg-surface-light",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <p className="text-sm font-semibold uppercase tracking-wider">
        Clique ou arraste a foto do paciente
      </p>
      <p className="mt-1 text-xs text-muted-light">JPG ou PNG, até 10 MB</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        className="hidden"
        onChange={(e) => handle(e.target.files?.[0] ?? null)}
      />
    </div>
  );
}
