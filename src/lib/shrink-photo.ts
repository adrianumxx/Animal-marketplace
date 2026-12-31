const MAX_SIDE = 1280;
const QUALITY = 0.85;
const PHOTO_TYPE = "image/jpeg";

/** Phone photos are huge and can contain the place where they were taken. Redrawing them removes both. */
export async function shrinkPhoto(file: File): Promise<File> {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) return file;
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext("2d")?.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, PHOTO_TYPE, QUALITY));
  return blob ? new File([blob], "photo.jpg", { type: PHOTO_TYPE }) : file;
}
