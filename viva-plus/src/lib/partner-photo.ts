import { randomUUID } from "node:crypto";
import { sniffImage } from "@/lib/image-sniff";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "viva-partner-photos";
export const PHOTO_MAX = 2 * 1024 * 1024;

/** Confere e grava a foto do personal no bucket público. Devolve a URL pública ou a mensagem de erro para mostrar. */
export async function storePartnerPhoto(userId: string, photo: File): Promise<{ url: string } | { error: string; status: number }> {
  if (photo.size > PHOTO_MAX) return { error: "A foto ficou grande demais. Tente outra foto.", status: 400 };
  const bytes = Buffer.from(await photo.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return { error: "A foto precisa ser JPG, PNG ou WebP.", status: 400 };
  try {
    const admin = createAdminClient();
    const ext = kind === "image/png" ? "png" : kind === "image/webp" ? "webp" : "jpg";
    const path = `${userId}/${randomUUID()}.${ext}`;
    const { error } = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: kind, cacheControl: "31536000", upsert: false });
    if (error) { console.error("VIVA partner photo upload", error); return { error: "Não consegui enviar a foto agora. Tente de novo.", status: 500 }; }
    return { url: admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
  } catch (e) {
    console.error("VIVA partner photo", e);
    return { error: "Não consegui enviar a foto agora. Tente de novo.", status: 500 };
  }
}

/** Apaga do bucket uma foto antiga do próprio personal (ignora links de fora). */
export async function removePartnerPhoto(userId: string, url: string | null | undefined) {
  if (!url) return;
  const marker = `/object/public/${BUCKET}/`;
  const i = url.indexOf(marker); if (i < 0) return;
  const path = decodeURIComponent(url.slice(i + marker.length).split("?")[0]);
  if (!path.startsWith(`${userId}/`)) return;
  try { await createAdminClient().storage.from(BUCKET).remove([path]); } catch (e) { console.error("VIVA partner photo remove", e); }
}
