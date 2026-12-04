"use client";
import { ExerciseHowTo } from "@/components/pt/exercise-howto";
import StudentFiles from "@/components/pt/student-files";
import PtChat from "@/components/pt/pt-chat";
import { StudentPayments, StudentProfileCard } from "@/components/pt/student-account";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bot, Camera, Check, ChevronRight, ClipboardList, Dumbbell, MessageSquareText, Play, Ruler, Timer, Trophy, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addDays, engagement, fmtDate, num, restLabel, todayISO, videoKey, waLink, type PtExercise, type PtFeedback, type PtLoadLog, type PtRoutine, type PtVideo, type PtWorkout } from "@/lib/personal-panel";
import { VideoToggle } from "@/components/pt/pt-video";
import { weekdaysLabel } from "@/lib/personal-panel";
import { FeedbackForm, FeedbackItem } from "@/components/pt/feedback";
import { StudentWeeklyCheckin } from "@/components/pt/weekly-checkin";
import { ReminderPrefs, StudentSessions } from "@/components/pt/agenda";
import Assessments from "@/components/pt/assessments";
import LoadProgress from "@/components/pt/load-progress";
import { Sheet } from "@/components/pt/pt-ui";
import { MonthCalendar, WeekStrip } from "@/components/pt/pt-ui";
import WhatsAppIcon from "@/components/whatsapp-icon";

export type StudentSection = "treino" | "frequencia" | "avaliacoes" | "feedbacks" | "personal";
export type Trainer = { link_id: string; trainer_name: string; photo_url: string | null; cref: string | null; whatsapp: string | null; instagram: string | null };

/** Aluno: treinos que o personal montou, frequência e "Iniciar treino". */
export default function StudentWorkouts({ embedded = false, section }: { embedded?: boolean; section?: StudentSection }) {
  const sb = useMemo(() => createClient(), []);
  const [trainers, setTrainers] = useState<Trainer[] | null>(null);
  const [link, setLink] = useState<string | null>(null);
  useEffect(() => {
    sb.rpc("viva_pt_my_trainers").then(({ data, error }) => {
      if (error) console.error("VIVA pt my trainers", error);
      const list = (data ?? []) as Trainer[]; setTrainers(list); setLink(list[0]?.link_id ?? null);
    });
  }, [sb]);

  async function leave(t: Trainer) {
    if (!confirm(`Sair do acompanhamento com ${t.trainer_name}? Ele deixa de ver seus novos treinos e feedbacks.`)) return;
    const { error } = await sb.rpc("viva_pt_leave", { p_link: t.link_id });
    if (error) { alert("Não consegui sair agora. Tente de novo."); return; }
    setTrainers(l => (l ?? []).filter(x => x.link_id !== t.link_id)); setLink(null);
  }
  if (!trainers) return <p className="pp-muted pp-loading">Carregando seus treinos…</p>;
  if (!trainers.length && embedded) return null;
  if (!trainers.length) return <div className="pp-empty"><Dumbbell size={30} aria-hidden /><b>Você ainda não tem um personal na VIVA+</b><span>Peça ao seu personal o link de acesso. Quando você entrar por ele, os treinos aparecem aqui.</span><Link className="pp-btn" href="/saude/personais">Encontrar um personal perto de mim</Link></div>;
  const t = trainers.find(x => x.link_id === link) ?? trainers[0];
  // Área "Meu Personal" (abas embaixo): cada aba mostra uma parte; a aba Personal mostra o contato e a opção de sair.
  if (section) return <div className="pp-stack">
    {trainers.length > 1 && <div className="pp-chips">{trainers.map(x => <button key={x.link_id} type="button" className={x.link_id === t.link_id ? "sel" : ""} onClick={() => setLink(x.link_id)}>{x.trainer_name}</button>)}</div>}
    {section === "personal" ? <>
      <section className="pp-trainer big">
        {t.photo_url ? <img src={t.photo_url} alt="" /> : <span className="pp-avatar lg" aria-hidden>{t.trainer_name.slice(0, 1)}</span>}
        <div><span className="pp-eyebrow">SEU PERSONAL</span><b>{t.trainer_name}</b>{t.cref && <small>CREF {t.cref}</small>}</div>
      </section>
      <section className="pp-more">
        {t.whatsapp && <a href={waLink(t.whatsapp)} target="_blank" rel="noopener noreferrer"><span className="pp-gi t-green"><WhatsAppIcon size={22} /></span><span><b>Falar no WhatsApp</b><small>Tire dúvidas sobre o treino com {t.trainer_name.split(" ")[0]}</small></span><ChevronRight size={18} aria-hidden /></a>}
        {t.instagram && <a href={`https://instagram.com/${t.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer"><span className="pp-gi t-pink"><Camera size={22} aria-hidden /></span><span><b>Instagram</b><small>@{t.instagram.replace(/^@/, "")}</small></span><ChevronRight size={18} aria-hidden /></a>}
        <Link href="/saude"><span className="pp-gi t-violet"><Bot size={22} aria-hidden /></span><span><b>Personal com IA da VIVA</b><small>Dúvidas a qualquer hora, água, sono e alimentação</small></span><ChevronRight size={18} aria-hidden /></Link>
      </section>
      <StudentSessions linkId={t.link_id} trainerName={t.trainer_name} />
      <StudentProfileCard linkId={t.link_id} />
      <PtChat linkId={t.link_id} as="student" otherName={t.trainer_name} />
      <StudentPayments linkId={t.link_id} trainerName={t.trainer_name} whatsapp={t.whatsapp} />
      <StudentFiles linkId={t.link_id} trainer={false} />
      <ReminderPrefs who="student" />
      <button type="button" className="pp-text-danger pp-leave" onClick={() => leave(t)}>Sair do acompanhamento com {t.trainer_name.split(" ")[0]}</button>
    </> : <LinkWorkouts key={t.link_id + section} linkId={t.link_id} section={section} trainerName={t.trainer_name} />}
  </div>;
  return <div className="pp-stack">
    {trainers.length > 1 && <div className="pp-chips">{trainers.map(x => <button key={x.link_id} type="button" className={x.link_id === t.link_id ? "sel" : ""} onClick={() => setLink(x.link_id)}>{x.trainer_name}</button>)}</div>}
    <section className="pp-trainer">
      {t.photo_url ? <img src={t.photo_url} alt="" /> : <span className="pp-avatar lg" aria-hidden>{t.trainer_name.slice(0, 1)}</span>}
      <div><span className="pp-eyebrow">SEU PERSONAL</span><b>{t.trainer_name}</b>{t.cref && <small>CREF {t.cref}</small>}</div>
      {t.whatsapp && <a className="pp-wa lg" href={waLink(t.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label="Falar com o personal no WhatsApp"><WhatsAppIcon size={22} /></a>}
    </section>
    <LinkWorkouts key={t.link_id} linkId={t.link_id} />
    <button type="button" className="pp-text-danger pp-leave" onClick={() => leave(t)}>Sair do acompanhamento com {t.trainer_name.split(" ")[0]}</button>
    {!embedded && <Link href="/saude" className="pp-card pp-row-link"><span className="pp-routine-ic" aria-hidden><Bot size={20} /></span><span><b>Personal com IA da VIVA</b><small>Tire dúvidas a qualquer hora, veja dicas e registre água, sono e alimentação.</small></span><ChevronRight size={18} aria-hidden /></Link>}
  </div>;
}

function LinkWorkouts({ linkId, section: fixed, trainerName = "Seu personal" }: { linkId: string; section?: StudentSection; trainerName?: string }) {
  const sb = useMemo(() => createClient(), []);
  const [routines, setRoutines] = useState<PtRoutine[] | null>(null);
  const [workouts, setWorkouts] = useState<PtWorkout[]>([]);
  const [exercises, setExercises] = useState<PtExercise[]>([]);
  const [checkins, setCheckins] = useState<PtFeedback[]>([]);
  const [videos, setVideos] = useState<Map<string, PtVideo>>(new Map());
  const [feedbackFor, setFeedbackFor] = useState<string | null>(null);
  const [loads, setLoads] = useState<PtLoadLog[]>([]);
  const [own_, setSection] = useState<"treino" | "avaliacoes" | "feedbacks">("treino");
  const section = fixed ?? own_;
  const app = !!fixed;
  const [rid, setRid] = useState<string | null>(null); const [wid, setWid] = useState<string | null>(null);
  const [session, setSession] = useState<Set<string> | null>(null); // treino em andamento: exercícios feitos
  const [rest, setRest] = useState<{ id: string; ends: number } | null>(null); const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const today = todayISO();

  useEffect(() => {
    (async () => {
      const [{ data: rs }, { data: cs }] = await Promise.all([
        sb.from("viva_pt_routines").select("*").eq("student_link_id", linkId).eq("archived", false).order("position").order("created_at", { ascending: false }),
        sb.from("viva_pt_checkins").select("*").eq("student_link_id", linkId).gte("done_on", addDays(today, -400)).order("done_on", { ascending: false }),
      ]);
      const r = (rs ?? []) as PtRoutine[]; setRoutines(r); setCheckins((cs ?? []) as PtFeedback[]);
      sb.from("viva_pt_load_logs").select("*").eq("student_link_id", linkId).order("done_on").limit(3000).then(({ data: ls }) => setLoads((ls ?? []) as PtLoadLog[]));
      sb.from("viva_pt_videos").select("*").then(({ data: vs }) => setVideos(new Map(((vs ?? []) as PtVideo[]).map(v => [v.exercise_key, v]))));
      if (!r.length) return;
      const { data: ws } = await sb.from("viva_pt_workouts").select("*").in("routine_id", r.map(x => x.id)).order("position");
      const w = (ws ?? []) as PtWorkout[]; setWorkouts(w);
      if (w.length) { const { data: ex } = await sb.from("viva_pt_exercises").select("*").in("workout_id", w.map(x => x.id)).order("position"); setExercises((ex ?? []) as PtExercise[]); }
      // Sugere o próximo treino da sequência (depois do último feito).
      const first = r[0].id; setRid(first);
      const own = w.filter(x => x.routine_id === first);
      const lastDone = ((cs ?? []) as PtFeedback[]).find(c => own.some(o => o.id === c.workout_id));
      const idx = lastDone ? own.findIndex(o => o.id === lastDone.workout_id) : -1;
      // Se o personal definiu os dias da semana, abre no treino de hoje.
      const dow = ((new Date(today + "T12:00:00").getDay() + 6) % 7) + 1;
      const forToday = own.find(o => (o.weekdays ?? []).includes(dow));
      setWid(forToday?.id ?? own[(idx + 1) % Math.max(own.length, 1)]?.id ?? own[0]?.id ?? null);
    })();
  }, [sb, linkId, today]);

  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => { const n = Date.now(); setNow(n); if (n >= rest.ends) { setRest(null); try { navigator.vibrate?.([200, 100, 200]); } catch { /* sem vibração */ } } }, 250);
    return () => clearInterval(t);
  }, [rest]);

  const days = useMemo(() => new Set(checkins.map(c => c.done_on)), [checkins]);
  if (!routines) return <p className="pp-muted">Carregando…</p>;
  const e = engagement(checkins);
  const freq = <>
    <section className="pp-card"><h2>Sua frequência</h2><WeekStrip days={days} /><p className="pp-muted">{e.monthDays ? `Você treinou ${e.monthDays} ${e.monthDays === 1 ? "dia" : "dias"} este mês.` : "Nenhum treino este mês ainda. Bora começar?"}</p></section>
  </>;
  const withFeedback = checkins.filter(c => c.feedback_at || c.reply);
  const unread = checkins.filter(c => c.replied_at && Date.now() - Date.parse(c.replied_at) < 7 * 86400000).length; // respostas da última semana
  const nav = app ? null : <nav className="pp-tabs three" role="tablist">
    <button type="button" role="tab" aria-selected={section === "treino"} className={section === "treino" ? "sel" : ""} onClick={() => setSection("treino")}><Dumbbell size={15} aria-hidden />Treino</button>
    <button type="button" role="tab" aria-selected={section === "avaliacoes"} className={section === "avaliacoes" ? "sel" : ""} onClick={() => setSection("avaliacoes")}><Ruler size={15} aria-hidden />Avaliações</button>
    <button type="button" role="tab" aria-selected={section === "feedbacks"} className={section === "feedbacks" ? "sel" : ""} onClick={() => setSection("feedbacks")}><MessageSquareText size={15} aria-hidden />Feedbacks{unread ? <i className="pp-dot" aria-label={`${unread} respostas`} /> : null}</button>
  </nav>;
  const feedbackSheet = feedbackFor && <Sheet title="Como foi o treino?" onClose={() => setFeedbackFor(null)}>
    <FeedbackForm checkinId={feedbackFor} onDone={fb => { setCheckins(l => l.map(c => (c.id === feedbackFor ? { ...c, feeling: fb.feeling, pain: fb.pain, comment: fb.comment || null, feedback_at: fb.feeling || fb.comment || fb.pain ? new Date().toISOString() : c.feedback_at } : c))); setFeedbackFor(null); }} />
  </Sheet>;
  if (section === "frequencia") return <>
    <section className="pp-tiles three">
      <div><span className="t-orange"><Dumbbell size={18} aria-hidden /></span><b>{e.monthDays}</b><small>treinos no mês</small></div>
      <div><span className="t-green"><Trophy size={18} aria-hidden /></span><b>{streak(days, today)}</b><small>semanas seguidas</small></div>
      <div><span className="t-violet"><Check size={18} aria-hidden /></span><b>{checkins.length}</b><small>treinos no total</small></div>
    </section>
    {freq}
    <section className="pp-card"><h2>Seus treinos no mês</h2><MonthCalendar days={days} /></section>
    <section className="pp-card"><h2>Últimos treinos</h2>{checkins.length ? <ul className="pp-history">{checkins.slice(0, 12).map(c => <li key={c.id}><span className="pp-gi t-orange"><Dumbbell size={18} aria-hidden /></span><span><b>{c.workout_name || "Treino"}</b><small>{fmtDate(c.done_on)}{c.source === "personal" ? " · marcado pelo personal" : ""}</small></span>{c.feedback_at ? <em className="pp-badge ok">feedback</em> : null}</li>)}</ul> : <p className="pp-muted">Nenhum treino ainda. Bora começar?</p>}</section>
  </>;
  if (section === "avaliacoes") return <>{nav}<Assessments linkId={linkId} editable={false} /><LoadProgress key={loads.length} linkId={linkId} forStudent /></>;
  if (section === "feedbacks") return <>{nav}
    <StudentWeeklyCheckin linkId={linkId} trainerName={trainerName} />
    <section className="pp-card"><h2><MessageSquareText size={18} aria-hidden /> Seus feedbacks e respostas</h2>
      <p className="pp-muted">Depois de cada treino, conte como foi. Seu personal responde por aqui.</p>
      {withFeedback.length ? <ul className="pp-fbs">{withFeedback.map(c => <FeedbackItem key={c.id} item={c} canReply={false} />)}</ul> : <p className="pp-muted">Nenhum feedback ainda. Conclua um treino para mandar o primeiro.</p>}
    </section></>;
  if (!routines.length) return <>{nav}{!app && freq}<div className="pp-empty"><ClipboardList size={30} aria-hidden /><b>Seu personal ainda está montando seus treinos</b><span>Assim que ficarem prontos, eles aparecem aqui.</span></div></>;

  const routine = routines.find(r => r.id === rid) ?? routines[0];
  const own = workouts.filter(w => w.routine_id === routine.id);
  const w = own.find(x => x.id === wid) ?? own[0];
  const todayDow = ((new Date(today + "T12:00:00").getDay() + 6) % 7) + 1;
  const wex = w ? exercises.filter(x => x.workout_id === w.id).sort((a, b) => a.position - b.position) : [];
  const doneToday = w ? checkins.some(c => c.workout_id === w.id && c.done_on === today) : false;

  async function finish() {
    if (!w) return;
    setBusy(true); setMsg("");
    const { data, error } = await sb.rpc("viva_pt_checkin", { p_workout: w.id });
    setBusy(false);
    if (error) { console.error("VIVA pt checkin", error); setMsg("Não consegui registrar. Confira a conexão e tente de novo."); return; }
    const res = data as { already?: boolean; checkin_id?: string };
    if (!res?.already && res?.checkin_id) setCheckins(l => [{ id: res.checkin_id!, student_link_id: linkId, workout_id: w.id, workout_name: w.name, done_on: today, source: "aluno", feeling: null, pain: false, comment: null, feedback_at: null, reply: null, replied_at: null }, ...l]);
    setSession(null); setRest(null); setMsg("Treino concluído! Seu personal já vê na frequência. 💪");
    if (res?.checkin_id) setFeedbackFor(res.checkin_id);
  }

  return <>
    {nav}
    {!app && freq}
    {feedbackSheet}
    <section className="pp-card">
      {routines.length > 1 && <div className="pp-chips">{routines.map(r => <button type="button" key={r.id} className={r.id === routine.id ? "sel" : ""} onClick={() => { setRid(r.id); setWid(null); setSession(null); }}>{r.name}</button>)}</div>}
      <h2>{routine.name}</h2>
      {(routine.goal || routine.ends_on) && <p className="pp-muted">{[routine.goal, routine.ends_on && `válido até ${fmtDate(routine.ends_on)}`].filter(Boolean).join(" · ")}</p>}
      <div className="pp-tabs-scroll" role="tablist">{own.map(x => <button type="button" role="tab" key={x.id} aria-selected={x.id === w?.id} className={x.id === w?.id ? "sel" : ""} onClick={() => { setWid(x.id); setSession(null); }}>{x.name}{(x.weekdays ?? []).includes(todayDow) && <em className="pp-today">hoje</em>}{checkins.some(c => c.workout_id === x.id && c.done_on === today) && <Check size={14} aria-label="feito hoje" />}</button>)}</div>
    </section>
    {w?.weekdays?.length ? <p className="pp-days-info">{w.name}: {weekdaysLabel(w.weekdays)}</p> : null}
    {msg && <p className="pp-ok" role="status"><Trophy size={18} aria-hidden />{msg}</p>}
    {!w ? <p className="pp-muted">Este treino ainda não tem exercícios.</p> : <>
      {!session ? <button type="button" className="pp-btn big" onClick={() => { setSession(new Set()); setMsg(""); }} disabled={!wex.length}><Play size={20} />{doneToday ? "Fazer de novo" : "Iniciar treino"}</button>
        : <div className="pp-progress"><span>{session.size} de {wex.length} exercícios</span><i><em style={{ width: `${wex.length ? (session.size / wex.length) * 100 : 0}%` }} /></i><button type="button" className="pp-icon-btn" onClick={() => { setSession(null); setRest(null); }} aria-label="Sair do treino"><X size={18} /></button></div>}
      <ul className="pp-exercises">{wex.map((x, i) => { const done = session?.has(x.id); const timing = rest?.id === x.id; return <li key={x.id} className={"pp-ex view" + (done ? " done" : "")}>
        <div className="pp-ex-head">{session ? <button type="button" className={"pp-tick" + (done ? " on" : "")} aria-pressed={done} aria-label={done ? "Desmarcar" : "Marcar como feito"} onClick={() => setSession(s => { const n = new Set(s); if (n.has(x.id)) n.delete(x.id); else n.add(x.id); return n; })}>{done && <Check size={16} strokeWidth={3} />}</button> : <span className="pp-ex-n">{i + 1}</span>}
          <div><b>{x.name}</b>{x.muscle && <small>{x.muscle}</small>}</div></div>
        <dl className="pp-ex-info">{x.sets_reps && <div><dt>Séries</dt><dd>{x.sets_reps}</dd></div>}{x.load && <div><dt>Carga</dt><dd>{x.load}</dd></div>}{x.rest_seconds != null && x.rest_seconds > 0 && <div><dt>Intervalo</dt><dd>{restLabel(x.rest_seconds)}</dd></div>}</dl>
        {x.notes && <p className="pp-ex-obs">{x.notes}</p>}
        {videos.get(videoKey(x.name)) && <VideoToggle video={videos.get(videoKey(x.name))!} />}
        <ExerciseHowTo name={x.name} />
        {session && <ExerciseLoad exercise={x} logs={loads.filter(l => l.exercise_key === videoKey(x.name))} today={today} onSaved={l => setLoads(all => [...all.filter(y => !(y.exercise_key === l.exercise_key && y.done_on === l.done_on)), ...(l.load_kg >= 0 && !l.deleted ? [l] : [])])} />}
        {session && x.rest_seconds ? <button type="button" className={"pp-btn ghost sm" + (timing ? " timing" : "")} onClick={() => setRest(timing ? null : { id: x.id, ends: Date.now() + x.rest_seconds! * 1000 })}><Timer size={16} />{timing ? `Descanso: ${Math.max(0, Math.ceil((rest!.ends - now) / 1000))}s (parar)` : `Descansar ${restLabel(x.rest_seconds)}`}</button> : null}
      </li>; })}</ul>
      {session && <button type="button" className="pp-btn big" onClick={finish} disabled={busy}>{busy ? "Salvando…" : <><Check size={20} />Concluir treino</>}</button>}
    </>}
    {!app && <section className="pp-card"><h2>Seus treinos no mês</h2><MonthCalendar days={days} /></section>}
  </>;
}

/** Semanas seguidas (até esta) com pelo menos um treino. */
function streak(days: Set<string>, today: string) {
  const monday = (iso: string) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
  const weeks = new Set([...days].map(monday));
  let n = 0; let w = monday(today);
  if (!weeks.has(w)) w = addDays(w, -7); // semana atual ainda sem treino não quebra a sequência
  while (weeks.has(w)) { n++; w = addDays(w, -7); }
  return n;
}

/** Durante o treino: anotar a carga usada (e as repetições) no exercício. Mostra a da última vez. */
function ExerciseLoad({ exercise, logs, today, onSaved }: { exercise: PtExercise; logs: PtLoadLog[]; today: string; onSaved: (l: PtLoadLog & { deleted?: boolean }) => void }) {
  const todayLog = logs.find(l => l.done_on === today);
  const prev = [...logs].filter(l => l.done_on < today).sort((a, b) => b.done_on.localeCompare(a.done_on))[0];
  const [kg, setKg] = useState(todayLog ? String(todayLog.load_kg).replace(".", ",") : "");
  const [reps, setReps] = useState(todayLog?.reps ? String(todayLog.reps) : "");
  const [state, setState] = useState<"" | "saving" | "saved" | "error">("");
  async function save() {
    const raw = kg.trim().replace(",", ".");
    const val = raw === "" ? null : Number(raw);
    if (val != null && (!Number.isFinite(val) || val < 0 || val > 1000)) { setState("error"); return; }
    const r = reps.trim() ? Number(reps) : null;
    if (val == null && !todayLog) return;
    if (todayLog && val != null && Number(todayLog.load_kg) === val && (todayLog.reps ?? null) === r) return;
    setState("saving");
    const { error } = await createClient().rpc("viva_pt_log_load", { p_exercise: exercise.id, p_load: val, p_reps: r });
    if (error) { console.error("VIVA pt load", error); setState("error"); return; }
    setState("saved");
    const key = videoKey(exercise.name);
    onSaved({ id: todayLog?.id ?? crypto.randomUUID(), student_link_id: "", exercise_id: exercise.id, exercise_key: key, exercise_name: exercise.name, load_kg: val ?? 0, reps: r, done_on: today, source: "aluno", deleted: val == null });
  }
  return <div className="pp-stack sm">
    <div className="pp-ex-load">
      <label>Carga que usei (kg)<input inputMode="decimal" maxLength={6} value={kg} onChange={e => { setKg(e.target.value.replace(/[^\d.,]/g, "")); setState(""); }} onBlur={save} placeholder={prev ? num(Number(prev.load_kg)) : "Ex.: 20"} /></label>
      <label>Repetições (opcional)<input inputMode="numeric" maxLength={3} value={reps} onChange={e => { setReps(e.target.value.replace(/\D/g, "")); setState(""); }} onBlur={save} placeholder={prev?.reps ? String(prev.reps) : "Ex.: 10"} /></label>
    </div>
    <p className="pp-ex-last">{state === "saving" ? "Salvando…" : state === "saved" ? "Carga anotada ✓" : state === "error" ? "Confira o número e tente de novo." : prev ? <>Da última vez: <b>{num(Number(prev.load_kg))} kg</b>{prev.reps ? ` × ${prev.reps}` : ""} em {fmtDate(prev.done_on)}</> : "Anote para acompanhar sua evolução."}</p>
  </div>;
}
