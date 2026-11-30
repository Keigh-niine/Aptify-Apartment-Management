// Reads text out of a receipt screenshot, entirely in the browser (nothing is uploaded for this).
// Uses Tesseract.js (free, open source). Call it only from client components.

const TARGET_WIDTH = 1400;

// Screenshots read better as high-contrast, dark text on a light background.
// This scales the image, turns it grey, and flips dark-mode screenshots to light.
async function prepareImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const width = bitmap.width < 900 ? 1200 : Math.min(bitmap.width, TARGET_WIDTH);
    const scale = width / bitmap.width;
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const image = ctx.getImageData(0, 0, width, height);
    const px = image.data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) {
      const grey = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      px[i] = px[i + 1] = px[i + 2] = grey;
      sum += grey;
    }
    const dark = sum / (px.length / 4) < 110;
    if (dark) {
      for (let i = 0; i < px.length; i += 4) {
        px[i] = px[i + 1] = px[i + 2] = 255 - px[i];
      }
    }
    ctx.putImageData(image, 0, 0);

    return await new Promise<Blob>((resolve) =>
      canvas.toBlob((blob) => resolve(blob ?? file), "image/png")
    );
  } catch {
    return file; // if anything goes wrong, just read the original
  }
}

export async function readReceiptText(
  file: File,
  onProgress?: (progress: number) => void
): Promise<string> {
  const image = await prepareImage(file);

  // Loaded only when needed, so it is not part of the normal page download.
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m) => {
      if (m.status === "recognizing text") onProgress?.(m.progress);
    },
  });

  try {
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
