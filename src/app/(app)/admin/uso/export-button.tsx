"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { exportUsageCsv } from "../actions";

export function ExportButton() {
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          const csv = await exportUsageCsv();
          const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `invisible-aligner_uso_${Date.now()}.csv`;
          a.click();
          URL.revokeObjectURL(a.href);
        })
      }
    >
      {isPending ? "Gerando…" : "Exportar CSV"}
    </Button>
  );
}
