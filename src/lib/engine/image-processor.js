/**
 * Phase 1–2: draw, resize, and prepare canvases for OCR and vision.
 * Resize keeps aspect ratio and only shrinks images that are larger than the
 * working limit. Small images are upscaled for OCR, not for the final metadata.
 */
export const MODE_LIMITS = {
  accuracy: { maxSide: 1600, ocrMinSide: 900, ocrMaxSide: 2000 },
  compact: { maxSide: 1280, ocrMinSide: 800, ocrMaxSide: 1600 },
};

export function drawBitmap(bitmap, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

export function fitSize(width, height, maxSide) {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width, height, scale: 1 };
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    scale,
  };
}

export function prepareCanvases(bitmap, mode) {
  const limits = MODE_LIMITS[mode] || MODE_LIMITS.accuracy;
  const work = fitSize(bitmap.width, bitmap.height, limits.maxSide);
  const workCanvas = drawBitmap(bitmap, work.width, work.height);

  let ocrWidth = work.width;
  let ocrHeight = work.height;
  const shortest = Math.min(ocrWidth, ocrHeight);
  if (shortest < limits.ocrMinSide) {
    const scale = limits.ocrMinSide / shortest;
    ocrWidth = Math.round(ocrWidth * scale);
    ocrHeight = Math.round(ocrHeight * scale);
  }
  const ocrFit = fitSize(ocrWidth, ocrHeight, limits.ocrMaxSide);
  const ocrCanvas = drawBitmap(bitmap, ocrFit.width, ocrFit.height);
  enhanceContrast(ocrCanvas);

  return {
    workCanvas,
    ocrCanvas,
    workSize: { width: work.width, height: work.height },
    resized: work.scale !== 1,
    scale: work.scale,
  };
}

function enhanceContrast(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = image.data;
  let min = 255;
  let max = 0;
  for (let i = 0; i < data.length; i += 16) {
    const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    if (y < min) min = y;
    if (y > max) max = y;
  }
  const range = Math.max(24, max - min);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = clamp(((data[i] - min) * 255) / range);
    data[i + 1] = clamp(((data[i + 1] - min) * 255) / range);
    data[i + 2] = clamp(((data[i + 2] - min) * 255) / range);
  }
  ctx.putImageData(image, 0, 0);
}

function clamp(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function canvasToPreviewUrl(canvas) {
  return canvas.toDataURL("image/jpeg", 0.82);
}
