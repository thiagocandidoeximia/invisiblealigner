"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";

// Segment boundary for the authenticated app (generator, editor, history…).
// Contains a client crash (e.g. the konva editor) to a recoverable card instead
// of the bare white-screen "Application error".
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <Card className="mx-auto max-w-md space-y-3 text-center">
      <CardTitle>Algo deu errado nesta tela</CardTitle>
      <p className="text-sm text-muted-light">
        Ocorreu um erro inesperado. Você pode tentar de novo — seus dados não
        foram perdidos.
      </p>
      <div>
        <Button onClick={() => reset()}>Tentar novamente</Button>
      </div>
    </Card>
  );
}
