import "server-only";
import { randomBytes } from "node:crypto";
import sharp, { type Metadata } from "sharp";
import { UserError } from "./action";
import { putFile } from "./storage";

export const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;
const ALLOWED = new Set(["jpeg", "png", "webp", "avif", "heif"]);

/**
 * Safe image upload:
 *  - size limit checked before reading;
 *  - the file is decoded by sharp, so its real format is checked (the name
 *    and the browser's content-type are ignored); anything that isn't a real
 *    JPEG/PNG/WebP/AVIF/HEIC photo is rejected;
 *  - it is re-encoded to WebP, which strips metadata (GPS location, etc.) and
 *    any hidden payload, and resized to a full size and a thumbnail;
 *  - file names are random; the user's file name is never used on disk.
 */
export async function processProductImage(file: File, productId: number) {
  if (!(file instanceof File) || file.size === 0) throw new UserError("Choose a photo to upload.");
  if (file.size > MAX_UPLOAD_BYTES) throw new UserError("That photo is larger than 6 MB. Use a smaller one.");
  const input = Buffer.from(await file.arrayBuffer());

  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: 40_000_000 }).metadata();
  } catch {
    throw new UserError("That file isn't a photo we can read. Use a JPG, PNG, WebP or HEIC image.");
  }
  if (!meta.format || !ALLOWED.has(meta.format)) {
    throw new UserError("Use a JPG, PNG, WebP or HEIC image.");
  }

  const base = sharp(input, { limitInputPixels: 40_000_000 }).rotate(); // apply EXIF rotation, then metadata is dropped
  const full = await base.clone().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const thumb = await base.clone().resize({ width: 640, height: 480, fit: "cover" }).webp({ quality: 78 }).toBuffer();

  const id = randomBytes(9).toString("base64url").replace(/[^a-z0-9]/gi, "x").toLowerCase();
  const key = `products/${productId}/${id}.webp`;
  const thumbKey = `products/${productId}/${id}-t.webp`;
  await putFile(key, full.data, "image/webp");
  await putFile(thumbKey, thumb, "image/webp");
  return { key, thumbKey, width: full.info.width, height: full.info.height };
}
