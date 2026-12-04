// Preparação de fotos no navegador: abre a imagem de forma robusta (inclusive fotos grandes do celular e HEIC no iPhone),
// recorta e reduz para JPEG leve antes de enviar.

type Source = { draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, w: number, h: number) => void; width: number; height: number; close: () => void };

/** Mensagem amigável quando a foto não pode ser lida. */
export const PHOTO_READ_ERROR = "Não consegui abrir essa foto. Tente outra ou tire um print da foto e envie o print (JPG ou PNG).";

async function open(file: File): Promise<Source> {
  // 1) createImageBitmap respeitando a rotação da câmera.
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    return { width: bmp.width, height: bmp.height, draw: (c, ...a) => c.drawImage(bmp, ...a), close: () => bmp.close() };
  } catch { /* tenta o próximo jeito */ }
  // 2) <img>: funciona em navegadores sem createImageBitmap para esse formato (ex.: HEIC no Safari).
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error("foto")); img.src = url; });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("foto");
    return { width: img.naturalWidth, height: img.naturalHeight, draw: (c, ...a) => c.drawImage(img, ...a), close: () => URL.revokeObjectURL(url) };
  } catch (e) { URL.revokeObjectURL(url); throw e; }
}

async function render(file: File, ratio: number, maxW: number): Promise<File> {
  const src = await open(file);
  try {
    let sw = src.width, sh = src.height;
    if (sw / sh > ratio) sw = Math.round(sh * ratio); else sh = Math.round(sw / ratio);
    const w = Math.min(maxW, sw), h = Math.round(w / ratio);
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("foto");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
    src.draw(ctx, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h);
    const blob = await new Promise<Blob>((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error("foto"))), "image/jpeg", 0.86));
    return new File([blob], "foto.jpg", { type: "image/jpeg" });
  } finally { src.close(); }
}

/** Recorta a foto em quadrado e reduz para até 512x512 JPEG (fica leve para enviar pelo celular). */
export function shrinkSquare(file: File, size = 512): Promise<File> { return render(file, 1, size); }

/** Recorta a foto no formato retrato 3:4 (centro) e reduz para até 900x1200 JPEG: todas as fotos ficam na mesma proporção. */
export function shrinkPortrait(file: File, w = 900): Promise<File> { return render(file, 3 / 4, w); }
