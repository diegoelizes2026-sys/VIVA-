"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Video } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { EXERCISES } from "@/lib/exercise-library";
import { videoKey, type PtVideo } from "@/lib/personal-panel";
import { ExerciseVideo } from "@/components/pt/pt-video";

/** Biblioteca de vídeos do personal: um vídeo por exercício, usado em todos os treinos dos alunos. */
export default function VideoLibrary() {
  const sb = useMemo(() => createClient(), []);
  const [videos, setVideos] = useState<PtVideo[] | null>(null);
  const [used, setUsed] = useState<string[]>([]);
  const [name, setName] = useState("");
  useEffect(() => {
    sb.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const [{ data: v }, { data: ex }] = await Promise.all([
        sb.from("viva_pt_videos").select("*").eq("trainer_id", user.id).order("title"),
        sb.from("viva_pt_exercises").select("name").eq("trainer_id", user.id).limit(2000),
      ]);
      setVideos((v ?? []) as PtVideo[]);
      setUsed([...new Set((ex ?? []).map(e => e.name as string))].sort((a, b) => a.localeCompare(b)));
    });
  }, [sb]);
  if (!videos) return <p className="pp-muted pp-loading">Carregando vídeos…</p>;
  const has = new Set(videos.map(v => v.exercise_key));
  const missing = used.filter(n => !has.has(videoKey(n)));
  const pick = name.trim();
  const update = (n: string, v: PtVideo | null) => setVideos(l => { const rest = (l ?? []).filter(x => x.exercise_key !== videoKey(n)); return v ? [...rest, v].sort((a, b) => a.title.localeCompare(b.title)) : rest; });

  return <div className="pp-stack">
    <Link href="/personal" className="pp-back"><ChevronLeft size={18} />Painel</Link>
    <section className="pp-hero"><span className="pp-eyebrow">SEUS VÍDEOS</span><h1>Vídeos dos exercícios</h1><p>Grave cada exercício uma vez (de 10 a 30 segundos, mostrando a execução). Ele aparece para todos os alunos que têm esse exercício no treino.</p></section>
    <section className="pp-card">
      <h2><Video size={18} aria-hidden /> Novo vídeo</h2>
      <label className="pp-form"><span className="pp-muted">Nome do exercício</span><input list="pp-ex-names" value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: Agachamento livre" maxLength={80} /></label>
      <datalist id="pp-ex-names">{[...new Set([...used, ...EXERCISES.map(e => e.name)])].map(n => <option key={n} value={n} />)}</datalist>
      {pick.length >= 2 && <ExerciseVideo key={videoKey(pick)} name={pick} video={videos.find(v => v.exercise_key === videoKey(pick)) ?? null} onChange={v => update(pick, v)} />}
    </section>
    {missing.length > 0 && <section className="pp-card">
      <h2>Exercícios dos seus alunos sem vídeo ({missing.length})</h2>
      <ul className="pp-vlist">{missing.map(n => <li key={n}><b>{n}</b><ExerciseVideo name={n} video={null} onChange={v => update(n, v)} /></li>)}</ul>
    </section>}
    <section className="pp-card">
      <h2>Vídeos gravados ({videos.length})</h2>
      {videos.length ? <ul className="pp-vlist">{videos.map(v => <li key={v.id}><b>{v.title}</b><ExerciseVideo name={v.title} video={v} onChange={x => update(v.title, x)} /></li>)}</ul> : <p className="pp-muted">Nenhum vídeo ainda.</p>}
    </section>
  </div>;
}
