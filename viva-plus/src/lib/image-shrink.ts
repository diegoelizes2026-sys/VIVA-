/** Recorta a foto em quadrado e reduz para 512x512 JPEG (fica leve para enviar pelo celular). */
export async function shrinkSquare(file: File, size = 512): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d"); if (!ctx) { bitmap.close(); return file; }
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size); bitmap.close();
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error("foto"))), "image/jpeg", 0.85));
  return new File([blob], "foto.jpg", { type: "image/jpeg" });
}
