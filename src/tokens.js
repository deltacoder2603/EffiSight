/**
 * Phase 4: estimate token cost and compression.
 * These numbers are estimates for comparison. They are not a claim that
 * compression automatically improves answer accuracy.
 */
export function estimateTextTokens(text) {
  if (!text) return 0;
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const chars = text.length;
  return Math.max(1, Math.round(Math.max(chars / 4, words * 1.3)));
}

/**
 * GPT-4o-style high-detail vision token estimate:
 * scale to 2048, then shortest side 768, then 512px tiles.
 */
export function estimateVisionTokens(width, height) {
  let w = width;
  let h = height;
  const maxSide = Math.max(w, h);
  if (maxSide > 2048) {
    const scale = 2048 / maxSide;
    w *= scale;
    h *= scale;
  }
  const minSide = Math.min(w, h);
  if (minSide > 768) {
    const scale = 768 / minSide;
    w *= scale;
    h *= scale;
  }
  const tiles = Math.ceil(w / 512) * Math.ceil(h / 512);
  return {
    method: "gpt-4o-high-detail-estimate",
    tiles,
    tokens: 85 + 170 * tiles,
  };
}

export function compressionStats({ image, representation, originalBytes, outputBytes, elapsedMs }) {
  const vision = estimateVisionTokens(image.width, image.height);
  const textTokens = estimateTextTokens(representation);
  const ratio = textTokens > 0 ? vision.tokens / textTokens : 0;
  return {
    original_bytes: originalBytes,
    representation_bytes: outputBytes,
    estimated_image_tokens: vision.tokens,
    estimated_text_tokens: textTokens,
    compression_ratio: round(ratio, 2),
    byte_ratio: outputBytes > 0 ? round(originalBytes / outputBytes, 2) : 0,
    processing_ms: elapsedMs,
    vision_estimate: vision,
    note: "Token counts are estimates. Lower token cost does not by itself mean higher answer accuracy.",
  };
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
