const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function readSafeRasterImage(file: File) {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Upload a PNG, JPEG, or WebP image up to 5 MB. SVG files are not accepted.");
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    throw new Error("Upload a non-empty image up to 5 MB.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const isPng = bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isWebp = bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  const actualType = isPng ? "image/png" : isJpeg ? "image/jpeg" : isWebp ? "image/webp" : null;
  if (!actualType || actualType !== file.type) {
    throw new Error("The file contents do not match a supported PNG, JPEG, or WebP image.");
  }
  return { bytes, contentType: actualType };
}

export function safeStoredImageType(contentType: string | null) {
  return contentType && ALLOWED_TYPES.has(contentType) ? contentType : null;
}
