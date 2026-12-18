import { api, ApiError } from "./api";

/** Shrinks a picture to fit `maxSize` pixels, so large phone photos upload fast. */
async function shrink(file: File, maxSize: number, type: string): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), type, 0.85),
  );
}

async function upload(file: File, maxSize: number, type: string): Promise<string> {
  const image = await shrink(file, maxSize, type).catch(() => {
    throw new ApiError(0, "BAD_IMAGE", "Cannot open this picture. Please choose another one.");
  });
  const { url } = await api<{ url: string }>("/uploads", {
    method: "POST",
    body: image,
    timeoutMs: 60_000,
  });
  return url;
}

/** Uploads a logo and returns its URL. PNG keeps a transparent background. */
export const uploadLogo = (file: File) => upload(file, 512, "image/png");

/** Uploads a photo for an offer and returns its URL. JPEG keeps photos small. */
export const uploadOfferImage = (file: File) => upload(file, 1200, "image/jpeg");
