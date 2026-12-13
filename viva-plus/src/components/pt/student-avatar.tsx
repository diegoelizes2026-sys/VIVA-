"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Links temporários das fotos (privadas) guardados por 50 minutos para não pedir de novo a cada tela.
const cache = new Map<string, { url: string; until: number }>();
export async function studentPhotoUrl(path: string): Promise<string | null> {
  const hit = cache.get(path); if (hit && hit.until > Date.now()) return hit.url;
  const { data } = await createClient().storage.from("viva-pt-students").createSignedUrl(path, 3600);
  if (!data?.signedUrl) return null;
  cache.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60000 }); return data.signedUrl;
}
export function forgetStudentPhoto(path: string | null) { if (path) cache.delete(path); }

/** Foto do aluno (ou a inicial do nome, se não tiver foto). */
export default function StudentAvatar({ name, path, size }: { name: string; path: string | null; size?: "lg" }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { let on = true; setUrl(null); if (path) studentPhotoUrl(path).then(u => on && setUrl(u)); return () => { on = false; }; }, [path]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img className={"pp-avatar img" + (size ? " " + size : "")} src={url} alt="" /> : <span className={"pp-avatar" + (size ? " " + size : "")} aria-hidden>{name.slice(0, 1).toUpperCase()}</span>;
}
