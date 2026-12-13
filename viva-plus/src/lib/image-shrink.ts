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

/** Recorta a foto no formato retrato 3:4 (centro) e reduz para 900x1200 JPEG: todas as fotos ficam na mesma proporção. */
export async function shrinkPortrait(file: File, w = 900, h = 1200): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const ratio = w / h;
  let sw = bitmap.width, sh = bitmap.height;
  if (sw / sh > ratio) sw = Math.round(sh * ratio); else sh = Math.round(sw / ratio);
  const scale = Math.min(1, w / sw);
  const canvas = document.createElement("canvas"); canvas.width = Math.round(sw * scale); canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d"); if (!ctx) { bitmap.close(); return file; }
  ctx.drawImage(bitmap, (bitmap.width - sw) / 2, (bitmap.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height); bitmap.close();
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error("foto"))), "image/jpeg", 0.85));
  return new File([blob], "foto.jpg", { type: "image/jpeg" });
}
