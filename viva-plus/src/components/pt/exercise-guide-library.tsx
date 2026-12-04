"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { BookOpen, Check, ChevronDown, ChevronLeft, ChevronUp, Copy, MessageCircle, Plus, Search, Trash2, Video } from "lucide-react";
import { CATEGORIES, EXERCISES, MUSCLES, type LibCategory } from "@/lib/exercise-library";
import { GUIDES, exerciseText, type Guide } from "@/lib/exercise-guide";
import { mediaFor } from "@/lib/exercise-media";
import { ExerciseFigures, ExerciseThumb } from "@/components/pt/exercise-figures";

type Mine = { id: string; name: string; muscle_group: string; category: LibCategory; instructions: string | null; video_url: string | null };
type Row = { key: string; name: string; muscle: string; category: LibCategory; sets?: string; rest?: number; guide?: Guide | null; instructions?: string | null; video_url?: string | null; mineId?: string };
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Painel do Personal › Biblioteca: como fazer e erros comuns de cada exercício, para consultar e mandar ao aluno. */
export default function ExerciseGuideLibrary() {
  const [mine, setMine] = useState<Mine[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [q, setQ] = useState(""); const [cat, setCat] = useState<LibCategory | "">(""); const [muscle, setMuscle] = useState("");
  const [onlyGuide, setOnlyGuide] = useState(false);
  const [onlyFig, setOnlyFig] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = () => fetch("/api/partners/exercises", { cache: "no-store" }).then(r => r.json()).then(d => { setMine(d.list || []); setUnavailable(Boolean(d.unavailable)); }).catch(() => null);
  useEffect(() => { load(); }, []);

  const rows: Row[] = useMemo(() => [
    ...mine.map(m => ({ key: `m-${m.id}`, name: m.name, muscle: m.muscle_group, category: m.category, instructions: m.instructions, video_url: m.video_url, mineId: m.id })),
    ...EXERCISES.map(x => ({ key: x.name, name: x.name, muscle: x.muscle, category: x.category, sets: x.sets, rest: x.rest, guide: GUIDES[x.name] ?? null })),
  ], [mine]);
  const shown = rows.filter(r => (!cat || r.category === cat) && (!muscle || r.muscle === muscle) && (!onlyGuide || r.guide || r.mineId) && (!onlyFig || mediaFor(r.name)) && (!q || norm(`${r.name} ${r.muscle} ${r.guide?.muscles ?? ""}`).includes(norm(q))));
  const guideCount = EXERCISES.filter(x => GUIDES[x.name]).length;
  const figCount = EXERCISES.filter(x => mediaFor(x.name)).length;

  async function remove(id: string) {
    if (!confirm("Apagar este exercício?")) return;
    const r = await fetch(`/api/partners/exercises?id=${id}`, { method: "DELETE" }); if (r.ok) load();
  }

  return <div className="pp-stack">
    <Link href="/personal?aba=mais" className="pp-back"><ChevronLeft size={18} />Painel</Link>
    <section className="pp-hero"><span className="pp-eyebrow">BIBLIOTECA</span><h1>Exercícios</h1><p>{EXERCISES.length} exercícios, {guideCount} com passo a passo e erros comuns e {figCount} com ilustração. Consulte e mande para o aluno pelo WhatsApp com um toque.</p></section>

    <section className="pp-card">
      <label className="pp-search"><Search size={18} aria-hidden /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar exercício ou músculo" aria-label="Buscar exercício" /></label>
      <div className="pp-chips" role="group" aria-label="Categoria">
        <button type="button" className={!cat ? "sel" : ""} onClick={() => setCat("")}>Todos</button>
        {CATEGORIES.map(c => <button type="button" key={c} className={cat === c ? "sel" : ""} onClick={() => setCat(cat === c ? "" : c)}>{c}</button>)}
      </div>
      <div className="pp-lib-tools">
        <select value={muscle} onChange={e => setMuscle(e.target.value)} aria-label="Músculo"><option value="">Todos os músculos</option>{MUSCLES.map(m => <option key={m}>{m}</option>)}</select>
        <label className="pp-lib-check"><input type="checkbox" checked={onlyGuide} onChange={e => setOnlyGuide(e.target.checked)} /> Só com passo a passo</label>
        <label className="pp-lib-check"><input type="checkbox" checked={onlyFig} onChange={e => setOnlyFig(e.target.checked)} /> Só com ilustração</label>
        {!unavailable && <button type="button" className="pp-btn sm" onClick={() => setAdding(!adding)}><Plus size={16} aria-hidden />{adding ? "Fechar" : "Criar exercício"}</button>}
      </div>
      {adding && <NewExercise onSaved={() => { setAdding(false); load(); }} />}
    </section>

    {shown.length === 0 ? <p className="pp-muted">Nenhum exercício com esses filtros.</p> : <ul className="pp-lib-list">{shown.map(r => {
      const isOpen = open === r.key;
      const media = r.mineId ? null : mediaFor(r.name);
      const text = exerciseText({ name: r.name, sets: r.sets, rest: r.rest, guide: r.guide, instructions: r.instructions, video_url: r.video_url });
      return <li key={r.key} className={isOpen ? "open" : ""}>
        <button type="button" className="pp-lib-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.key)}>
          {media ? <ExerciseThumb media={media} /> : <span className="pp-gi t-violet"><BookOpen size={20} aria-hidden /></span>}
          <span className="pp-lib-name"><b>{r.name}</b><small>{r.muscle} · {r.category}{r.sets ? ` · ${r.sets}` : ""}</small></span>
          {r.mineId ? <em className="pp-badge ok">Meu</em> : r.guide ? <em className="pp-badge none">Passo a passo</em> : null}
          {isOpen ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
        </button>
        {isOpen && <div className="pp-lib-body">
          {media && <ExerciseFigures media={media} name={r.name} />}
          {r.sets && <p className="pp-muted">Sugestão: <b>{r.sets}</b>{r.rest ? <> · descanso de <b>{r.rest}s</b></> : null}</p>}
          {r.guide && <><p className="pp-lib-muscles"><b>Músculos:</b> {r.guide.muscles}</p>
            <h3>Como fazer</h3><ol>{r.guide.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            <h3>Erros comuns</h3><ul>{r.guide.mistakes.map((s, i) => <li key={i}>{s}</li>)}</ul></>}
          {r.instructions && <p className="pp-lib-instr">{r.instructions}</p>}
          {!r.guide && !r.instructions && <p className="pp-muted">Este exercício ainda não tem passo a passo. Você pode gravar seu vídeo dele em Meus vídeos.</p>}
          {r.video_url && <a className="pp-link" href={r.video_url} target="_blank" rel="noopener noreferrer"><Video size={15} aria-hidden /> Ver vídeo</a>}
          <div className="pp-an-btns">
            <a className="pp-btn sm pp-wa-btn" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} aria-hidden />Mandar no WhatsApp</a>
            <CopyText text={text} />
            {!r.mineId && <Link className="pp-btn ghost sm" href="/personal/videos"><Video size={16} aria-hidden />Meus vídeos</Link>}
            {r.mineId && <button type="button" className="pp-btn ghost sm pp-danger" onClick={() => remove(r.mineId!)}><Trash2 size={16} aria-hidden />Apagar</button>}
          </div>
        </div>}
      </li>;
    })}</ul>}
  </div>;
}

function CopyText({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" className="pp-btn ghost sm" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 2000); } catch { /* sem permissão */ } }}>{ok ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{ok ? "Copiado" : "Copiar texto"}</button>;
}

function NewExercise({ onSaved }: { onSaved: () => void }) {
  const [f, setF] = useState({ name: "", muscle_group: "Quadríceps", category: "Musculação" as LibCategory, instructions: "", video_url: "" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const r = await fetch("/api/partners/exercises", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(j.error || "Não consegui salvar."); return; }
    onSaved();
  }
  return <form className="pp-form pp-lib-new" onSubmit={save}>
    <label>Nome do exercício<input required maxLength={80} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Ex.: Agachamento sumô com pausa" /></label>
    <div className="pp-row">
      <label>Músculo<select value={f.muscle_group} onChange={e => setF({ ...f, muscle_group: e.target.value })}>{MUSCLES.map(m => <option key={m}>{m}</option>)}</select></label>
      <label>Categoria<select value={f.category} onChange={e => setF({ ...f, category: e.target.value as LibCategory })}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
    </div>
    <label>Como fazer<textarea rows={4} maxLength={800} value={f.instructions} onChange={e => setF({ ...f, instructions: e.target.value })} placeholder="Posição inicial, execução e cuidados." /></label>
    <label>Link de vídeo (opcional)<input inputMode="url" maxLength={300} value={f.video_url} onChange={e => setF({ ...f, video_url: e.target.value })} placeholder="https://youtube.com/…" /></label>
    {err && <p className="pp-error" role="alert">{err}</p>}
    <button className="pp-btn" disabled={busy}>{busy ? "Salvando…" : "Salvar exercício"}</button>
  </form>;
}
