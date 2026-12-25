import { api, ApiError } from "./api";

/**
 * Shrinks a picture to fit `maxSize` pixels and turns it into a JPEG, so large phone photos
 * upload fast and take little space on the server. Every picture the app saves goes through
 * here: the server takes only JPEG (user decision, 2026-12-21).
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

/** Uploads a photo for the wall poster and returns its URL. Larger, because it is printed. */
export const uploadPosterPhoto = (file: File) => upload(file, 1600);

/** Uploads a picture of a reward and returns its URL. */
export const uploadRewardImage = (file: File) => upload(file, 800);
