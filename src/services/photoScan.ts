import type { ScannedColorInput } from "./types";
import { loadColors } from "./catalog.svelte";
import { analyzeDominantColors, buildRgbLookup, type RgbLookupEntry } from "./colorAnalyzer";
import { addPhoto, addPiece, stopQueue } from "./batch.svelte";
import { estimateColor } from "./recognition";
import { canvasToBlob, detectPieces, estimateImageColor, fileStem, fileToCanvas } from "./imageTools";

// Turn photos into queued pieces: each photo is split into one crop per piece
// (or sent whole when nothing separates from the background). Identification
// then runs in the background, several pieces at once, so the next photo can
// be prepared immediately. Shared by the scanner and the Verify set screen.

const CROP_JPEG_QUALITY = 0.9;
const PREVIEW_JPEG_QUALITY = 0.85;
const IMAGE_FILE = /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i;

export interface ScanCallbacks {
  onProgress?: (message: string) => void;
  onColors?: (colors: ScannedColorInput[]) => void; // dominant colors of the latest photo
  onPhotoAdded?: () => void;
}

// Split one image (a photo or a camera frame) into pieces and queue them.
// Returns the queued pieces; callers may await them, photo uploads don't so the next photo can start.
export async function prepareCanvas(canvas: HTMLCanvasElement, name: string, lookup: RgbLookupEntry[], callbacks: ScanCallbacks = {}) {
  const { parts, width, height } = detectPieces(canvas);
  const stem = fileStem(name);

  if (parts.length === 0) {
    // A close-up of one piece (or nothing separable): send the whole image.
    const sample = document.createElement("canvas");
    sample.width = 64;
    sample.height = 64;
    const sampleCtx = sample.getContext("2d", { willReadFrequently: true });
    sampleCtx?.drawImage(canvas, 0, 0, 64, 64);
    if (sampleCtx) callbacks.onColors?.(analyzeDominantColors(sampleCtx.getImageData(0, 0, 64, 64).data, lookup));
    const blob = await canvasToBlob(canvas, CROP_JPEG_QUALITY);
    return [addPiece({ image: `${stem}.jpg`, blob, fallbackColor: estimateImageColor(canvas) })];
  }

  const preview = canvasToBlob(canvas, PREVIEW_JPEG_QUALITY);
  const photoId = addPhoto(name, await preview, parts.map((part) => ({
    left: part.left / width * 100,
    top: part.top / height * 100,
    width: (part.right - part.left + 1) / width * 100,
    height: (part.bottom - part.top + 1) / height * 100
  })));
  callbacks.onPhotoAdded?.();

  const pixels = new Uint8ClampedArray(parts.reduce((size, part) => size + part.pixels.length, 0));
  let offset = 0;
  for (const part of parts) {
    pixels.set(part.pixels, offset);
    offset += part.pixels.length;
  }
  callbacks.onColors?.(analyzeDominantColors(pixels, lookup));

  // Encode every crop in parallel (also avoids per-call throttling in background tabs),
  // then queue them in photo order.
  const xScale = canvas.width / width;
  const yScale = canvas.height / height;
  const crops = await Promise.all(parts.map((part) => {
    const crop = document.createElement("canvas");
    const cropCtx = crop.getContext("2d");
    if (!cropCtx) throw new Error("Could not get 2D context for cropping pieces");
    const left = Math.max(0, Math.floor((part.left - 5) * xScale));
    const top = Math.max(0, Math.floor((part.top - 5) * yScale));
    crop.width = Math.min(canvas.width, Math.ceil((part.right + 6) * xScale)) - left;
    crop.height = Math.min(canvas.height, Math.ceil((part.bottom + 6) * yScale)) - top;
    cropCtx.drawImage(canvas, left, top, crop.width, crop.height, 0, 0, crop.width, crop.height);
    return canvasToBlob(crop, CROP_JPEG_QUALITY);
  }));
  return parts.map((part, index) =>
    addPiece({
      image: `${stem}_piece${String(index + 1).padStart(2, "0")}.jpg`,
      blob: crops[index],
      photoId,
      box: index + 1,
      fallbackColor: estimateColor(part.pixels)
    }));
}

// Stop every running scan, wherever it was started: photos not prepared yet
// are skipped and waiting pieces leave the queue. Returns how many pieces were waiting.
let stopCount = 0;
export function stopScans(): number {
  stopCount++;
  return stopQueue();
}

// Returns how many image files were found and how many could not be read.
export async function scanPhotoFiles(files: File[], callbacks: ScanCallbacks = {}): Promise<{ images: number; failed: number }> {
  const images = files.filter((file) => file.type.startsWith("image/") || IMAGE_FILE.test(file.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (!images.length) return { images: 0, failed: 0 };
  const startedAt = stopCount;
  const lookup = buildRgbLookup(await loadColors());
  let failed = 0;
  for (const [index, file] of images.entries()) {
    if (stopCount !== startedAt) break;
    callbacks.onProgress?.(images.length > 1 ? `Preparing photo ${index + 1} of ${images.length}…` : "Finding pieces…");
    try {
      await prepareCanvas(await fileToCanvas(file), file.name, lookup, callbacks);
    } catch (err) {
      console.error(`Could not read ${file.name}:`, err);
      failed++;
    }
  }
  callbacks.onProgress?.("");
  return { images: images.length, failed };
}
