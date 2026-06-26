"use client";

import dynamic from "next/dynamic";

// react-konva is browser-only — disable SSR
export const CanvasEditor = dynamic(
  () => import("./canvas-editor").then((m) => m.CanvasEditor),
  { ssr: false, loading: () => <div className="text-sm text-muted-light">Carregando editor…</div> },
);

export type { CanvasEditorHandle } from "./canvas-editor";
