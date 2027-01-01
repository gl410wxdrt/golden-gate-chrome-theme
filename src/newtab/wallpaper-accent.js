import { saveLocalWallpaperAsset } from "../shared/storage.js";

function rgbToHex(r, g, b) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function saturation(r, g, b) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === 0) return 0;
  return (max - min) / max;
}

function luminance(r, g, b) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function extractDominantAccentFromSrc(src) {
  try {
    const img = await loadImage(src);
    const canvas = document.createElement("canvas");
    const size = 48;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    let bestScore = -1;
    let bestColor = null;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 180) continue;

      const lum = luminance(r, g, b);
      if (lum < 0.14 || lum > 0.88) continue;

      const sat = saturation(r, g, b);
      const score = sat * 1.6 + (1 - Math.abs(lum - 0.52));
      if (score > bestScore) {
        bestScore = score;
        bestColor = { r, g, b };
      }
    }

    if (!bestColor) return null;
    return rgbToHex(bestColor.r, bestColor.g, bestColor.b);
  } catch {
    return null;
  }
}

export async function extractAndPersistAccentsFromBlob(blob) {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const dominant = await extractDominantAccentFromSrc(objectUrl);
    if (dominant) {
      await Promise.all([
        saveLocalWallpaperAsset("extractedAccentLight", dominant),
        saveLocalWallpaperAsset("extractedAccentDark", dominant),
      ]);
    }
    return dominant;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
