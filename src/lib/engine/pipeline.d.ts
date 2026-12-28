export function convertImage(
  file: File,
  mode: "accuracy" | "compact",
  onStatus?: (status: { message: string; progress: number }) => void
): Promise<{
  representation: unknown;
  clipboardText: string;
  stats: {
    estimated_image_tokens: number;
    estimated_text_tokens: number;
    compression_ratio: number;
    processing_ms: number;
    original_bytes: number;
    representation_bytes: number;
    note: string;
  };
  previewCanvas: HTMLCanvasElement;
}>;
