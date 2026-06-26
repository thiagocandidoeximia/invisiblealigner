"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Stage, Layer, Image as KonvaImage, Line } from "react-konva";
import type Konva from "konva";

export type CanvasEditorHandle = {
  /** Returns the painted mask (+ suggestion if set) as a PNG Blob in source resolution. */
  exportMask: () => Promise<Blob | null>;
  clear: () => void;
  setSuggestion: (blob: Blob | null) => void;
  hasContent: () => boolean;
};

type Stroke = { points: number[]; size: number; mode: "draw" | "erase" };

type Props = {
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  brush: number;
  displayMaxWidth?: number;
  displayMaxHeight?: number;
};

export const CanvasEditor = forwardRef<CanvasEditorHandle, Props>(
  function CanvasEditor(
    {
      imageUrl,
      imageWidth,
      imageHeight,
      brush,
      displayMaxWidth = 720,
      displayMaxHeight = 540,
    },
    ref,
  ) {
    const stageRef = useRef<Konva.Stage>(null);
    const [img, setImg] = useState<HTMLImageElement | null>(null);
    const [suggestionImg, setSuggestionImg] = useState<HTMLImageElement | null>(
      null,
    );
    const [strokes, setStrokes] = useState<Stroke[]>([]);
    const drawing = useRef(false);

    useEffect(() => {
      const el = new window.Image();
      el.crossOrigin = "anonymous";
      el.onload = () => setImg(el);
      el.src = imageUrl;
    }, [imageUrl]);

    const scale = Math.min(
      displayMaxWidth / imageWidth,
      displayMaxHeight / imageHeight,
      1,
    );
    const dispW = Math.max(1, Math.round(imageWidth * scale));
    const dispH = Math.max(1, Math.round(imageHeight * scale));

    useImperativeHandle(
      ref,
      () => ({
        clear: () => {
          setStrokes([]);
          setSuggestionImg(null);
        },
        hasContent: () => strokes.length > 0 || !!suggestionImg,
        setSuggestion: (blob) => {
          if (!blob) {
            setSuggestionImg(null);
            return;
          }
          const el = new window.Image();
          el.crossOrigin = "anonymous";
          el.onload = () => setSuggestionImg(el);
          el.src = URL.createObjectURL(blob);
        },
        exportMask: async () => {
          if (!strokes.length && !suggestionImg) return null;
          const canvas = document.createElement("canvas");
          canvas.width = imageWidth;
          canvas.height = imageHeight;
          const ctx = canvas.getContext("2d");
          if (!ctx) return null;
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          if (suggestionImg) {
            ctx.drawImage(suggestionImg, 0, 0, imageWidth, imageHeight);
          }

          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.strokeStyle = "white";
          const invScale = 1 / scale;
          for (const s of strokes) {
            ctx.globalCompositeOperation =
              s.mode === "erase" ? "destination-out" : "source-over";
            ctx.lineWidth = s.size * invScale;
            ctx.beginPath();
            for (let i = 0; i < s.points.length; i += 2) {
              const x = s.points[i] * invScale;
              const y = s.points[i + 1] * invScale;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
          return new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), "image/png"),
          );
        },
      }),
      [strokes, suggestionImg, imageWidth, imageHeight, scale],
    );

    const onDown = (pos: { x: number; y: number }) => {
      drawing.current = true;
      setStrokes((prev) => [
        ...prev,
        { points: [pos.x, pos.y], size: brush, mode: "draw" },
      ]);
    };
    const onMove = (pos: { x: number; y: number }) => {
      if (!drawing.current) return;
      setStrokes((prev) => {
        const last = prev[prev.length - 1];
        const updated = { ...last, points: [...last.points, pos.x, pos.y] };
        return [...prev.slice(0, -1), updated];
      });
    };
    const onUp = () => {
      drawing.current = false;
    };

    return (
      <div
        className="relative inline-block rounded-md border border-white/10 overflow-hidden bg-black"
        style={{ width: dispW, height: dispH }}
      >
        <Stage
          ref={stageRef}
          width={dispW}
          height={dispH}
          onMouseDown={(e) => {
            const pos = e.target.getStage()?.getPointerPosition();
            if (pos) onDown(pos);
          }}
          onMouseMove={(e) => {
            const pos = e.target.getStage()?.getPointerPosition();
            if (pos) onMove(pos);
          }}
          onMouseUp={onUp}
          onMouseLeave={onUp}
          onTouchStart={(e) => {
            const pos = e.target.getStage()?.getPointerPosition();
            if (pos) onDown(pos);
          }}
          onTouchMove={(e) => {
            const pos = e.target.getStage()?.getPointerPosition();
            if (pos) onMove(pos);
          }}
          onTouchEnd={onUp}
        >
          <Layer listening={false}>
            {img && <KonvaImage image={img} width={dispW} height={dispH} />}
          </Layer>
          {suggestionImg && (
            <Layer listening={false}>
              <KonvaImage
                image={suggestionImg}
                width={dispW}
                height={dispH}
                opacity={0.45}
              />
            </Layer>
          )}
          <Layer>
            {strokes.map((s, i) => (
              <Line
                key={i}
                points={s.points}
                stroke="rgba(255,0,0,0.6)"
                strokeWidth={s.size}
                tension={0.4}
                lineCap="round"
                lineJoin="round"
                globalCompositeOperation={
                  s.mode === "erase" ? "destination-out" : "source-over"
                }
              />
            ))}
          </Layer>
        </Stage>
      </div>
    );
  },
);
