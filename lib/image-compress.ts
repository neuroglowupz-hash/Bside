export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  sizeKB: number;
  width: number;
  height: number;
  mimeType: string;
}

const MAX_WIDTH = 900;
const INITIAL_QUALITY = 0.78;
const TARGET_MAX_BYTES = 100 * 1024; // < 100KB per photo target

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image file"));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Failed to read compressed image"));
    };
    reader.onerror = () => reject(new Error("Failed to read compressed image"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Client-side Canvas compressor:
 * Max 900px width, WebP at 0.78 quality (JPEG fallback), targeting < 100KB.
 */
export async function compressImageClientSide(
  file: File,
  options?: { maxWidth?: number; quality?: number; maxBytes?: number }
): Promise<CompressedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (JPEG, PNG, or WebP).");
  }

  const maxWidth = options?.maxWidth ?? MAX_WIDTH;
  const startQuality = options?.quality ?? INITIAL_QUALITY;
  const maxBytes = options?.maxBytes ?? TARGET_MAX_BYTES;

  const img = await loadImage(file);
  const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);

  let mimeType = "image/webp";
  let quality = startQuality;
  let blob = await canvasToBlob(canvas, mimeType, quality);

  if (!blob || blob.type !== "image/webp") {
    mimeType = "image/jpeg";
    blob = await canvasToBlob(canvas, mimeType, quality);
  }

  if (!blob) throw new Error("Failed to compress image");

  while (blob.size > maxBytes && quality > 0.34) {
    quality = Math.max(0.34, Number((quality - 0.08).toFixed(2)));
    const nextBlob = await canvasToBlob(canvas, mimeType, quality);
    if (nextBlob) blob = nextBlob;
    else break;
  }

  const dataUrl = await blobToDataUrl(blob);

  return {
    blob,
    dataUrl,
    sizeKB: Math.max(1, Math.round(blob.size / 1024)),
    width,
    height,
    mimeType,
  };
}
