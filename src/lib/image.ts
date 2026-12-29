export const MAX_WIDTH = 900;
export const MAX_BYTES = 110 * 1024;

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

const readAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

type Picture = { source: CanvasImageSource; width: number; height: number };

const UNREADABLE = "This phone's browser cannot open that picture. Try a JPG or PNG, or take a screenshot of it.";

/** Two ways to open a picture, since some browsers refuse one of them. */
async function loadFile(file: Blob): Promise<Picture> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height };
    } catch {
      // Try the other way.
    }
  }
  const url = await readAsDataUrl(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ source: img, width: img.width, height: img.height });
    img.onerror = () => reject(new Error(UNREADABLE));
    img.src = url;
  });
}

/**
 * Shrink a photo in the browser: at most 900px wide, WebP at 0.80, under 110 KB.
 * Safari cannot write WebP and hands back PNG, so there we write JPEG instead.
 */
export async function compressPhoto(file: Blob): Promise<Blob> {
  const img = await loadFile(file);
  let scale = Math.min(1, MAX_WIDTH / img.width, 1600 / img.height);
  let type = "image/webp";
  for (let pass = 0; pass < 8; pass++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot resize photos.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img.source, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.8, 0.68, 0.56]) {
      let blob = await toBlob(canvas, type, quality);
      if (blob && blob.type !== type) {
        type = "image/jpeg";
        blob = await toBlob(canvas, type, quality);
      }
      if (blob && blob.size < MAX_BYTES) return blob;
    }
    scale *= 0.82;
  }
  throw new Error("Could not make that photo small enough. Try another one.");
}

export const blobToDataUrl = readAsDataUrl;

export function dataUrlToBlob(url: string): Blob | null {
  const match = /^data:([^;,]+);base64,(.*)$/.exec(url);
  if (!match) return null;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: match[1] });
}
