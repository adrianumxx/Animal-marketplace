// Pure rules for uploaded files: no database or framework imports, so they can be unit tested.

const PART_BYTES = 1_000_000;
const FILE_PATH = "/api/files/";
const FILE_URL = /^\/api\/files\/[a-f0-9]{24}$/;

export const fileUrl = (id: string): string => FILE_PATH + id;
export const isFileUrl = (value: string): boolean => FILE_URL.test(value);

const starts = (bytes: Uint8Array, text: string, at = 0): boolean => [...text].every((letter, i) => bytes[at + i] === letter.charCodeAt(0));
const TYPE_AT = 4;
const BRAND_AT = 8;

/** Recognises a file by its first bytes. Null means it is not accepted. */
export function fileKind(bytes: Uint8Array): string | null {
  if (starts(bytes, "\xff\xd8\xff")) return "image/jpeg";
  if (starts(bytes, "\x89PNG\r\n\x1a\n")) return "image/png";
  if (starts(bytes, "RIFF") && starts(bytes, "WEBP", BRAND_AT)) return "image/webp";
  if (starts(bytes, "ftypavif", TYPE_AT)) return "image/avif";
  if (starts(bytes, "%PDF-")) return "application/pdf";
  return null;
}

export function splitBytes(bytes: Uint8Array, size = PART_BYTES): Uint8Array[] {
  return Array.from({ length: Math.ceil(bytes.length / size) }, (_, i) => bytes.slice(i * size, (i + 1) * size));
}
