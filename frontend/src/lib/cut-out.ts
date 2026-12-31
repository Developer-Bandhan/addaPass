/**
 * Takes the background off a food photo, on the owner's own phone: the photo goes to no other
 * company and there is nothing to pay. The model is U²-Net (small), Apache 2.0 licence. It is
 * loaded only when an owner chooses a poster photo.
 */
const MODEL_URL = "/cut-out/u2netp.onnx";
/** The model looks at a picture of this many pixels, both ways. */
const SIDE = 320;
/** The colours the model was trained with. */
const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];
/** A printed A4 poster shows the food about 10 cm wide. */
const MAX_SIZE = 1400;

function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return { canvas, context: canvas.getContext("2d", { willReadFrequently: true })! };
}

async function loadModel() {
  const ort = await import("onnxruntime-web/wasm");
  ort.env.wasm.numThreads = 1; // more need special page headers that would break Razorpay
  ort.env.wasm.wasmPaths = {
    wasm: new URL("onnxruntime-web/ort-wasm-simd-threaded.wasm", import.meta.url).href,
  };
  return { ort, session: await ort.InferenceSession.create(MODEL_URL) };
}

let model: ReturnType<typeof loadModel> | null = null;

/** How much each point belongs to the food, 0 to 1, as SIDE × SIDE numbers. */
async function findFood(image: ImageBitmap): Promise<Float32Array> {
  model ??= loadModel();
  const { ort, session } = await model.catch((error) => {
    model = null; // the internet was away: the next try loads it again
    throw error;
  });
  const { context } = newCanvas(SIDE, SIDE);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, SIDE, SIDE);
  context.drawImage(image, 0, 0, SIDE, SIDE);
  const pixels = context.getImageData(0, 0, SIDE, SIDE).data;
  const points = SIDE * SIDE;
  const input = new Float32Array(3 * points);
  for (let i = 0; i < points; i++) {
    for (let c = 0; c < 3; c++) input[c * points + i] = (pixels[i * 4 + c] / 255 - MEAN[c]) / SPREAD[c];
  }
  const result = await session.run({
    [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIDE, SIDE]),
  });
  return result[session.outputNames[0]].data as Float32Array;
}

/** The see-through parts a picture already has, or null when it has a full background. */
function ownCutOut(image: ImageBitmap): Float32Array | null {
  const { context } = newCanvas(SIDE, SIDE);
  context.drawImage(image, 0, 0, SIDE, SIDE);
  const pixels = context.getImageData(0, 0, SIDE, SIDE).data;
  const alpha = Float32Array.from({ length: SIDE * SIDE }, (_, i) => pixels[i * 4 + 3] / 255);
  return alpha.filter((a) => a < 0.1).length > alpha.length * 0.05 ? alpha : null;
}

/** The points next to this one, without going around the edge of the picture. */
function nextTo(i: number): number[] {
  const x = i % SIDE;
  return [x > 0 ? i - 1 : -1, x < SIDE - 1 ? i + 1 : -1, i - SIDE, i + SIDE].filter(
    (j) => j >= 0 && j < SIDE * SIDE,
  );
}

/**
 * Keeps the main food and clears the rest: a "20% OFF" badge or a logo in the photo is not food.
 * A separate piece stays only when it is large and the model is sure of it, like a second cup.
 */
function mainFood(food: Float32Array): Float32Array {
  const seen = new Uint8Array(food.length);
  const pieces: { points: number[]; sure: number }[] = [];
  for (let start = 0; start < food.length; start++) {
    if (seen[start] || food[start] < 0.5) continue;
    seen[start] = 1;
    const points = [start];
    let total = 0;
    for (let n = 0; n < points.length; n++) {
      total += food[points[n]];
      for (const j of nextTo(points[n])) {
        if (seen[j] || food[j] < 0.5) continue;
        seen[j] = 1;
        points.push(j);
      }
    }
    pieces.push({ points, sure: total / points.length });
  }
  pieces.sort((a, b) => b.points.length * b.sure - a.points.length * a.sure);

  const result = new Float32Array(food.length);
  let edge = pieces
    .filter((piece, i) => i === 0 || (piece.sure > 0.9 && piece.points.length > pieces[0].points.length * 0.25))
    .flatMap((piece) => piece.points);
  for (const i of edge) result[i] = food[i];
  // The soft edge around the food is a few points wide.
  for (let step = 0; step < 4; step++) {
    edge = edge.flatMap(nextTo).filter((j) => {
      if (result[j] || food[j] >= 0.5 || food[j] <= 0) return false;
      result[j] = food[j];
      return true;
    });
  }
  return result;
}

/** The food alone, cut to its own size. Null: no clear food was found in the photo. */
export async function cutOut(image: ImageBitmap): Promise<HTMLCanvasElement | null> {
  const own = ownCutOut(image);
  const found = own ?? (await findFood(image));
  const food = own ?? mainFood(found);

  let [left, top, right, bottom, count, unsure] = [SIDE, SIDE, -1, -1, 0, 0];
  found.forEach((value) => {
    if (value > 0.15 && value < 0.85) unsure++;
  });
  food.forEach((value, i) => {
    if (value < (own ? 0.05 : 0.5)) return; // an own cut-out keeps its soft shadow
    const x = i % SIDE;
    const y = Math.floor(i / SIDE);
    [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
    count++;
  });
  // Almost nothing, or almost the whole photo: there is no background to take off.
  if (count < SIDE * SIDE * 0.02 || (!own && count > SIDE * SIDE * 0.9)) return null;
  // Measured on 25 pictures: 0.02 to 0.06 for clear food, above 0.35 for texts and QR codes.
  if (!own && unsure > count * 0.25) return null;
  [left, top] = [Math.max(0, left - 3), Math.max(0, top - 3)];
  [right, bottom] = [Math.min(SIDE, right + 4), Math.min(SIDE, bottom + 4)];

  const mask = newCanvas(SIDE, SIDE);
  const maskPixels = mask.context.createImageData(SIDE, SIDE);
  food.forEach((value, i) => {
    // A little tighter than the model's edge, so no line of the old background stays.
    maskPixels.data[i * 4 + 3] = 255 * (own ? 1 : Math.min(1, Math.max(0, (value - 0.3) / 0.55)));
  });
  mask.context.putImageData(maskPixels, 0, 0);

  const [scaleX, scaleY] = [image.width / SIDE, image.height / SIDE];
  const [width, height] = [(right - left) * scaleX, (bottom - top) * scaleY];
  const scale = Math.min(1, MAX_SIZE / Math.max(width, height));
  const { canvas, context } = newCanvas(width * scale, height * scale);
  context.imageSmoothingQuality = "high";
  context.drawImage(mask.canvas, left, top, right - left, bottom - top, 0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = "source-in";
  context.drawImage(image, left * scaleX, top * scaleY, width, height, 0, 0, canvas.width, canvas.height);
  return canvas;
}
