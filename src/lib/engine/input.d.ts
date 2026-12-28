export const ACCEPTED_TYPES: Set<string>;
export function isAcceptedImage(file: File | null | undefined): boolean;
export function fileFromClipboard(event: ClipboardEvent | { clipboardData?: DataTransfer | null }): File | null;
export function decodeImageFile(file: File): Promise<{
  bitmap: ImageBitmap;
  width: number;
  height: number;
  mime: string;
  bytes: number;
  name: string;
}>;
