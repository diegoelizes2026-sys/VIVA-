"use client";
import { useMemo, useRef, useState } from "react";
import { Link2, PlayCircle, Trash2, Video, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { VIDEO_MAX_MB, videoKey, youtubeEmbed, type PtVideo } from "@/lib/personal-panel";

const IMG = /\.(jpe?g|png|webp|gif)(\?.*)?$/i;
const IMG_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
/** A demonstração do exercício é foto ou GIF (e não vídeo)? */
export const isImageMedia = (v: PtVideo) => IMG.test(v.storage_path ?? "") || IMG.test(v.external_url ?? "");

/** Mostra a demonstração do exercício: vídeo, foto ou GIF enviado pelo personal, ou link do YouTube. */
export function VideoPlayer({ video }: { video: PtVideo }) {
  const sb = useMemo(() => createClient(), []);
  if (video.storage_path) {
    const src = sb.storage.from("viva-pt-videos").getPublicUrl(video.storage_path).data.publicUrl;
    // eslint-disable-next-line @next/next/no-img-element
    if (isImageMedia(video)) return <img className="pp-video pp-media-img" src={src} alt={`Demonstração: ${video.title}`} loading="lazy" />;
    return <video className="pp-video" src={src} controls playsInline preload="metadata" />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  if (video.external_url && isImageMedia(video)) return <img className="pp-video pp-media-img" src={video.external_url} alt={`Demonstração: ${video.title}`} loading="lazy" />;
  const embed = video.external_url ? youtubeEmbed(video.external_url) : null;
  if (embed) return <iframe className="pp-video" src={embed} title={video.title} allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />;
  return video.external_url ? <a className="pp-btn ghost sm" href={video.external_url} target="_blank" rel="noopener noreferrer"><Link2 size={16} />Abrir vídeo</a> : null;
}

/** Botão "Ver vídeo" que abre o player embaixo (aluno e personal). */
export function VideoToggle({ video }: { video: PtVideo }) {
  const [open, setOpen] = useState(false);
  return <div className="pp-video-wrap">
    <button type="button" className={"pp-btn sm " + (open ? "ghost" : "video")} onClick={() => setOpen(o => !o)}>{open ? <><X size={16} />{isImageMedia(video) ? "Fechar imagem" : "Fechar vídeo"}</> : <><PlayCircle size={16} />{isImageMedia(video) ? "Ver imagem" : "Ver vídeo"}</>}</button>
    {open && <VideoPlayer video={video} />}
  </div>;
}

/** Personal: gravar/enviar o vídeo do exercício ou colar um link. Vale para todos os alunos com esse exercício. */
export function ExerciseVideo({ name, video, onChange }: { name: string; video: PtVideo | null; onChange: (v: PtVideo | null) => void }) {
  const sb = useMemo(() => createClient(), []);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [linking, setLinking] = useState(false); const [url, setUrl] = useState("");

  async function save(patch: { storage_path: string | null; external_url: string | null }) {
    const { data: { user } } = await sb.auth.getUser(); if (!user) return null;
    const { data, error } = await sb.from("viva_pt_videos").upsert({ trainer_id: user.id, exercise_key: videoKey(name), title: name.slice(0, 80), ...patch, updated_at: new Date().toISOString() }, { onConflict: "trainer_id,exercise_key" }).select("*").single();
    if (error || !data) { console.error("VIVA pt video", error); setErr("Não consegui salvar o vídeo. Tente de novo."); return null; }
    if (video?.storage_path && video.storage_path !== patch.storage_path) await sb.storage.from("viva-pt-videos").remove([video.storage_path]);
    onChange(data as PtVideo); return data;
  }
  async function upload(file: File | undefined) {
    if (!file) return; setErr("");
    const image = IMG_TYPES.includes(file.type);
    if (!file.type.startsWith("video/") && !image) { setErr("Escolha um vídeo, uma foto (JPG, PNG, WebP) ou um GIF."); return; }
    if (image && file.size > 8 * 1024 * 1024) { setErr("A foto ou o GIF pode ter até 8 MB."); return; }
    if (file.size > VIDEO_MAX_MB * 1024 * 1024) { setErr(`O vídeo passou de ${VIDEO_MAX_MB} MB. Grave um trecho mais curto (até uns 30 segundos) ou em qualidade 720p.`); return; }
    setBusy(image ? "Enviando imagem…" : "Enviando vídeo… não feche a tela");
    const { data: { user } } = await sb.auth.getUser();
    const ext = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "mp4";
    const path = `${user?.id}/${crypto.randomUUID()}.${ext}`;
    const type = file.type === "video/x-m4v" ? "video/mp4" : file.type;
    const { error } = await sb.storage.from("viva-pt-videos").upload(path, file, { contentType: type, cacheControl: "31536000", upsert: false });
    if (error) { console.error("VIVA pt video upload", error); setBusy(""); setErr("Não consegui enviar o vídeo. Confira a internet e tente de novo."); return; }
    await save({ storage_path: path, external_url: null }); setBusy("");
    if (input.current) input.current.value = "";
  }
  async function saveLink() {
    const u = url.trim(); setErr("");
    if (!/^https:\/\/\S+$/.test(u)) { setErr("Cole um link começando com https:// (YouTube, por exemplo)."); return; }
    setBusy("Salvando…"); if (await save({ storage_path: null, external_url: u.slice(0, 500) })) { setLinking(false); setUrl(""); } setBusy("");
  }
  async function remove() {
    if (!video || !confirm(`Remover a demonstração de "${name}"? Ela some para todos os alunos.`)) return;
    const { error } = await sb.from("viva_pt_videos").delete().eq("id", video.id);
    if (error) { setErr("Não consegui remover."); return; }
    if (video.storage_path) await sb.storage.from("viva-pt-videos").remove([video.storage_path]);
    onChange(null);
  }

  return <div className="pp-exvideo">
    <input ref={input} type="file" accept="video/*,image/jpeg,image/png,image/webp,image/gif" hidden onChange={e => upload(e.target.files?.[0])} />
    {busy ? <p className="pp-muted pp-busy">{busy}</p> : video ? <div className="pp-row-btns start">
      <VideoToggle video={video} />
      <button type="button" className="pp-btn ghost sm" onClick={() => input.current?.click()}><Video size={16} />Trocar</button>
      <button type="button" className="pp-icon-btn danger" onClick={remove} aria-label="Remover vídeo"><Trash2 size={16} /></button>
    </div> : linking ? <div className="pp-link-row">
      <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://youtube.com/…" inputMode="url" aria-label="Link do vídeo" />
      <button type="button" className="pp-btn sm" onClick={saveLink}>Salvar</button>
      <button type="button" className="pp-icon-btn" onClick={() => setLinking(false)} aria-label="Cancelar"><X size={16} /></button>
    </div> : <div className="pp-row-btns start">
      <button type="button" className="pp-btn sm video" onClick={() => input.current?.click()}><Video size={16} />Vídeo, foto ou GIF</button>
      <button type="button" className="pp-btn ghost sm" onClick={() => setLinking(true)}><Link2 size={16} />Link</button>
    </div>}
    {err && <p className="pp-error" role="alert">{err}</p>}
  </div>;
}
