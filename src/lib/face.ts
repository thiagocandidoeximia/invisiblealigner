// Client-side teeth detection: TF.js FaceLandmarksDetection (MediaPipe FaceMesh)
// finds the mouth landmarks; we then run an HSV heuristic in the canvas region
// to mark whitish/yellowish bright pixels (teeth). All in-browser — zero server cost.

import "@tensorflow/tfjs-backend-webgl";
import * as fld from "@tensorflow-models/face-landmarks-detection";

// Inner-lip + upper/lower lip landmark indices on MediaPipe FaceMesh (468-pt mesh).
const LIP_IDX = [
  78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82,
  81, 80, 191,
];

let detectorPromise: Promise<fld.FaceLandmarksDetector> | null = null;

async function getDetector() {
  if (!detectorPromise) {
    detectorPromise = fld.createDetector(
      fld.SupportedModels.MediaPipeFaceMesh,
      { runtime: "tfjs", refineLandmarks: true, maxFaces: 1 },
    );
  }
  return detectorPromise;
}

export type Roi = { x1: number; y1: number; x2: number; y2: number };

export async function detectMouthRoi(
  img: HTMLImageElement,
): Promise<Roi | null> {
  const detector = await getDetector();
  const faces = await detector.estimateFaces(img);
  if (!faces.length) return null;
  const lms = faces[0].keypoints;
  const xs = LIP_IDX.map((i) => lms[i]?.x ?? 0);
  const ys = LIP_IDX.map((i) => lms[i]?.y ?? 0);
  const pad = 0.02 * Math.max(img.naturalWidth, img.naturalHeight);
  return {
    x1: Math.max(0, Math.min(...xs) - pad),
    y1: Math.max(0, Math.min(...ys) - pad),
    x2: Math.min(img.naturalWidth, Math.max(...xs) + pad),
    y2: Math.min(img.naturalHeight, Math.max(...ys) + pad),
  };
}

/**
 * Build a teeth mask PNG (white = paint, transparent = keep) in the SOURCE
 * image resolution. Uses face detection to find the mouth ROI, then HSV
 * heuristic to extract whitish bright pixels inside it.
 */
export async function buildSuggestedMask(
  img: HTMLImageElement,
): Promise<Blob | null> {
  const roi = await detectMouthRoi(img);
  if (!roi) return null;

  const off = document.createElement("canvas");
  off.width = img.naturalWidth;
  off.height = img.naturalHeight;
  const ctx = off.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);

  const rx = Math.floor(roi.x1);
  const ry = Math.floor(roi.y1);
  const rw = Math.max(1, Math.floor(roi.x2 - roi.x1));
  const rh = Math.max(1, Math.floor(roi.y2 - roi.y1));

  const imageData = ctx.getImageData(rx, ry, rw, rh);
  const { data } = imageData;

  // Build a mask canvas the size of the full image; mark white where teeth.
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = img.naturalWidth;
  maskCanvas.height = img.naturalHeight;
  const mctx = maskCanvas.getContext("2d");
  if (!mctx) return null;

  // Heuristic per pixel inside ROI
  const mImg = mctx.createImageData(rw, rh);
  const mData = mImg.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    const { h, s, v } = rgbToHsv(r, g, b);
    const bright = v > 130;
    const lowSat = s < 110;
    const warm = h < 40 || h > 150;
    if (bright && lowSat && warm) {
      mData[i] = 255;
      mData[i + 1] = 255;
      mData[i + 2] = 255;
      mData[i + 3] = 255;
    }
  }
  mctx.putImageData(mImg, rx, ry);

  // Slight dilation: redraw with a small blur + threshold to grow the region.
  const final = document.createElement("canvas");
  final.width = img.naturalWidth;
  final.height = img.naturalHeight;
  const fctx = final.getContext("2d");
  if (!fctx) return null;
  fctx.filter = "blur(2px)";
  fctx.drawImage(maskCanvas, 0, 0);
  fctx.filter = "none";
  const fd = fctx.getImageData(0, 0, final.width, final.height);
  for (let i = 0; i < fd.data.length; i += 4) {
    fd.data[i + 3] = fd.data[i] > 60 ? 255 : 0;
  }
  fctx.putImageData(fd, 0, 0);

  return new Promise((resolve) => final.toBlob((b) => resolve(b), "image/png"));
}

function rgbToHsv(r: number, g: number, b: number) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 30; // OpenCV-style H in [0..180)
    if (h < 0) h += 180;
  }
  const s = max === 0 ? 0 : (d / max) * 255;
  return { h, s, v: max };
}
