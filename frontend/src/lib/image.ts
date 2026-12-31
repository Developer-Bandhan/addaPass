import { api, ApiError } from "./api";
import { cutOut } from "./cut-out";

/**
 * Shrinks a picture to fit `maxSize` pixels and turns it into a JPEG, so large phone photos
 * upload fast and take little space on the server. Every picture the app saves goes through
 * here (user decision, 2026-12-21), except the poster photo, which has no background.
 */
async function shrink(file: File, maxSize: number): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d")!;
  // JPEG has no see-through parts; without this a logo's clear background turns black.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/jpeg", 0.85),
  );
}

async function upload(file: File, maxSize: number): Promise<string> {
  const image = await shrink(file, maxSize).catch(() => {
    throw new ApiError(0, "BAD_IMAGE", "Cannot open this picture. Please choose another one.");
  });
  return send(image);
}

async function send(image: Blob): Promise<string> {
  const { url } = await api<{ url: string }>("/uploads", {
    method: "POST",
    body: image,
    timeoutMs: 60_000,
  });
  return url;
}

/** Uploads a logo and returns its URL. A clear background becomes white. */
export const uploadLogo = (file: File) => upload(file, 512);

/** Uploads a photo for an offer and returns its URL. */
export const uploadOfferImage = (file: File) => upload(file, 1200);

/** The server takes 2 MB. */
const MAX_BYTES = 1_900_000;

/**
 * Uploads a photo for the wall poster and returns its URL. Its background is taken off first, so
 * the food stands on the poster itself, like the ready pictures (user decision, 2026-12-31).
 * `isAnyFine`: the design has a circle, so a photo whose background stays is saved as it is.
 */
export async function uploadPosterPhoto(file: File, isAnyFine: boolean): Promise<string> {
  const image = await createImageBitmap(file).catch(() => {
    throw new ApiError(0, "BAD_IMAGE", "Cannot open this picture. Please choose another one.");
  });
  const food = await cutOut(image).catch((error) => {
    console.error("cutOut", error);
    if (isAnyFine) return null;
    throw new ApiError(0, "CUT_OUT", "Could not remove the background. Check your internet and try again.");
  });
  image.close();
  if (!food) {
    if (isAnyFine) return upload(file, 1600);
    throw new ApiError(0, "NO_FOOD", "No clear food found in this photo. Choose one with a single dish or cup.");
  }
  return send(await seeThrough(food));
}

/** WebP keeps the clear background. iPhones cannot write WebP and make a PNG, which is larger. */
async function seeThrough(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/webp", 0.88),
  );
  if (blob.size <= MAX_BYTES) return blob;
  const smaller = document.createElement("canvas");
  smaller.width = Math.round(canvas.width * 0.8);
  smaller.height = Math.round(canvas.height * 0.8);
  smaller.getContext("2d")!.drawImage(canvas, 0, 0, smaller.width, smaller.height);
  return seeThrough(smaller);
}

/** Uploads a picture of a reward and returns its URL. */
export const uploadRewardImage = (file: File) => upload(file, 800);
