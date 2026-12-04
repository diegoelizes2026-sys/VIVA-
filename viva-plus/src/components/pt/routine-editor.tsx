"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ChevronLeft, ClipboardList, Copy, CopyPlus, Eye, History, MessageCircle, Pencil, Plus, Printer, Sparkles, Trash2 } from "lucide-react";
import { VideoToggle } from "@/components/pt/pt-video";
import { WEEKDAYS, restLabel, weekdaysLabel } from "@/lib/personal-panel";
import { createClient } from "@/lib/supabase/client";
import { LEVELS, countSets, fmtDate, levelLabel, videoKey, type Level, type PtExercise, type PtRoutine, type PtStudent, type PtVideo, type PtWorkout } from "@/lib/personal-panel";
import { ExerciseVideo } from "@/components/pt/pt-video";
import type { LibExercise } from "@/lib/exercise-library";
import ExercisePicker from "@/components/pt/exercise-picker";
import { Sheet } from "@/components/pt/pt-ui";

const LETTERS = "ABCDEFG";


/** Aba "Treinos" do aluno: rotinas, treinos de cada rotina e exercícios (série/rep, carga e intervalo). */
export default function RoutineEditor({ student }: { student: PtStudent }) {
  const sb = useMemo(() => createClient(), []);
  const [routines, setRoutines] = useState<PtRoutine[] | null>(null);
  const [workouts, setWorkouts] = useState<PtWorkout[]>([]);
  const [exercises, setExercises] = useState<PtExercise[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [wid, setWid] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [form, setForm] = useState<PtRoutine | "new" | null>(null);
  const [picking, setPicking] = useState(false);
  const [copying, setCopying] = useState<PtRoutine | "from" | null>(null);
  const [ai, setAi] = useState(false);
  const [preview, setPreview] = useState(false);
  const [loadingW, setLoadingW] = useState(false);
  const [err, setErr] = useState("");
  const [videos, setVideos] = useState<Map<string, PtVideo>>(new Map());
  const [history, setHistory] = useState(false);

  // Vídeos do personal (um por exercício, valem para todos os alunos).
  useEffect(() => {
    sb.auth.getUser().then(({ data: { user } }) => user && sb.from("viva_pt_videos").select("*").eq("trainer_id", user.id)
      .then(({ data }) => setVideos(new Map(((data ?? []) as PtVideo[]).map(v => [v.exercise_key, v])))));
  }, [sb]);
  const setVideo = (name: string, v: PtVideo | null) => setVideos(m => { const n = new Map(m); if (v) n.set(videoKey(name), v); else n.delete(videoKey(name)); return n; });

  useEffect(() => {
    sb.from("viva_pt_routines").select("*").eq("student_link_id", student.id).order("archived").order("position").order("created_at", { ascending: false })
      .then(({ data, error }) => { if (error) console.error("VIVA pt routines", error); setRoutines((data ?? []) as PtRoutine[]); });
  }, [sb, student.id]);

  useEffect(() => {
    if (!current) return;
    setWorkouts([]); setExercises([]); setWid(null); setLoadingW(true);
    sb.from("viva_pt_workouts").select("*").eq("routine_id", current).order("position").then(async ({ data }) => {
      const ws = (data ?? []) as PtWorkout[]; setWorkouts(ws); setWid(ws[0]?.id ?? null);
      if (ws.length) { const { data: ex } = await sb.from("viva_pt_exercises").select("*").in("workout_id", ws.map(w => w.id)).order("position"); setExercises((ex ?? []) as PtExercise[]); }
      setLoadingW(false);
    });
  }, [sb, current]);

  const fail = (e: unknown) => { console.error("VIVA pt routine", e); setErr("Não consegui salvar. Confira a conexão e tente de novo."); };
  async function uid() { const { data } = await sb.auth.getUser(); return data.user?.id; }

  async function saveRoutine(f: { name: string; goal: string; level: Level | ""; starts_on: string; ends_on: string; count: number }) {
    setErr("");
    const row = { name: f.name.trim(), goal: f.goal.trim() || null, level: f.level || null, starts_on: f.starts_on || null, ends_on: f.ends_on || null, updated_at: new Date().toISOString() };
    if (form && form !== "new") {
      const { data, error } = await sb.from("viva_pt_routines").update(row).eq("id", form.id).select("*").single();
      if (error) return fail(error);
      setRoutines(l => (l ?? []).map(r => (r.id === form.id ? (data as PtRoutine) : r))); setForm(null); return;
    }
    const trainer_id = await uid();
    const { data, error } = await sb.from("viva_pt_routines").insert({ ...row, trainer_id, student_link_id: student.id }).select("*").single();
    if (error || !data) return fail(error);
    if (f.count > 0) await sb.from("viva_pt_workouts").insert(Array.from({ length: f.count }, (_, i) => ({ trainer_id, routine_id: data.id, name: `Treino ${LETTERS[i]}`, position: i })));
    setRoutines(l => [data as PtRoutine, ...(l ?? [])]); setForm(null); setCurrent(data.id);
  }
  async function archive(r: PtRoutine) {
    const { error } = await sb.from("viva_pt_routines").update({ archived: !r.archived, updated_at: new Date().toISOString() }).eq("id", r.id);
    if (error) return fail(error);
    setRoutines(l => (l ?? []).map(x => (x.id === r.id ? { ...x, archived: !r.archived } : x)));
  }
  async function removeRoutine(r: PtRoutine) {
    if (!confirm(`Excluir a rotina "${r.name}" e todos os treinos dela?`)) return;
    const { error } = await sb.from("viva_pt_routines").delete().eq("id", r.id);
    if (error) return fail(error);
    setRoutines(l => (l ?? []).filter(x => x.id !== r.id)); if (current === r.id) setCurrent(null);
  }

  async function addWorkout() {
    const name = prompt("Nome do treino", `Treino ${LETTERS[workouts.length] ?? workouts.length + 1}`)?.trim();
    if (!name || !current) return;
    const { data, error } = await sb.from("viva_pt_workouts").insert({ trainer_id: await uid(), routine_id: current, name: name.slice(0, 60), position: workouts.length }).select("*").single();
    if (error || !data) return fail(error);
    setWorkouts(l => [...l, data as PtWorkout]); setWid(data.id);
  }
  async function renameWorkout(w: PtWorkout) {
    const name = prompt("Novo nome do treino", w.name)?.trim();
    if (!name || name === w.name) return;
    const { error } = await sb.from("viva_pt_workouts").update({ name: name.slice(0, 60) }).eq("id", w.id);
    if (error) return fail(error);
    setWorkouts(l => l.map(x => (x.id === w.id ? { ...x, name: name.slice(0, 60) } : x)));
  }
  async function removeWorkout(w: PtWorkout) {
    if (!confirm(`Excluir "${w.name}" e os exercícios dele?`)) return;
    const { error } = await sb.from("viva_pt_workouts").delete().eq("id", w.id);
    if (error) return fail(error);
    const rest = workouts.filter(x => x.id !== w.id); setWorkouts(rest); setExercises(l => l.filter(e => e.workout_id !== w.id)); setWid(rest[0]?.id ?? null);
  }

  // Dias da semana do treino (o aluno vê "Treino de hoje").
  async function toggleDay(w: PtWorkout, d: number) {
    const cur = w.weekdays ?? [];
    const next = (cur.includes(d) ? cur.filter(x => x !== d) : [...cur, d]).sort();
    setWorkouts(l => l.map(x => (x.id === w.id ? { ...x, weekdays: next } : x)));
    const { error } = await sb.from("viva_pt_workouts").update({ weekdays: next }).eq("id", w.id);
    if (error) { setWorkouts(l => l.map(x => (x.id === w.id ? { ...x, weekdays: cur } : x))); fail(error); }
  }
  // Duplicar um treino dentro da mesma ficha (com todos os exercícios).
  async function duplicateWorkout(w: PtWorkout) {
    if (!current) return;
    const trainer_id = await uid();
    const name = `${w.name} (cópia)`.slice(0, 60);
    const { data, error } = await sb.from("viva_pt_workouts").insert({ trainer_id, routine_id: current, name, notes: w.notes, position: workouts.length }).select("*").single();
    if (error || !data) return fail(error);
    const src = exercises.filter(e => e.workout_id === w.id).sort((a, b) => a.position - b.position);
    let copied: PtExercise[] = [];
    if (src.length) {
      const { data: ex, error: e2 } = await sb.from("viva_pt_exercises").insert(src.map((e, i) => ({ trainer_id, workout_id: data.id, name: e.name, muscle: e.muscle, sets_reps: e.sets_reps, load: e.load, rest_seconds: e.rest_seconds, notes: e.notes, position: i }))).select("*");
      if (e2) return fail(e2);
      copied = (ex ?? []) as PtExercise[];
    }
    setWorkouts(l => [...l, data as PtWorkout]); setExercises(l => [...l, ...copied]); setWid(data.id);
  }

  async function addExercises(list: LibExercise[]) {
    setPicking(false); if (!wid) return;
    const trainer_id = await uid(); const base = exercises.filter(e => e.workout_id === wid).length;
    const { data, error } = await sb.from("viva_pt_exercises").insert(list.map((e, i) => ({ trainer_id, workout_id: wid, name: e.name, muscle: e.muscle, sets_reps: e.sets, rest_seconds: e.rest || null, position: base + i }))).select("*");
    if (error) return fail(error);
    setExercises(l => [...l, ...((data ?? []) as PtExercise[])]);
  }
  function edit(id: string, patch: Partial<PtExercise>) { setExercises(l => l.map(e => (e.id === id ? { ...e, ...patch } : e))); }
  async function persist(e: PtExercise) {
    const { error } = await sb.from("viva_pt_exercises").update({ sets_reps: e.sets_reps?.trim() || null, load: e.load?.trim() || null, rest_seconds: e.rest_seconds, notes: e.notes?.trim() || null }).eq("id", e.id);
    if (error) fail(error);
  }
  async function removeExercise(e: PtExercise) {
    const { error } = await sb.from("viva_pt_exercises").delete().eq("id", e.id);
    if (error) return fail(error);
    setExercises(l => l.filter(x => x.id !== e.id));
  }
  async function move(e: PtExercise, dir: -1 | 1) {
    const list = exercises.filter(x => x.workout_id === e.workout_id).sort((a, b) => a.position - b.position);
    const i = list.findIndex(x => x.id === e.id); const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const updated = list.map((x, k) => ({ ...x, position: k }));
    setExercises(l => l.map(x => updated.find(u => u.id === x.id) ?? x));
    await Promise.all([updated[i], updated[j]].map(x => sb.from("viva_pt_exercises").update({ position: x.position }).eq("id", x.id)));
  }

  if (!routines) return <p className="pp-muted">Carregando treinos…</p>;
  const routine = routines.find(r => r.id === current);

  if (!routine) {
    const visible = routines.filter(r => r.archived === showArchived);
    return <div className="pp-stack">
      <button type="button" className="pp-dashed" onClick={() => setForm("new")}><Plus size={18} />Criar rotina de treino</button>
      <button type="button" className="pp-btn ai" onClick={() => setAi(true)}><Sparkles size={18} />Montar com IA</button>
      <button type="button" className="pp-btn ghost" onClick={() => setCopying("from")}><Copy size={18} />Usar treino de outro aluno</button>
      <div className="pp-chips"><button type="button" className={!showArchived ? "sel" : ""} onClick={() => setShowArchived(false)}>Ativas {routines.filter(r => !r.archived).length}</button><button type="button" className={showArchived ? "sel" : ""} onClick={() => setShowArchived(true)}>Arquivadas {routines.filter(r => r.archived).length}</button></div>
      {err && <p className="pp-error" role="alert">{err}</p>}
      {!visible.length ? <div className="pp-empty"><ClipboardList size={30} aria-hidden /><b>{showArchived ? "Nenhuma rotina arquivada" : "Nenhuma rotina ainda"}</b>{!showArchived && <span>Crie uma rotina (ex.: “Hipertrofia - fase 1”) com os treinos A, B, C e adicione os exercícios da biblioteca.</span>}</div>
        : <ul className="pp-routines">{visible.map(r => <li key={r.id}>
          <button type="button" className="pp-routine" onClick={() => setCurrent(r.id)}>
            <span className="pp-routine-ic" aria-hidden><ClipboardList size={20} /></span>
            <span><b>{r.name}</b>{(r.starts_on || r.ends_on) && <small>{fmtDate(r.starts_on)}{r.ends_on ? ` até ${fmtDate(r.ends_on)}` : ""}</small>}<small>{[r.goal, levelLabel(r.level)].filter(Boolean).join(" · ")}</small></span>
          </button>
          <div className="pp-routine-actions">
            <button type="button" onClick={() => setCopying(r)} aria-label="Copiar rotina" title="Copiar para outro aluno ou nova fase"><Copy size={16} /></button>
            <button type="button" onClick={() => setForm(r)} aria-label="Editar rotina"><Pencil size={16} /></button>
            <button type="button" onClick={() => archive(r)} aria-label={r.archived ? "Desarquivar" : "Arquivar"} title={r.archived ? "Desarquivar (o aluno volta a ver)" : "Arquivar (o aluno deixa de ver)"}>{r.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}</button>
            <button type="button" onClick={() => removeRoutine(r)} aria-label="Excluir rotina" className="danger"><Trash2 size={16} /></button>
          </div>
        </li>)}</ul>}
      {form && <RoutineForm routine={form === "new" ? null : form} onSave={saveRoutine} onClose={() => setForm(null)} />}
      {ai && <AiRoutine student={student} onClose={() => setAi(false)} onSaved={r => { setAi(false); setRoutines(l => [r, ...(l ?? [])]); setCurrent(r.id); }} />}
      {copying && <CopyRoutine student={student} routine={copying === "from" ? null : copying} onClose={() => setCopying(null)}
        onCopied={(id, toThis) => { setCopying(null); if (toThis) sb.from("viva_pt_routines").select("*").eq("id", id).single().then(({ data }) => { if (data) { setRoutines(l => [data as PtRoutine, ...(l ?? [])]); setCurrent(id); } }); }} />}
    </div>;
  }

  const w = workouts.find(x => x.id === wid);
  const wex = exercises.filter(e => e.workout_id === wid).sort((a, b) => a.position - b.position);
  const totalSets = wex.reduce((t, e) => t + countSets(e.sets_reps), 0);
  const byMuscle = Object.entries(wex.reduce<Record<string, number>>((m, e) => { const k = e.muscle || "Outros"; m[k] = (m[k] ?? 0) + countSets(e.sets_reps); return m; }, {})).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);

  return <div className="pp-stack">
    <button type="button" className="pp-back" onClick={() => setCurrent(null)}><ChevronLeft size={18} />Rotinas</button>
    <section className="pp-card">
      <div className="pp-card-head"><div><h2>{routine.name}</h2><p className="pp-muted">{[routine.goal, levelLabel(routine.level), routine.starts_on && `${fmtDate(routine.starts_on)}${routine.ends_on ? " até " + fmtDate(routine.ends_on) : ""}`].filter(Boolean).join(" · ") || "Sem período definido"}</p></div>
        <button type="button" className="pp-icon-btn" onClick={() => setForm(routine)} aria-label="Editar rotina"><Pencil size={16} /></button></div>
      {routine.archived && <p className="pp-note">Rotina arquivada: o aluno não vê estes treinos.</p>}
      <div className="pp-tools">
        <button type="button" onClick={() => setPreview(true)}><Eye size={18} aria-hidden />Visão do aluno</button>
        <a href={`/personal/aluno/${student.id}/imprimir?rotina=${routine.id}`} target="_blank" rel="noopener noreferrer"><Printer size={18} aria-hidden />Baixar treino</a>
        <button type="button" onClick={() => setCopying(routine)}><Copy size={18} aria-hidden />Copiar</button>
        <a href={`https://wa.me/${student.whatsapp ?? ""}?text=${encodeURIComponent(routineText(routine, workouts, exercises, student.name))}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden />WhatsApp</a>
        <button type="button" onClick={() => setHistory(true)}><History size={18} aria-hidden />Histórico</button>
      </div>
      <div className="pp-tabs-scroll" role="tablist">{workouts.map(x => <button type="button" role="tab" key={x.id} aria-selected={x.id === wid} className={x.id === wid ? "sel" : ""} onClick={() => setWid(x.id)}>{x.name}</button>)}
        <button type="button" className="add" onClick={addWorkout}><Plus size={16} />Treino</button></div>
    </section>
    {err && <p className="pp-error" role="alert">{err}</p>}
    {loadingW ? <p className="pp-muted">Carregando treinos…</p> : !w ? <div className="pp-empty"><b>Adicione o primeiro treino desta rotina</b><button type="button" className="pp-btn" onClick={addWorkout}><Plus size={18} />Adicionar treino</button></div> : <>
      <section className="pp-card">
        <div className="pp-card-head"><h2>{w.name}</h2><div className="pp-row-btns"><button type="button" className="pp-icon-btn" onClick={() => renameWorkout(w)} aria-label="Renomear treino"><Pencil size={16} /></button><button type="button" className="pp-icon-btn" onClick={() => duplicateWorkout(w)} aria-label="Duplicar treino" title="Duplicar treino"><CopyPlus size={16} /></button><button type="button" className="pp-icon-btn danger" onClick={() => removeWorkout(w)} aria-label="Excluir treino"><Trash2 size={16} /></button></div></div>
        <div className="pp-days" role="group" aria-label="Dias da semana deste treino">
          <span className="pp-days-label">Dias</span>
          {WEEKDAYS.map(([d, short, full]) => <button key={d} type="button" className={(w.weekdays ?? []).includes(d) ? "on" : ""} aria-pressed={(w.weekdays ?? []).includes(d)} aria-label={full} title={full} onClick={() => toggleDay(w, d)}>{short}</button>)}
          <small className="pp-muted">{(w.weekdays ?? []).length ? weekdaysLabel(w.weekdays) : "Sem dia fixo"}</small>
        </div>
        <div className="pp-summary"><div><span>Exercícios</span><b>{wex.length}</b></div><div><span>Séries no total</span><b>{totalSets || "—"}</b></div></div>
        {byMuscle.length > 0 && <div className="pp-muscles">{byMuscle.map(([m, n]) => <span key={m}>{m} <b>{n}</b></span>)}</div>}
        <small className="pp-muted">Para somar as séries, escreva no formato 4x10, 3x12, 4/10 ou 12-10-8.</small>
      </section>
      <ul className="pp-exercises">{wex.map((e, i) => <li key={e.id} className="pp-ex">
        <div className="pp-ex-head"><span className="pp-ex-n">{i + 1}</span><div><b>{e.name}</b>{e.muscle && <small>{e.muscle}</small>}</div>
          <div className="pp-ex-move"><button type="button" onClick={() => move(e, -1)} disabled={i === 0} aria-label="Subir"><ArrowUp size={15} /></button><button type="button" onClick={() => move(e, 1)} disabled={i === wex.length - 1} aria-label="Descer"><ArrowDown size={15} /></button><button type="button" className="danger" onClick={() => removeExercise(e)} aria-label="Remover exercício"><Trash2 size={15} /></button></div></div>
        <div className="pp-ex-fields">
          <label>Série/rep<input maxLength={30} value={e.sets_reps ?? ""} onChange={ev => edit(e.id, { sets_reps: ev.target.value })} onBlur={() => persist(e)} placeholder="4x10" /></label>
          <label>Carga<input maxLength={40} value={e.load ?? ""} onChange={ev => edit(e.id, { load: ev.target.value })} onBlur={() => persist(e)} placeholder="Ex.: 20kg" /></label>
          <label>Intervalo (s)<input inputMode="numeric" maxLength={3} value={e.rest_seconds ?? ""} onChange={ev => { const v = ev.target.value.replace(/\D/g, ""); edit(e.id, { rest_seconds: v ? Math.min(900, Number(v)) : null }); }} onBlur={() => persist(e)} placeholder="60" /></label>
        </div>
        <input className="pp-ex-note" maxLength={200} value={e.notes ?? ""} onChange={ev => edit(e.id, { notes: ev.target.value })} onBlur={() => persist(e)} placeholder="Observação para o aluno (opcional). Ex.: cada perna, descer devagar" aria-label="Observação" />
        <ExerciseVideo name={e.name} video={videos.get(videoKey(e.name)) ?? null} onChange={v => setVideo(e.name, v)} />
      </li>)}</ul>
      <button type="button" className="pp-btn" onClick={() => setPicking(true)}><Plus size={18} />Adicionar exercício</button>
    </>}
    {picking && <ExercisePicker onPick={addExercises} onClose={() => setPicking(false)} />}
    {history && <Sheet title="Histórico de alterações" onClose={() => setHistory(false)}><RoutineHistory routineId={routine.id} /></Sheet>}
    {preview && <Sheet title={`Como ${student.name.split(" ")[0]} vê no app`} onClose={() => setPreview(false)}>
      <StudentPreview routine={routine} workouts={workouts} exercises={exercises} videos={videos} />
    </Sheet>}
    {copying && <CopyRoutine student={student} routine={copying === "from" ? null : copying} onClose={() => setCopying(null)}
      onCopied={(id, toThis) => { setCopying(null); if (toThis) sb.from("viva_pt_routines").select("*").eq("id", id).single().then(({ data }) => { if (data) { setRoutines(l => [data as PtRoutine, ...(l ?? [])]); setCurrent(id); } }); }} />}
    {form && <RoutineForm routine={form === "new" ? null : form} onSave={saveRoutine} onClose={() => setForm(null)} />}
  </div>;
}

function RoutineForm({ routine, onSave, onClose }: { routine: PtRoutine | null; onSave: (f: { name: string; goal: string; level: Level | ""; starts_on: string; ends_on: string; count: number }) => Promise<void>; onClose: () => void }) {
  const [f, setF] = useState({ name: routine?.name ?? "", goal: routine?.goal ?? "", level: (routine?.level ?? "") as Level | "", starts_on: routine?.starts_on ?? "", ends_on: routine?.ends_on ?? "", count: 3 });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) { setErr("Dê um nome para a rotina."); return; }
    if (f.starts_on && f.ends_on && f.ends_on < f.starts_on) { setErr("A data final precisa ser depois do início."); return; }
    setBusy(true); await onSave(f); setBusy(false);
  }
  return <Sheet title={routine ? "Editar rotina" : "Nova rotina de treino"} onClose={onClose}>
    <form className="pp-form" onSubmit={submit}>
      <label>Nome da rotina<input autoFocus required maxLength={80} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Ex.: Hipertrofia - fase 1" /></label>
      <div className="pp-row">
        <label>Objetivo<input maxLength={80} value={f.goal} onChange={e => setF({ ...f, goal: e.target.value })} placeholder="Ex.: Redução de gordura" /></label>
        <label>Nível<select value={f.level} onChange={e => setF({ ...f, level: e.target.value as Level | "" })}><option value="">Escolha</option>{LEVELS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
      </div>
      <div className="pp-row">
        <label>Início<input type="date" value={f.starts_on} onChange={e => setF({ ...f, starts_on: e.target.value })} /></label>
        <label>Fim<input type="date" value={f.ends_on} onChange={e => setF({ ...f, ends_on: e.target.value })} /></label>
      </div>
      {!routine && <label>Quantos treinos (A, B, C…)?<div className="pp-chips">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} className={f.count === n ? "sel" : ""} onClick={() => setF({ ...f, count: n })}>{n === 1 ? "Só A" : "A–" + LETTERS[n - 1]}</button>)}</div></label>}
      {err && <p className="pp-error" role="alert">{err}</p>}
      <button className="pp-btn" disabled={busy}>{busy ? "Salvando…" : routine ? "Salvar" : "Criar rotina"}</button>
    </form>
  </Sheet>;
}

/** Copiar rotina: de uma rotina deste aluno para outro aluno (ou nova fase), ou trazer a rotina de outro aluno para este. */
function CopyRoutine({ student, routine, onClose, onCopied }: { student: PtStudent; routine: PtRoutine | null; onClose: () => void; onCopied: (routineId: string, toThisStudent: boolean) => void }) {
  const sb = useMemo(() => createClient(), []);
  const [students, setStudents] = useState<{ id: string; name: string }[]>([]);
  const [all, setAll] = useState<(PtRoutine & { student: string })[] | null>(null);
  const [target, setTarget] = useState(student.id); const [source, setSource] = useState<string>("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [done, setDone] = useState("");
  useEffect(() => {
    sb.from("viva_pt_students").select("id,name").eq("status", "active").order("name").then(({ data }) => {
      const list = (data ?? []) as { id: string; name: string }[]; setStudents(list);
      if (!routine) sb.from("viva_pt_routines").select("*").neq("student_link_id", student.id).order("created_at", { ascending: false }).limit(200)
        .then(({ data: rs }) => setAll(((rs ?? []) as PtRoutine[]).map(r => ({ ...r, student: list.find(x => x.id === r.student_link_id)?.name ?? "Aluno inativo" }))));
    });
  }, [sb, routine, student.id]);
  async function copy() {
    const from = routine ? routine.id : source; const to = routine ? target : student.id;
    if (!from) { setErr("Escolha a rotina."); return; }
    setBusy(true); setErr("");
    const { data, error } = await sb.rpc("viva_pt_copy_routine", { p_routine: from, p_target_link: to });
    setBusy(false);
    if (error) { console.error("VIVA pt copy", error); setErr("Não consegui copiar. Tente de novo."); return; }
    const id = (data as { routine_id: string }).routine_id;
    if (to === student.id) { onCopied(id, true); return; }
    setDone(`Copiado para ${students.find(x => x.id === to)?.name ?? "o aluno"}! A carga fica em branco para você ajustar para ele.`);
  }
  return <Sheet title={routine ? `Copiar "${routine.name}"` : "Usar treino de outro aluno"} onClose={onClose}>
    {done ? <div className="pp-stack sm"><p className="pp-ok">{done}</p><button type="button" className="pp-btn" onClick={onClose}>Fechar</button></div> : <div className="pp-form">
      {routine ? <label>Copiar para<select value={target} onChange={e => setTarget(e.target.value)}>
        <option value={student.id}>{student.name} (nova fase, mesma ficha)</option>
        {students.filter(x => x.id !== student.id).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select></label>
      : all == null ? <p className="pp-muted">Carregando rotinas…</p>
      : !all.length ? <p className="pp-muted">Você ainda não tem rotinas em outros alunos.</p>
      : <label>Rotina<select value={source} onChange={e => setSource(e.target.value)}><option value="">Escolha</option>{all.map(r => <option key={r.id} value={r.id}>{r.name} · {r.student}</option>)}</select></label>}
      <small className="pp-muted">Copia todos os treinos e exercícios (séries, intervalo e observações). Para outro aluno, a carga fica em branco.</small>
      {err && <p className="pp-error" role="alert">{err}</p>}
      <button type="button" className="pp-btn" onClick={copy} disabled={busy || (!routine && !source)}>{busy ? "Copiando…" : "Copiar"}</button>
    </div>}
  </Sheet>;
}

type Draft = { name: string; notes: string; workouts: { name: string; exercises: { name: string; muscle: string; sets_reps: string; rest_seconds: number; notes: string }[] }[] };
const LOCS = [{ id: "academia", label: "Academia" }, { id: "casa", label: "Em casa" }, { id: "ar_livre", label: "Ao ar livre" }] as const;

/** "Montar com IA": a IA faz o rascunho da rotina; o personal revisa e salva (depois edita como qualquer rotina). */
function AiRoutine({ student, onClose, onSaved }: { student: PtStudent; onClose: () => void; onSaved: (r: PtRoutine) => void }) {
  const sb = useMemo(() => createClient(), []);
  const [f, setF] = useState({ goal: student.goal || "", level: (student.level || "iniciante") as Level, days: 3, minutes: 60, location: "academia" as (typeof LOCS)[number]["id"], focus: "", limitations: "" });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<"" | "gen" | "save">(""); const [err, setErr] = useState(""); const [credits, setCredits] = useState<number | null>(null);
  async function generate() {
    if (f.goal.trim().length < 2) { setErr("Escreva o objetivo do aluno."); return; }
    setBusy("gen"); setErr("");
    try {
      const r = await fetch("/api/personal/ai-routine", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, requestId: crypto.randomUUID() }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.draft) { setErr(j.error || "A IA não conseguiu montar agora. Tente de novo."); return; }
      setDraft(j.draft as Draft); setCredits(typeof j.credits === "number" ? j.credits : null);
    } catch { setErr("Sem conexão. Tente de novo."); } finally { setBusy(""); }
  }
  async function save() {
    if (!draft) return;
    setBusy("save"); setErr("");
    const { data: { user } } = await sb.auth.getUser();
    const { data: routine, error } = await sb.from("viva_pt_routines").insert({ trainer_id: user?.id, student_link_id: student.id, name: draft.name, goal: f.goal.trim().slice(0, 80), level: f.level, position: -Date.now() % 100000 }).select("*").single();
    if (error || !routine) { setBusy(""); setErr("Não consegui salvar. Tente de novo."); return; }
    for (const [i, w] of draft.workouts.entries()) {
      const { data: wk } = await sb.from("viva_pt_workouts").insert({ trainer_id: user?.id, routine_id: routine.id, name: w.name, position: i }).select("id").single();
      if (wk) await sb.from("viva_pt_exercises").insert(w.exercises.map((e, k) => ({ trainer_id: user?.id, workout_id: wk.id, name: e.name, muscle: e.muscle || null, sets_reps: e.sets_reps || null, rest_seconds: e.rest_seconds || null, notes: e.notes || null, position: k })));
    }
    setBusy(""); onSaved(routine as PtRoutine);
  }
  return <Sheet title="Montar rotina com IA" onClose={onClose}>
    {!draft ? <div className="pp-form">
      <p className="pp-muted">A IA monta um rascunho com os treinos e exercícios. Você revisa, ajusta e decide se salva. Usa 3 créditos de IA do seu plano.</p>
      <div className="pp-row">
        <label>Objetivo<input maxLength={80} value={f.goal} onChange={e => setF({ ...f, goal: e.target.value })} placeholder="Ex.: Hipertrofia" /></label>
        <label>Nível<select value={f.level} onChange={e => setF({ ...f, level: e.target.value as Level })}>{LEVELS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
      </div>
      <label>Treinos por semana<div className="pp-chips">{[2, 3, 4, 5, 6].map(n => <button type="button" key={n} className={f.days === n ? "sel" : ""} onClick={() => setF({ ...f, days: n })}>{n}x</button>)}</div></label>
      <label>Tempo por treino<div className="pp-chips">{[30, 45, 60, 75, 90].map(n => <button type="button" key={n} className={f.minutes === n ? "sel" : ""} onClick={() => setF({ ...f, minutes: n })}>{n} min</button>)}</div></label>
      <label>Onde treina<div className="pp-chips">{LOCS.map(l => <button type="button" key={l.id} className={f.location === l.id ? "sel" : ""} onClick={() => setF({ ...f, location: l.id })}>{l.label}</button>)}</div></label>
      <label>Pedido para a IA (opcional)<input maxLength={300} value={f.focus} onChange={e => setF({ ...f, focus: e.target.value })} placeholder="Ex.: ênfase em glúteos, incluir 20 min de esteira" /></label>
      <label>Limitações do aluno (opcional)<input maxLength={300} value={f.limitations} onChange={e => setF({ ...f, limitations: e.target.value })} placeholder="Ex.: dor no joelho esquerdo, hérnia lombar" /></label>
      {err && <p className="pp-error" role="alert">{err}</p>}
      <button type="button" className="pp-btn ai" onClick={generate} disabled={busy === "gen"}><Sparkles size={18} />{busy === "gen" ? "Montando o rascunho…" : "Gerar rascunho"}</button>
    </div> : <div className="pp-stack sm">
      <div className="pp-ai-head"><b>{draft.name}</b>{credits != null && <small>{credits} créditos usados</small>}</div>
      {draft.notes && <p className="pp-note">{draft.notes}</p>}
      <div className="pp-ai-list">{draft.workouts.map(w => <section key={w.name}><h4>{w.name}</h4><ol>{w.exercises.map((e, i) => <li key={i}><b>{e.name}</b><span>{[e.sets_reps, e.rest_seconds ? `${e.rest_seconds}s de descanso` : "", e.muscle].filter(Boolean).join(" · ")}</span>{e.notes && <small>{e.notes}</small>}</li>)}</ol></section>)}</div>
      <small className="pp-muted">Revise antes de entregar: depois de salvar você edita séries, troca exercícios e grava os vídeos como em qualquer rotina. A IA não define carga.</small>
      {err && <p className="pp-error" role="alert">{err}</p>}
      <div className="pp-row-btns"><button type="button" className="pp-btn ghost" onClick={() => setDraft(null)} disabled={busy !== ""}>Ajustar pedido</button><button type="button" className="pp-btn" onClick={save} disabled={busy !== ""}>{busy === "save" ? "Salvando…" : "Salvar rotina"}</button></div>
    </div>}
  </Sheet>;
}

/** "Visão do aluno": a rotina exatamente como o aluno vê no app (abas de treino, séries, carga, descanso e vídeo). */
function StudentPreview({ routine, workouts, exercises, videos }: { routine: PtRoutine; workouts: PtWorkout[]; exercises: PtExercise[]; videos: Map<string, PtVideo> }) {
  const [wid, setWid] = useState(workouts[0]?.id ?? null);
  const w = workouts.find(x => x.id === wid) ?? workouts[0];
  const list = w ? exercises.filter(e => e.workout_id === w.id).sort((a, b) => a.position - b.position) : [];
  return <div className="pp-stack sm pp-preview">
    <p className="pp-muted">{routine.name}{routine.ends_on ? ` · válido até ${fmtDate(routine.ends_on)}` : ""}</p>
    <div className="pp-tabs-scroll">{workouts.map(x => <button type="button" key={x.id} className={x.id === w?.id ? "sel" : ""} onClick={() => setWid(x.id)}>{x.name}</button>)}</div>
    {!list.length ? <p className="pp-muted">Este treino ainda não tem exercícios.</p> : <ul className="pp-exercises">{list.map((x, i) => <li key={x.id} className="pp-ex view">
      <div className="pp-ex-head"><span className="pp-ex-n">{i + 1}</span><div><b>{x.name}</b>{x.muscle && <small>{x.muscle}</small>}</div></div>
      <dl className="pp-ex-info">{x.sets_reps && <div><dt>Séries</dt><dd>{x.sets_reps}</dd></div>}{x.load && <div><dt>Carga</dt><dd>{x.load}</dd></div>}{x.rest_seconds ? <div><dt>Intervalo</dt><dd>{restLabel(x.rest_seconds)}</dd></div> : null}</dl>
      {x.notes && <p className="pp-ex-obs">{x.notes}</p>}
      {videos.get(videoKey(x.name)) && <VideoToggle video={videos.get(videoKey(x.name))!} />}
    </li>)}</ul>}
    <small className="pp-muted">No app, o aluno ainda tem “Iniciar treino”, marca cada exercício, usa o cronômetro de descanso e anota a carga usada.</small>
  </div>;
}

/** Texto da ficha para mandar ao aluno pelo WhatsApp. */
function routineText(routine: PtRoutine, workouts: PtWorkout[], exercises: PtExercise[], studentName: string) {
  const lines = [`Oi, ${studentName.split(" ")[0]}! Seu treino: *${routine.name}*`];
  if (routine.starts_on) lines.push(`De ${fmtDate(routine.starts_on)}${routine.ends_on ? ` até ${fmtDate(routine.ends_on)}` : ""}`);
  for (const w of workouts) {
    lines.push("", `*${w.name}*${w.weekdays?.length ? ` (${weekdaysLabel(w.weekdays)})` : ""}`);
    exercises.filter(e => e.workout_id === w.id).sort((a, b) => a.position - b.position).forEach((e, i) =>
      lines.push(`${i + 1}. ${e.name}${e.sets_reps ? ` — ${e.sets_reps}` : ""}${e.load ? ` · ${e.load}` : ""}${e.rest_seconds ? ` · descanso ${e.rest_seconds}s` : ""}${e.notes ? ` (${e.notes})` : ""}`));
  }
  lines.push("", "Os vídeos e o cronômetro estão no app VIVA+, em Meu Personal.");
  return lines.join("\n");
}

type HistoryRow = { id: number; happened_at: string; action: string; detail: string | null };
/** Histórico de alterações da ficha (registrado automaticamente pelo banco). */
function RoutineHistory({ routineId }: { routineId: string }) {
  const sb = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  useEffect(() => {
    sb.from("viva_pt_routine_history").select("id,happened_at,action,detail").eq("routine_id", routineId).order("happened_at", { ascending: false }).limit(100)
      .then(({ data }) => setRows((data ?? []) as HistoryRow[]));
  }, [sb, routineId]);
  if (!rows) return <p className="pp-muted">Carregando…</p>;
  if (!rows.length) return <p className="pp-muted">Nenhuma alteração registrada ainda. A partir de agora, cada mudança nesta ficha aparece aqui.</p>;
  return <ol className="pp-history">{rows.map(r => <li key={r.id}>
    <time>{new Date(r.happened_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })}</time>
    <b>{r.action}</b>{r.detail && <span>{r.detail}</span>}
  </li>)}</ol>;
}
