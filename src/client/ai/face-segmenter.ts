import type { ImageSegmenter } from "@mediapipe/tasks-vision";
import { blobToDataUrl } from "../ui/character-store.js";

const MODEL_PATH = "/ai/selfie_multiclass_256x256.tflite";
const WASM_DIR = "/ai/wasm";
const MAX_WORK_DIM = 512;
const OUTPUT_SIZE = 160;
const WEBP_MAX_BYTES = 32_000;
const PNG_MAX_BYTES = 32_768;

// selfie_multiclass_256x256 classes:
// 0: background, 1: hair, 2: body-skin, 3: face-skin, 4: clothes, 5: others
const CLASS_HAIR = 1;
const CLASS_FACE_SKIN = 3;
const CLASS_OTHERS = 5;

export type HeadMaskBox = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export type ExtractHeadMaskResult =
  | {
      ok: true;
      alpha: Uint8ClampedArray;
      width: number;
      height: number;
      box: HeadMaskBox;
    }
  | {
      ok: false;
      reason: "no-face";
    };

export type FaceAdjustments = {
  mode: "ai" | "oval";
  offsetX: number;
  offsetY: number;
  zoom: number;
  rotationDeg: number;
};

export type PreparedFaceSession = {
  width: number;
  height: number;
  originalCanvas: HTMLCanvasElement;
  cutoutCanvas: HTMLCanvasElement | null;
  aiAvailable: boolean;
  fallbackReason: "no-face" | "runtime-error" | null;
  defaultAdjustments: FaceAdjustments;
};

export type ExportedFace = {
  blob: Blob;
  dataUrl: string;
  mime: "image/webp" | "image/png";
  bytes: number;
};

/**
 * Pure post-processing for MediaPipe's 6-class selfie multiclass category mask.
 * Keeps the main connected face + hair + eyewear/accessories within the head box,
 * discarding background (0), body-skin (2), and clothes (4), and feathers edges.
 */
export function extractHeadMask(
  categoryMask: Uint8Array,
  width: number,
  height: number,
): ExtractHeadMaskResult {
  const total = width * height;
  if (width <= 0 || height <= 0 || categoryMask.length < total) {
    return { ok: false, reason: "no-face" };
  }

  // 1. Find connected components of face-skin (class 3) and pick the largest one.
  const visitedFace = new Uint8Array(total);
  const queue = new Int32Array(total);
  let bestPixels: number[] = [];

  for (let start = 0; start < total; start += 1) {
    if (visitedFace[start] || categoryMask[start] !== CLASS_FACE_SKIN) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visitedFace[start] = 1;
    const component: number[] = [];
    while (head < tail) {
      const idx = queue[head++];
      component.push(idx);
      const x = idx % width;
      const y = (idx - x) / width;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const nIdx = ny * width + nx;
          if (!visitedFace[nIdx] && categoryMask[nIdx] === CLASS_FACE_SKIN) {
            visitedFace[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        }
      }
    }
    if (component.length > bestPixels.length) {
      bestPixels = component;
    }
  }

  const minFacePixels = Math.max(12, Math.floor(total * 0.004));
  if (bestPixels.length < minFacePixels) {
    return { ok: false, reason: "no-face" };
  }

  // 2. Compute primary face bounding box and expanded head box.
  let fMinX = width;
  let fMinY = height;
  let fMaxX = -1;
  let fMaxY = -1;
  for (const idx of bestPixels) {
    const x = idx % width;
    const y = (idx - x) / width;
    if (x < fMinX) fMinX = x;
    if (x > fMaxX) fMaxX = x;
    if (y < fMinY) fMinY = y;
    if (y > fMaxY) fMaxY = y;
  }

  const fw = fMaxX - fMinX + 1;
  const fh = fMaxY - fMinY + 1;
  const expMinX = Math.max(0, Math.floor(fMinX - fw * 0.6));
  const expMaxX = Math.min(width - 1, Math.ceil(fMaxX + fw * 0.6));
  const expMinY = Math.max(0, Math.floor(fMinY - fh * 0.9));
  const expMaxY = Math.min(height - 1, Math.ceil(fMaxY + fh * 0.22));

  // Tighter interior box for class 5 (glasses, earrings/frames inside head).
  const glassMinX = Math.max(0, Math.floor(fMinX - fw * 0.2));
  const glassMaxX = Math.min(width - 1, Math.ceil(fMaxX + fw * 0.2));
  const glassMinY = Math.max(0, Math.floor(fMinY - fh * 0.25));
  const glassMaxY = Math.min(height - 1, Math.ceil(fMaxY + fh * 0.12));

  // 3. Flood-fill from primary face pixels through hair (1), face-skin (3),
  // and bounded others (5) within the expanded head bounding box.
  const binary = new Uint8Array(total);
  let head = 0;
  let tail = 0;
  for (const idx of bestPixels) {
    binary[idx] = 1;
    queue[tail++] = idx;
  }

  const isHeadCandidate = (idx: number, x: number, y: number): boolean => {
    if (x < expMinX || x > expMaxX || y < expMinY || y > expMaxY) return false;
    const cls = categoryMask[idx];
    if (cls === CLASS_HAIR || cls === CLASS_FACE_SKIN) return true;
    if (cls === CLASS_OTHERS) {
      return (
        x >= glassMinX && x <= glassMaxX && y >= glassMinY && y <= glassMaxY
      );
    }
    return false;
  };

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    for (let dy = -1; dy <= 1; dy += 1) {
      const ny = y + dy;
      if (ny < expMinY || ny > expMaxY) continue;
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        if (nx < expMinX || nx > expMaxX) continue;
        const nIdx = ny * width + nx;
        if (!binary[nIdx] && isHeadCandidate(nIdx, nx, ny)) {
          binary[nIdx] = 1;
          queue[tail++] = nIdx;
        }
      }
    }
  }

  // Absorb eyewear pixels strictly inside the tight glass box even if
  // separated by 1px anti-aliasing.
  for (let y = glassMinY; y <= glassMaxY; y += 1) {
    for (let x = glassMinX; x <= glassMaxX; x += 1) {
      const idx = y * width + x;
      if (categoryMask[idx] === CLASS_OTHERS) {
        binary[idx] = 1;
      }
    }
  }

  // 4. Feather edges (3x3 box blur strictly at mask boundary).
  const alpha = new Uint8ClampedArray(total);
  let outMinX = width;
  let outMinY = height;
  let outMaxX = -1;
  let outMaxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      let count = 0;
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          neighbors += 1;
          count += binary[ny * width + nx];
        }
      }
      let value = 0;
      if (count === neighbors) {
        value = 255;
      } else if (count > 0) {
        value = binary[idx]
          ? Math.round((count / neighbors) * 255)
          : Math.round((count / neighbors) * 140);
      }
      alpha[idx] = value;
      if (value >= 24) {
        if (x < outMinX) outMinX = x;
        if (x > outMaxX) outMaxX = x;
        if (y < outMinY) outMinY = y;
        if (y > outMaxY) outMaxY = y;
      }
    }
  }

  if (outMaxX < outMinX || outMaxY < outMinY) {
    return { ok: false, reason: "no-face" };
  }

  return {
    ok: true,
    alpha,
    width,
    height,
    box: { minX: outMinX, minY: outMinY, maxX: outMaxX, maxY: outMaxY },
  };
}

let segmenterPromise: Promise<ImageSegmenter> | null = null;

async function getSegmenter(): Promise<ImageSegmenter> {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const { FilesetResolver, ImageSegmenter: MPImageSegmenter } =
        await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks(WASM_DIR);
      try {
        return await MPImageSegmenter.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_PATH, delegate: "GPU" },
          runningMode: "IMAGE",
          outputCategoryMask: true,
          outputConfidenceMasks: false,
        });
      } catch {
        return await MPImageSegmenter.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_PATH, delegate: "CPU" },
          runningMode: "IMAGE",
          outputCategoryMask: true,
          outputConfidenceMasks: false,
        });
      }
    })().catch((error) => {
      segmenterPromise = null;
      throw error;
    });
  }
  return segmenterPromise;
}

function loadFileToCanvas(file: Blob): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      if (!srcW || !srcH) {
        reject(new Error("Empty image"));
        return;
      }
      const scale = Math.min(1, MAX_WORK_DIM / Math.max(srcW, srcH));
      const width = Math.max(1, Math.round(srcW * scale));
      const height = Math.max(1, Math.round(srcH * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas 2D unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image"));
    };
    img.src = objectUrl;
  });
}

function buildCutoutCanvas(
  source: HTMLCanvasElement,
  mask: Extract<ExtractHeadMaskResult, { ok: true }>,
): HTMLCanvasElement {
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = mask.width;
  maskCanvas.height = mask.height;
  const maskCtx = maskCanvas.getContext("2d");
  if (!maskCtx) return source;
  const maskImg = maskCtx.createImageData(mask.width, mask.height);
  for (let i = 0; i < mask.alpha.length; i += 1) {
    const o = i * 4;
    maskImg.data[o] = 255;
    maskImg.data[o + 1] = 255;
    maskImg.data[o + 2] = 255;
    maskImg.data[o + 3] = mask.alpha[i] ?? 0;
  }
  maskCtx.putImageData(maskImg, 0, 0);

  const out = document.createElement("canvas");
  out.width = source.width;
  out.height = source.height;
  const ctx = out.getContext("2d");
  if (!ctx) return source;
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(maskCanvas, 0, 0, out.width, out.height);
  ctx.globalCompositeOperation = "source-over";
  return out;
}

function defaultAdjustmentsFromBox(
  box: HeadMaskBox,
  maskW: number,
  maskH: number,
  mode: "ai" | "oval",
): FaceAdjustments {
  const bw = (box.maxX - box.minX + 1) / maskW;
  const bh = (box.maxY - box.minY + 1) / maskH;
  const cx = (box.minX + box.maxX + 1) / (2 * maskW);
  const cy = (box.minY + box.maxY + 1) / (2 * maskH);
  const targetSpan = 0.84;
  const zoom = Math.min(
    2.2,
    Math.max(0.85, targetSpan / Math.max(0.28, bw, bh)),
  );
  return {
    mode,
    offsetX: Number((0.5 - cx).toFixed(3)),
    offsetY: Number((0.5 - cy).toFixed(3)),
    zoom: Number(zoom.toFixed(2)),
    rotationDeg: 0,
  };
}

export async function analyzeFaceFile(
  file: Blob,
): Promise<PreparedFaceSession> {
  const originalCanvas = await loadFileToCanvas(file);
  try {
    const segmenter = await getSegmenter();
    const result = segmenter.segment(originalCanvas);
    try {
      const cat = result.categoryMask;
      if (!cat) {
        return {
          width: originalCanvas.width,
          height: originalCanvas.height,
          originalCanvas,
          cutoutCanvas: null,
          aiAvailable: false,
          fallbackReason: "runtime-error",
          defaultAdjustments: {
            mode: "oval",
            offsetX: 0,
            offsetY: 0,
            zoom: 1,
            rotationDeg: 0,
          },
        };
      }
      const raw = cat.getAsUint8Array();
      const extracted = extractHeadMask(raw, cat.width, cat.height);
      if (!extracted.ok) {
        return {
          width: originalCanvas.width,
          height: originalCanvas.height,
          originalCanvas,
          cutoutCanvas: null,
          aiAvailable: false,
          fallbackReason: "no-face",
          defaultAdjustments: {
            mode: "oval",
            offsetX: 0,
            offsetY: 0,
            zoom: 1,
            rotationDeg: 0,
          },
        };
      }
      const cutoutCanvas = buildCutoutCanvas(originalCanvas, extracted);
      return {
        width: originalCanvas.width,
        height: originalCanvas.height,
        originalCanvas,
        cutoutCanvas,
        aiAvailable: true,
        fallbackReason: null,
        defaultAdjustments: defaultAdjustmentsFromBox(
          extracted.box,
          extracted.width,
          extracted.height,
          "ai",
        ),
      };
    } finally {
      result.close();
    }
  } catch {
    return {
      width: originalCanvas.width,
      height: originalCanvas.height,
      originalCanvas,
      cutoutCanvas: null,
      aiAvailable: false,
      fallbackReason: "runtime-error",
      defaultAdjustments: {
        mode: "oval",
        offsetX: 0,
        offsetY: 0,
        zoom: 1,
        rotationDeg: 0,
      },
    };
  }
}

export function renderFaceToCanvas(
  session: PreparedFaceSession,
  adjustments: FaceAdjustments,
  size = OUTPUT_SIZE,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const source =
    adjustments.mode === "ai" && session.cutoutCanvas
      ? session.cutoutCanvas
      : session.originalCanvas;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  if (adjustments.mode === "oval" || !session.cutoutCanvas) {
    ctx.beginPath();
    ctx.ellipse(
      size / 2,
      size / 2,
      size * 0.39,
      size * 0.46,
      0,
      0,
      Math.PI * 2,
    );
    ctx.clip();
  }

  const baseScale = size / Math.min(source.width, source.height);
  const totalScale = baseScale * adjustments.zoom;
  const drawW = source.width * totalScale;
  const drawH = source.height * totalScale;
  const tx = size / 2 + adjustments.offsetX * drawW;
  const ty = size / 2 + adjustments.offsetY * drawH;

  ctx.translate(tx, ty);
  ctx.rotate((adjustments.rotationDeg * Math.PI) / 180);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  return canvas;
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mime: "image/webp" | "image/png",
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

export async function exportBoundedFaceBlob(
  session: PreparedFaceSession,
  adjustments: FaceAdjustments,
): Promise<ExportedFace> {
  const canvas160 = renderFaceToCanvas(session, adjustments, OUTPUT_SIZE);

  for (const quality of [0.86, 0.72, 0.58, 0.44]) {
    const blob = await encodeCanvas(canvas160, "image/webp", quality);
    if (blob && blob.type === "image/webp" && blob.size <= WEBP_MAX_BYTES) {
      const dataUrl = await blobToDataUrl(blob);
      return { blob, dataUrl, mime: "image/webp", bytes: blob.size };
    }
  }

  for (const dim of [OUTPUT_SIZE, 128, 96]) {
    const sized =
      dim === OUTPUT_SIZE
        ? canvas160
        : renderFaceToCanvas(session, adjustments, dim);
    const blob = await encodeCanvas(sized, "image/png");
    if (blob && blob.type === "image/png" && blob.size <= PNG_MAX_BYTES) {
      const dataUrl = await blobToDataUrl(blob);
      return { blob, dataUrl, mime: "image/png", bytes: blob.size };
    }
  }

  throw new Error("Encoded avatar exceeds 32 KiB limit");
}

export function releaseFaceSession(
  session: PreparedFaceSession | null | undefined,
): void {
  if (!session) return;
  session.originalCanvas.width = 0;
  session.originalCanvas.height = 0;
  if (session.cutoutCanvas) {
    session.cutoutCanvas.width = 0;
    session.cutoutCanvas.height = 0;
    session.cutoutCanvas = null;
  }
}
