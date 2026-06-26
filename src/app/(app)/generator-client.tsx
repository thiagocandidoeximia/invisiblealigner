"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { UploadZone } from "@/components/editor/upload-zone";
import {
  CanvasEditor,
  type CanvasEditorHandle,
} from "@/components/editor/canvas-editor-dynamic";

type GenerationResult = {
  model: string;
  size: string;
  b64: string;
  offset: { x: number; y: number };
  inner: { w: number; h: number };
  target: { w: number; h: number };
};

type ConsentVersion = { version: string; body: string } | null;

export function GeneratorClient({
  consent,
  quotaExhausted,
}: {
  consent: ConsentVersion;
  quotaExhausted: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [brush, setBrush] = useState(30);
  const [notes, setNotes] = useState("");
  const [patientLabel, setPatientLabel] = useState("");
  const [consentChecked, setConsentChecked] = useState(false);
  const [showConsent, setShowConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const editorRef = useRef<CanvasEditorHandle>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestMsg, setSuggestMsg] = useState<string | null>(null);
  // Advanced mode reveals the konva brush editor. Default flow sends the whole
  // photo (server auto-detects the teeth region), so the editor never mounts.
  const [advanced, setAdvanced] = useState(false);

  async function suggestRegion() {
    if (!imgUrl) return;
    setSuggesting(true);
    setSuggestMsg(null);
    try {
      const { buildSuggestedMask } = await import("@/lib/face");
      const im = await loadImage(imgUrl);
      const blob = await buildSuggestedMask(im);
      if (!blob) {
        setSuggestMsg(
          "Não consegui detectar o rosto. Pinte manualmente os dentes.",
        );
        editorRef.current?.setSuggestion(null);
      } else {
        editorRef.current?.setSuggestion(blob);
        setSuggestMsg("Sugestão aplicada — refine com o pincel se precisar.");
      }
    } catch (e) {
      setSuggestMsg(`Falha na detecção: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSuggesting(false);
    }
  }

  useEffect(() => {
    if (!file) {
      setImgUrl(null);
      setDims(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImgUrl(url);
    const im = new window.Image();
    im.onload = () => setDims({ w: im.naturalWidth, h: im.naturalHeight });
    im.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const canGenerate =
    !!file && !!consent && consentChecked && !busy && !quotaExhausted;

  async function onGenerate() {
    if (!canGenerate || !file || !consent) return;
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const mask = await editorRef.current?.exportMask();
      if (mask) fd.append("mask", mask, "mask.png");
      if (notes.trim()) fd.append("notes", notes.trim());
      if (patientLabel.trim()) fd.append("patientLabel", patientLabel.trim());
      fd.append("consentVersion", consent.version);

      const res = await fetch("/api/generate", { method: "POST", body: fd });
      if (!res.ok) {
        const e = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(e.error ?? "Falha na geração.");
      }
      const data: GenerationResult = await res.json();
      setResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function downloadResult() {
    if (!result) return;
    const bin = atob(result.b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: "image/png" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `previa-${Date.now()}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function downloadComposite() {
    if (!result || !imgUrl) return;
    const before = await loadImage(imgUrl);
    const after = await loadImage(`data:image/png;base64,${result.b64}`);

    const w = before.naturalWidth;
    const h = before.naturalHeight;
    const gap = 12;
    const labelH = Math.max(32, Math.floor(h / 22));
    const canvas = document.createElement("canvas");
    canvas.width = w * 2 + gap;
    canvas.height = h + labelH;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(before, 0, labelH, w, h);
    // Scale after to same dims as before for visual alignment
    ctx.drawImage(after, w + gap, labelH, w, h);
    ctx.fillStyle = "#f0f0f0";
    ctx.font = `bold ${Math.floor(labelH * 0.6)}px Montserrat, Helvetica`;
    ctx.fillText("ANTES", 16, Math.floor(labelH * 0.7));
    ctx.fillText("DEPOIS", w + gap + 16, Math.floor(labelH * 0.7));

    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `antes-depois-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    }, "image/png");
  }

  const afterDataUri = result ? `data:image/png;base64,${result.b64}` : null;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-4">
        <CardTitle>1. Foto do paciente</CardTitle>
        {!file && <UploadZone onPick={setFile} disabled={busy} />}
        {file && (
          <div className="space-y-2">
            <p className="text-xs text-muted-light">
              {file.name} · {dims ? `${dims.w}×${dims.h}` : "—"}
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFile(null);
                setResult(null);
                setError(null);
              }}
              disabled={busy}
            >
              Trocar foto
            </Button>
          </div>
        )}
      </Card>

      <Card className="space-y-4">
        <CardTitle>2. Região dos dentes</CardTitle>
        {!file && (
          <p className="text-sm text-muted-light">
            Suba uma foto primeiro.
          </p>
        )}
        {file && dims && imgUrl && !advanced && (
          <div className="space-y-3">
            <p className="text-sm text-silver">
              A foto inteira será usada como região dos dentes — não precisa
              marcar nada. Ideal para fotos em close do sorriso.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setAdvanced(true)}
              disabled={busy}
            >
              Pintar dentes manualmente (avançado)
            </Button>
          </div>
        )}
        {file && dims && imgUrl && advanced && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Label htmlFor="brush">Pincel</Label>
              <input
                id="brush"
                type="range"
                min={5}
                max={80}
                value={brush}
                onChange={(e) => setBrush(Number(e.target.value))}
                className="flex-1"
              />
              <span className="text-xs text-muted-light w-8">{brush}px</span>
            </div>
            <CanvasEditor
              ref={editorRef}
              imageUrl={imgUrl}
              imageWidth={dims.w}
              imageHeight={dims.h}
              brush={brush}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={suggestRegion}
                disabled={busy || suggesting}
              >
                {suggesting ? "Detectando…" : "Sugerir região"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  editorRef.current?.clear();
                  setSuggestMsg(null);
                }}
                disabled={busy}
              >
                Limpar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  editorRef.current?.clear();
                  setSuggestMsg(null);
                  setAdvanced(false);
                }}
                disabled={busy}
              >
                Usar foto inteira
              </Button>
            </div>
            {suggestMsg && (
              <p className="text-xs text-silver">{suggestMsg}</p>
            )}
          </div>
        )}
      </Card>

      <Card className="lg:col-span-2 space-y-4">
        <CardTitle>3. Gerar prévia</CardTitle>

        <div className="space-y-2">
          <Label htmlFor="patient">Referência do paciente (opcional)</Label>
          <input
            id="patient"
            value={patientLabel}
            onChange={(e) => setPatientLabel(e.target.value)}
            placeholder="Ex.: João S. — avaliação 01/06"
            className="h-10 w-full rounded-md border border-white/15 bg-surface px-3 text-sm"
            disabled={busy}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="notes">Notas do caso (opcional)</Label>
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex.: mordida cruzada posterior; nivelar a curva incisal"
            rows={3}
            className="w-full rounded-md border border-white/15 bg-surface p-3 text-sm placeholder:text-muted-light focus:outline-none focus:border-silver"
            disabled={busy}
          />
        </div>

        {!consent && (
          <div className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
            ⚠️ Termo de consentimento não publicado pelo administrador.
            Geração indisponível até a publicação.
          </div>
        )}

        {consent && (
          <div className="space-y-2 rounded-md border border-white/10 bg-surface-light p-3">
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-silver"
                disabled={busy}
              />
              <span>
                Confirmo que possuo consentimento expresso do paciente para
                processar esta imagem. Versão{" "}
                <code className="text-xs">{consent.version}</code>.{" "}
                <button
                  type="button"
                  className="underline text-silver hover:text-white"
                  onClick={() => setShowConsent((v) => !v)}
                >
                  {showConsent ? "ocultar texto" : "ler texto completo"}
                </button>
              </span>
            </label>
            {showConsent && (
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-black p-3 text-xs text-silver-light">
                {consent.body}
              </pre>
            )}
          </div>
        )}

        {quotaExhausted && (
          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-300">
            Cota mensal esgotada. Contate o administrador para liberar mais
            prévias.
          </div>
        )}

        {busy && <GeneratingPanel />}

        <Button
          variant="primary"
          size="lg"
          onClick={onGenerate}
          disabled={!canGenerate}
        >
          {busy ? "Gerando…" : "Gerar prévia"}
        </Button>
        {error && (
          <p className="text-sm text-red-400" role="alert">
            {error}
          </p>
        )}
      </Card>

      {result && imgUrl && afterDataUri && (
        <Card className="lg:col-span-2 space-y-4">
          <div className="flex items-baseline justify-between">
            <CardTitle>Antes / Depois</CardTitle>
            <span className="text-xs text-silver-dark">
              modelo: {result.model} · {result.size}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-xs uppercase tracking-wider text-silver">
                ANTES
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgUrl} alt="Antes" className="w-full rounded-md" />
            </div>
            <div>
              <p className="mb-1 text-xs uppercase tracking-wider text-silver">
                DEPOIS
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={afterDataUri}
                alt="Depois"
                className="w-full rounded-md"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" onClick={downloadComposite}>
              Baixar antes/depois
            </Button>
            <Button variant="secondary" onClick={downloadResult}>
              Baixar só o resultado
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new window.Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
}

const GENERATING_MESSAGES = [
  "Enviando a foto com segurança…",
  "A IA está analisando os dentes…",
  "Desenhando o novo sorriso…",
  "Ajustando alinhamento e iluminação…",
  "Quase lá, finalizando a prévia…",
];

// The OpenAI image edit takes ~30–90s. A static "Gerando…" feels frozen, so we
// show an animated panel with rotating status messages and an elapsed timer.
function GeneratingPanel() {
  const [idx, setIdx] = useState(0);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const m = setInterval(
      () => setIdx((v) => (v + 1) % GENERATING_MESSAGES.length),
      3500,
    );
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => {
      clearInterval(m);
      clearInterval(t);
    };
  }, []);
  return (
    <div
      className="flex items-center gap-4 rounded-md border border-silver/20 bg-surface-light p-4"
      role="status"
      aria-live="polite"
    >
      <span className="h-6 w-6 shrink-0 animate-spin rounded-full border-2 border-silver/30 border-t-silver" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-silver-light">{GENERATING_MESSAGES[idx]}</p>
        <p className="text-xs text-muted-light">
          A geração com IA leva de 30 a 90 segundos · {secs}s
        </p>
      </div>
    </div>
  );
}
