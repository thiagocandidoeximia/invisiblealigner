"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { deleteCaseAction } from "./actions";

export function DeleteCaseButton({ caseId }: { caseId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      variant="danger"
      disabled={isPending}
      onClick={() => {
        if (!confirm("Excluir este caso e suas imagens permanentemente?")) return;
        startTransition(async () => {
          const fd = new FormData();
          fd.set("caseId", caseId);
          await deleteCaseAction(fd);
          router.push("/historico");
          router.refresh();
        });
      }}
    >
      Excluir caso
    </Button>
  );
}
