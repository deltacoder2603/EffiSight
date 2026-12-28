/**
 * Orchestrates the full conversion:
 * image input → processing → OCR → visual features → semantic compression → output.
 */
import { decodeImageFile } from "./input.js";
import { prepareCanvases } from "./image-processor.js";
import { extractText } from "./ocr.js";
import { extractPalette } from "./colors.js";
import { extractRegions } from "./regions.js";
import { detectObjects } from "./detector.js";
import { buildRepresentation, formatForClipboard } from "./compressor.js";
import { compressionStats } from "./tokens.js";

export async function convertImage(file, mode, onStatus) {
  const started = performance.now();
  const report = (message, progress) => onStatus?.({ message, progress });

  report("Decoding image", 0.05);
  const decoded = await decodeImageFile(file);

  report("Preparing image", 0.12);
  const prepared = prepareCanvases(decoded.bitmap, mode);

  report("Reading text", 0.2);
  const ocr = await extractText(
    prepared.ocrCanvas,
    prepared.ocrCanvas.width,
    prepared.ocrCanvas.height,
    (value) => report("Reading text", 0.2 + value * 0.25)
  );

  report("Extracting colors and regions", 0.5);
  const palette = extractPalette(prepared.workCanvas, mode === "compact" ? 4 : 6);
  const regionResult = await extractRegions(prepared.workCanvas, mode);

  report("Detecting objects", 0.68);
  const detection = await detectObjects(prepared.workCanvas, mode);

  report("Compressing representation", 0.92);
  const representation = buildRepresentation(
    {
      image: decoded,
      processed: prepared.workSize,
      resized: prepared.resized,
      ocr,
      palette,
      regions: regionResult.regions,
      objects: detection.objects,
      detectorWarning: detection.warning,
      regionWarning: regionResult.warning,
    },
    mode
  );

  const clipboardText = formatForClipboard(representation);
  const stats = compressionStats({
    image: decoded,
    representation: clipboardText,
    originalBytes: decoded.bytes,
    outputBytes: new Blob([clipboardText]).size,
    elapsedMs: Math.round(performance.now() - started),
  });
  representation.stats = {
    estimated_image_tokens: stats.estimated_image_tokens,
    estimated_text_tokens: stats.estimated_text_tokens,
    compression_ratio: stats.compression_ratio,
    processing_ms: stats.processing_ms,
  };

  decoded.bitmap.close();
  report("Done", 1);

  return {
    representation,
    clipboardText: formatForClipboard(representation),
    stats,
    previewCanvas: prepared.workCanvas,
  };
}
