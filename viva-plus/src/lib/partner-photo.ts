import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

const TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Envia a foto do personal para o bucket público. Retorna a URL ou uma mensagem de erro para a pessoa. */
export async function uploadPartnerPhoto(userId: string, photo: File): Promise<{ url: string } | { error: string; status: number }> {
  if (photo.size > 2 * 1024 * 1024 || !TYPES.includes(photo.type)) return { error: "A foto precisa ser JPG, PNG ou WebP, até 2 MB.", status: 400 };
  const admin = createAdminClient();
  const ext = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/${randomUUID()}.${ext}`;
  const { error } = await admin.storage.from("viva-partner-photos").upload(path, Buffer.from(await photo.arrayBuffer()), { contentType: photo.type, cacheControl: "31536000", upsert: false });
  if (error) { console.error("VIVA partner photo", error); return { error: "Não consegui enviar a foto agora.", status: 500 }; }
  return { url: admin.storage.from("viva-partner-photos").getPublicUrl(path).data.publicUrl };
}
