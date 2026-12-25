"use client";

export type LoadedImage = { dataUrl: string; width: number; height: number };

/** Reads a picture and shrinks it so it can travel inside the tool input. */
export async function readImage(
  file: Blob,
  longest: number,
): Promise<LoadedImage> {
  if (file.size > 16 * 1024 * 1024)
    throw new Error("Choose an image under 16 MB.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Choose a PNG, JPG or WebP image.");
  });
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let clear = false;
  for (let i = 3; i < data.length && !clear; i += 4) clear = data[i]! < 250;
  return {
    // JPG has no transparency, so only solid pictures use it.
    dataUrl: clear
      ? canvas.toDataURL("image/png")
      : canvas.toDataURL("image/jpeg", 0.86),
    width: canvas.width,
    height: canvas.height,
  };
}
