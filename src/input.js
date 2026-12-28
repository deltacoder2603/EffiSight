/**
 * Phase 1: accept pasted or uploaded images and decode them in memory.
 * Images are never written to disk or sent off-device.
 */
export const ACCEPTED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

export function isAcceptedImage(file) {
  if (!file) return false;
  if (ACCEPTED_TYPES.has(file.type)) return true;
  return /\.(png|jpe?g|webp)$/i.test(file.name || "");
}

export function fileFromClipboard(event) {
  const items = event.clipboardData?.items;
  if (!items) return null;
  for (const item of items) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      return item.getAsFile();
    }
  }
  return null;
}

export async function decodeImageFile(file) {
  if (!isAcceptedImage(file)) {
    throw new Error("Use a PNG, JPG, JPEG, or WebP image.");
  }

  const bitmap = await createImageBitmap(file);
  return {
    bitmap,
    width: bitmap.width,
    height: bitmap.height,
    mime: file.type || "image/png",
    bytes: file.size,
    name: file.name || "pasted-image",
  };
}
