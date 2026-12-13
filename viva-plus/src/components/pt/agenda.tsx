"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, Clock, MapPin, Repeat, Video, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addDays, fmtDate, todayISO, weekStart, type PtStudent } from "@/lib/personal-panel";
import { Sheet } from "@/components/pt/pt-ui";

// Etapa 8 — agenda de atendimentos (personal marca, aluno confirma ou cancela) e preferências de lembretes.

export type PtSession = {
  id: string; trainer_id?: string; student_link_id: string; starts_at: string; duration_min: number; kind: "presencial" | "online"; place: string | null; notes: string | null;
  status: "scheduled" | "done" | "missed" | "cancelled"; cancelled_by: "personal" | "aluno" | null; cancel_reason: string | null; student_confirmed_at: string | null; series_id: string | null;
};
const TZ = "America/Fortaleza";
const DOW = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const endOf = (s: PtSession) => new Date(Date.parse(s.starts_at) + s.duration_min * 60000).toISOString();
// Fortaleza não tem horário de verão: UTC-3 o ano todo.
const toUtc = (day: string, time: string) => new Date(`${day}T${time}:00-03:00`).toISOString();
const dowIdx = (iso: string) => (new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7;
const dayLabel = (iso: string) => `${DOW[dowIdx(iso)]} ${fmtDate(iso).slice(0, 5)}`;
const STATUS: Record<PtSession["status"], [string, string]> = { scheduled: ["Marcado", "none"], done: ["Realizado", "ok"], missed: ["Faltou", "warn"], cancelled: ["Cancelado", "bad"] };
const SESSION_COLS = "id,trainer_id,student_link_id,starts_at,duration_min,kind,place,notes,status,cancelled_by,cancel_reason,student_confirmed_at,series_id";

function statusBadge(s: PtSession, forStudent = false) {
  if (s.status === "scheduled" && s.student_confirmed_at) return <em className="pp-badge ok">{forStudent ? "presença confirmada" : "aluno confirmou"}</em>;
  if (s.status === "cancelled") return <em className="pp-badge bad">{s.cancelled_by === "aluno" ? (forStudent ? "você cancelou" : "aluno cancelou") : "cancelado"}</em>;
  const [l, t] = STATUS[s.status]; return s.status === "scheduled" ? null : <em className={"pp-badge " + t}>{l}</em>;
}

// ------------------------------------------------------------------ Personal: agenda da semana
export function TrainerAgenda({ initialStudent }: { initialStudent?: string }) {
  const sb = useMemo(() => createClient(), []);
  const today = todayISO();
  const [week, setWeek] = useState(weekStart(today));
  const [day, setDay] = useState(today);
  const [list, setList] = useState<PtSession[] | null>(null);
  const [students, setStudents] = useState<Pick<PtStudent, "id" | "name" | "status" | "student_id">[]>([]);
  const [form, setForm] = useState<{ edit?: PtSession; student?: string } | null>(initialStudent ? { student: initialStudent } : null);
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    sb.from("viva_pt_sessions").select(SESSION_COLS).gte("starts_at", toUtc(week, "00:00")).lt("starts_at", toUtc(addDays(week, 7), "00:00")).order("starts_at")
      .then(({ data, error }) => { if (error) { console.error("VIVA pt agenda", error); setErr("Não consegui carregar a agenda."); } setList((data ?? []) as PtSession[]); });
  }, [sb, week]);
  useEffect(load, [load]);
  useEffect(() => { sb.from("viva_pt_students").select("id,name,status,student_id").eq("status", "active").order("name").then(({ data }) => setStudents((data ?? []) as typeof students)); }, [sb]);

  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const name = (id: string) => students.find(s => s.id === id)?.name ?? "Aluno";
  const ofDay = (list ?? []).filter(s => dayOf(s.starts_at) === day);
  const active = (d: string) => (list ?? []).filter(s => dayOf(s.starts_at) === d && s.status !== "cancelled").length;

  async function setStatus(s: PtSession, status: PtSession["status"], cancel_reason?: string | null) {
    const { error } = await sb.from("viva_pt_sessions").update({ status, ...(cancel_reason !== undefined ? { cancel_reason } : {}) }).eq("id", s.id);
    if (error) { alert(error.code === "23P01" ? "Já existe outro horário marcado nesse período." : "Não consegui salvar. Tente de novo."); return; }
    load();
  }
  async function cancel(s: PtSession) {
    const reason = prompt(`Cancelar o horário de ${name(s.student_link_id).split(" ")[0]} (${dayLabel(dayOf(s.starts_at))} às ${hhmm(s.starts_at)})?\nMotivo (opcional, o aluno recebe aviso):`);
    if (reason === null) return;
    await setStatus(s, "cancelled", reason.trim().slice(0, 200) || null);
  }
  async function remove(s: PtSession) {
    const others = s.series_id ? (list ?? []).filter(x => x.series_id === s.series_id && x.id !== s.id && Date.parse(x.starts_at) > Date.parse(s.starts_at)).length : 0;
    if (!confirm(others ? "Excluir este horário? (Os próximos da mesma série continuam; cancele um por um se precisar.)" : "Excluir este horário da agenda?")) return;
    const { error } = await sb.from("viva_pt_sessions").delete().eq("id", s.id);
    if (error) { alert("Não consegui excluir."); return; }
    load();
  }

  return <div className="pp-stack">
    <div className="pp-page-head"><h1>Agenda</h1><button type="button" className="pp-btn sm" onClick={() => setForm({})}><CalendarPlus size={17} aria-hidden />Novo horário</button></div>
    <section className="pp-card pp-agenda-week">
      <div className="pp-agenda-nav">
        <button type="button" className="pp-icon-btn" onClick={() => { const w = addDays(week, -7); setWeek(w); setDay(w); }} aria-label="Semana anterior"><ChevronLeft size={18} /></button>
        <b>{fmtDate(week).slice(0, 5)} a {fmtDate(addDays(week, 6)).slice(0, 5)}</b>
        <button type="button" className="pp-icon-btn" onClick={() => { const w = addDays(week, 7); setWeek(w); setDay(w); }} aria-label="Próxima semana"><ChevronRight size={18} /></button>
      </div>
      <div className="pp-agenda-days" role="tablist" aria-label="Dia da semana">
        {days.map(d => <button key={d} type="button" role="tab" aria-selected={d === day} className={(d === day ? "sel " : "") + (d === today ? "today" : "")} onClick={() => setDay(d)}>
          <small>{DOW[dowIdx(d)]}</small><b>{d.slice(8)}</b>{active(d) > 0 ? <i aria-label={`${active(d)} horários`}>{active(d)}</i> : <i aria-hidden className="none" />}
        </button>)}
      </div>
      {week !== weekStart(today) && <button type="button" className="pp-link" onClick={() => { setWeek(weekStart(today)); setDay(today); }}>Voltar para hoje</button>}
    </section>

    <section className="pp-card">
      <div className="pp-card-head"><h2><CalendarDays size={18} aria-hidden /> {day === today ? "Hoje" : dayLabel(day)}</h2><span className="pp-muted">{ofDay.filter(s => s.status !== "cancelled").length || "nenhum"} {ofDay.filter(s => s.status !== "cancelled").length === 1 ? "horário" : "horários"}</span></div>
      {err && <p className="pp-error">{err}</p>}
      {!list ? <p className="pp-muted">Carregando…</p> : ofDay.length === 0 ? <div className="pp-agenda-empty"><p className="pp-muted">Nada marcado para este dia.</p><button type="button" className="pp-btn ghost sm" onClick={() => setForm({})}><CalendarPlus size={16} aria-hidden />Marcar horário</button></div> :
        <ul className="pp-sessions">{ofDay.map(s => { const past = Date.parse(endOf(s)) < Date.now();
          return <li key={s.id} className={"pp-session " + s.status}>
            <div className="pp-session-time"><b>{hhmm(s.starts_at)}</b><small>{hhmm(endOf(s))}</small></div>
            <div className="pp-session-main">
              <Link href={`/personal/aluno/${s.student_link_id}`}><b>{name(s.student_link_id)}</b></Link>
              <small>{s.kind === "online" ? <><Video size={13} aria-hidden /> Online</> : <><MapPin size={13} aria-hidden /> {s.place || "Presencial"}</>}{s.series_id ? <> · <Repeat size={12} aria-label="toda semana" /> semanal</> : null}</small>
              {statusBadge(s)}
              {s.status === "cancelled" && s.cancel_reason && <small className="pp-session-reason">“{s.cancel_reason}”</small>}
              {s.notes && <small className="pp-session-reason">{s.notes}</small>}
              {s.status === "scheduled" && <div className="pp-session-actions">
                {past ? <><button type="button" className="pp-btn sm" onClick={() => setStatus(s, "done")}><Check size={15} aria-hidden />Realizado</button><button type="button" className="pp-btn ghost sm" onClick={() => setStatus(s, "missed")}>Faltou</button></>
                  : <><button type="button" className="pp-btn ghost sm" onClick={() => setForm({ edit: s })}>Remarcar</button><button type="button" className="pp-btn ghost sm" onClick={() => cancel(s)}>Cancelar</button></>}
              </div>}
              {s.status !== "scheduled" && <div className="pp-session-actions">{s.status !== "cancelled" && <button type="button" className="pp-link" onClick={() => setStatus(s, "scheduled")}>Desfazer</button>}<button type="button" className="pp-link danger" onClick={() => remove(s)}>Excluir</button></div>}
            </div>
          </li>; })}</ul>}
    </section>
    <ReminderPrefs who="trainer" />
    {form && <Sheet title={form.edit ? "Remarcar horário" : "Novo horário"} onClose={() => setForm(null)}>
      <SessionForm students={students} edit={form.edit} initialStudent={form.student} defaultDay={day < today ? today : day}
        onSaved={first => { setForm(null); if (first) { const d = dayOf(first); setWeek(weekStart(d)); setDay(d); } load(); }} />
    </Sheet>}
  </div>;
}

function SessionForm({ students, edit, initialStudent, defaultDay, onSaved }: { students: Pick<PtStudent, "id" | "name">[]; edit?: PtSession; initialStudent?: string; defaultDay: string; onSaved: (firstStartsAt?: string) => void }) {
  const sb = useMemo(() => createClient(), []);
  const [student, setStudent] = useState(edit?.student_link_id ?? initialStudent ?? "");
  const [day, setDay] = useState(edit ? dayOf(edit.starts_at) : defaultDay);
  const [time, setTime] = useState(edit ? hhmm(edit.starts_at) : "07:00");
  const [duration, setDuration] = useState(edit?.duration_min ?? 60);
  const [kind, setKind] = useState<PtSession["kind"]>(edit?.kind ?? "presencial");
  const [place, setPlace] = useState(edit?.place ?? "");
  const [notes, setNotes] = useState(edit?.notes ?? "");
  const [repeat, setRepeat] = useState(false); const [weeks, setWeeks] = useState(4);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (!student) { setErr("Escolha o aluno."); return; }
    if (!day || !/^\d{2}:\d{2}$/.test(time)) { setErr("Informe data e horário."); return; }
    const starts = toUtc(day, time);
    if (Date.parse(starts) < Date.now() - 5 * 60000) { setErr("Escolha um horário que ainda não passou."); return; }
    const base = { duration_min: duration, kind, place: place.trim().slice(0, 120) || null, notes: notes.trim().slice(0, 300) || null };
    setBusy(true);
    let error;
    if (edit) ({ error } = await sb.from("viva_pt_sessions").update({ ...base, starts_at: starts }).eq("id", edit.id));
    else {
      const series = repeat ? crypto.randomUUID() : null;
      const rows = Array.from({ length: repeat ? weeks : 1 }, (_, i) => ({ ...base, student_link_id: student, starts_at: toUtc(addDays(day, i * 7), time), series_id: series }));
      ({ error } = await sb.from("viva_pt_sessions").insert(rows));
    }
    setBusy(false);
    if (error) { console.error("VIVA pt session save", error); setErr(error.code === "23P01" ? (repeat ? "Um dos horários da série bate com outro já marcado. Mude o horário ou o número de semanas." : "Já existe um horário marcado nesse período.") : "Não consegui salvar. Tente de novo."); return; }
    onSaved(starts);
  }
  return <form className="pp-form" onSubmit={save}>
    <label>Aluno<select value={student} onChange={e => setStudent(e.target.value)} disabled={!!edit} required>
      <option value="">Escolha…</option>{students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    <div className="pp-row2">
      <label>Data<input type="date" value={day} min={todayISO()} onChange={e => setDay(e.target.value)} required /></label>
      <label>Horário<input type="time" value={time} step={300} onChange={e => setTime(e.target.value)} required /></label>
    </div>
    <label>Duração<select value={duration} onChange={e => setDuration(Number(e.target.value))}>{[30, 45, 60, 75, 90, 120].map(m => <option key={m} value={m}>{m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`}</option>)}</select></label>
    <div className="pp-chips" role="radiogroup" aria-label="Tipo de atendimento">{(["presencial", "online"] as const).map(k => <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? "sel" : ""} onClick={() => setKind(k)}>{k === "presencial" ? "Presencial" : "Online"}</button>)}</div>
    <label>{kind === "presencial" ? "Local" : "Link ou observação da chamada"}<input value={place} maxLength={120} onChange={e => setPlace(e.target.value)} placeholder={kind === "presencial" ? "Ex.: Academia Centro, Parque do Cocó" : "Ex.: chamada de vídeo no WhatsApp"} /></label>
    <label>Observações (opcional)<textarea className="pp-notes sm" value={notes} maxLength={300} onChange={e => setNotes(e.target.value)} placeholder="Ex.: levar elástico, treino de pernas" /></label>
    {!edit && <div className="pp-repeat">
      <label className="pp-check"><input type="checkbox" checked={repeat} onChange={e => setRepeat(e.target.checked)} /> Repetir toda semana</label>
      {repeat && <label className="pp-inline">por<select value={weeks} onChange={e => setWeeks(Number(e.target.value))}>{[2, 4, 6, 8, 12].map(n => <option key={n} value={n}>{n} semanas</option>)}</select></label>}
    </div>}
    <p className="pp-muted pp-form-note"><Bell size={14} aria-hidden /> O aluno recebe aviso no celular agora e 2 horas antes do horário.</p>
    {err && <p className="pp-error" role="alert">{err}</p>}
    <button type="submit" className="pp-btn" disabled={busy}>{busy ? "Salvando…" : edit ? "Salvar novo horário" : "Marcar horário"}</button>
  </form>;
}

// ------------------------------------------------------------------ Personal: horários de hoje (Início) e do aluno
export function TodayAgenda() {
  const sb = useMemo(() => createClient(), []);
  const today = todayISO();
  const [list, setList] = useState<(PtSession & { name?: string })[] | null>(null);
  useEffect(() => {
    Promise.all([
      sb.from("viva_pt_sessions").select(SESSION_COLS).gte("starts_at", toUtc(today, "00:00")).lt("starts_at", toUtc(addDays(today, 1), "00:00")).neq("status", "cancelled").order("starts_at"),
      sb.from("viva_pt_students").select("id,name"),
    ]).then(([s, st]) => { const names = new Map((st.data ?? []).map(x => [x.id as string, x.name as string])); setList(((s.data ?? []) as PtSession[]).map(x => ({ ...x, name: names.get(x.student_link_id) }))); });
  }, [sb, today]);
  if (!list) return null;
  return <section className="pp-card">
    <div className="pp-card-head"><h2><CalendarDays size={18} aria-hidden /> Agenda de hoje</h2><Link className="pp-link" href="/personal/agenda">Abrir agenda</Link></div>
    {list.length ? <ul className="pp-today">{list.map(s => <li key={s.id}><b>{hhmm(s.starts_at)}</b><span>{s.name ?? "Aluno"}<small>{s.kind === "online" ? "Online" : s.place || "Presencial"}</small></span>{statusBadge(s)}</li>)}</ul>
      : <p className="pp-muted">Nenhum horário marcado hoje. <Link className="pp-link" href="/personal/agenda">Marcar horário</Link></p>}
  </section>;
}

export function StudentNextSessions({ linkId }: { linkId: string }) {
  const sb = useMemo(() => createClient(), []);
  const [list, setList] = useState<PtSession[] | null>(null);
  useEffect(() => {
    sb.from("viva_pt_sessions").select(SESSION_COLS).eq("student_link_id", linkId).gte("starts_at", new Date(Date.now() - 3600e3).toISOString()).eq("status", "scheduled").order("starts_at").limit(3)
      .then(({ data }) => setList((data ?? []) as PtSession[]));
  }, [sb, linkId]);
  if (!list) return null;
  return <section className="pp-card">
    <div className="pp-card-head"><h2><CalendarDays size={18} aria-hidden /> Próximos horários</h2><Link className="pp-link" href={`/personal/agenda?aluno=${linkId}`}>Marcar</Link></div>
    {list.length ? <ul className="pp-today">{list.map(s => <li key={s.id}><b>{hhmm(s.starts_at)}</b><span>{dayLabel(dayOf(s.starts_at))}<small>{s.kind === "online" ? "Online" : s.place || "Presencial"}</small></span>{statusBadge(s)}</li>)}</ul>
      : <p className="pp-muted">Nenhum horário marcado com este aluno.</p>}
  </section>;
}

// ------------------------------------------------------------------ Aluno: seus horários
export function StudentSessions({ linkId, trainerName }: { linkId: string; trainerName: string }) {
  const sb = useMemo(() => createClient(), []);
  const [list, setList] = useState<PtSession[] | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(() => {
    sb.from("viva_pt_sessions").select(SESSION_COLS).eq("student_link_id", linkId).gte("starts_at", new Date(Date.now() - 14 * 864e5).toISOString()).order("starts_at").limit(40)
      .then(({ data }) => setList((data ?? []) as PtSession[]));
  }, [sb, linkId]);
  useEffect(load, [load]);
  if (!list || list.length === 0) return null;
  const now = Date.now();
  const next = list.filter(s => Date.parse(endOf(s)) >= now && s.status !== "cancelled");
  const recent = list.filter(s => !next.includes(s)).slice(-4).reverse();
  const first = trainerName.split(" ")[0];
  async function respond(s: PtSession, action: "confirm" | "cancel") {
    let reason: string | null = null;
    if (action === "cancel") { reason = prompt(`Avisar ${first} que você não vai poder ir (${dayLabel(dayOf(s.starts_at))} às ${hhmm(s.starts_at)})?\nMotivo (opcional):`); if (reason === null) return; }
    setBusy(s.id);
    const { error } = await sb.rpc("viva_pt_session_respond", { p_id: s.id, p_action: action, p_reason: reason });
    setBusy("");
    if (error) { alert("Não consegui enviar. Tente de novo."); return; }
    load();
  }
  return <section className="pp-card">
    <h2><CalendarDays size={18} aria-hidden /> Seus horários com {first}</h2>
    {next.length ? <ul className="pp-sessions">{next.map(s => <li key={s.id} className={"pp-session " + s.status}>
      <div className="pp-session-time"><b>{hhmm(s.starts_at)}</b><small>{DOW[dowIdx(dayOf(s.starts_at))]} {fmtDate(dayOf(s.starts_at)).slice(0, 5)}</small></div>
      <div className="pp-session-main">
        <b>{s.kind === "online" ? "Atendimento online" : "Treino presencial"}</b>
        <small>{s.kind === "online" ? <><Video size={13} aria-hidden /> {s.place || "Online"}</> : <><MapPin size={13} aria-hidden /> {s.place || "Local a combinar"}</>} · <Clock size={12} aria-hidden /> {s.duration_min} min</small>
        {s.notes && <small className="pp-session-reason">{s.notes}</small>}
        {statusBadge(s, true)}
        {s.status === "scheduled" && Date.parse(s.starts_at) > now && <div className="pp-session-actions">
          {!s.student_confirmed_at && <button type="button" className="pp-btn sm" disabled={busy === s.id} onClick={() => respond(s, "confirm")}><Check size={15} aria-hidden />Vou</button>}
          <button type="button" className="pp-btn ghost sm" disabled={busy === s.id} onClick={() => respond(s, "cancel")}><X size={15} aria-hidden />Não vou poder</button>
        </div>}
      </div></li>)}</ul> : <p className="pp-muted">Nenhum horário marcado. Quando {first} marcar, aparece aqui e você recebe aviso.</p>}
    {recent.length > 0 && <details className="pp-chart-table"><summary>Horários anteriores</summary><ul className="pp-today">{recent.map(s => <li key={s.id}><b>{hhmm(s.starts_at)}</b><span>{dayLabel(dayOf(s.starts_at))}<small>{s.place || (s.kind === "online" ? "Online" : "Presencial")}</small></span>{statusBadge(s, true) ?? <em className="pp-badge none">marcado</em>}</li>)}</ul></details>}
  </section>;
}

// ------------------------------------------------------------------ Preferências de lembretes
type Prefs = { workout_reminder: boolean; workout_time: string; payment_reminder: boolean; session_reminder: boolean; weekly_checkin: boolean; inactivity_alert: boolean };
const DEFAULT_PREFS: Prefs = { workout_reminder: true, workout_time: "07:00", payment_reminder: true, session_reminder: true, weekly_checkin: true, inactivity_alert: true };

export function ReminderPrefs({ who }: { who: "trainer" | "student" }) {
  const sb = useMemo(() => createClient(), []);
  const [p, setP] = useState<Prefs | null>(null); const [uid, setUid] = useState<string | null>(null); const [saved, setSaved] = useState(false);
  useEffect(() => {
    sb.auth.getUser().then(({ data: { user } }) => {
      if (!user) return; setUid(user.id);
      sb.from("viva_pt_notify_prefs").select("workout_reminder,workout_time,payment_reminder,session_reminder,weekly_checkin,inactivity_alert").eq("user_id", user.id).maybeSingle()
        .then(({ data }) => setP(data ? { ...(data as Prefs), workout_time: String(data.workout_time).slice(0, 5) } : DEFAULT_PREFS));
    });
  }, [sb]);
  async function set(patch: Partial<Prefs>) {
    if (!p || !uid) return;
    const next = { ...p, ...patch }; setP(next); setSaved(false);
    const { error } = await sb.from("viva_pt_notify_prefs").upsert({ user_id: uid, ...next, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) { console.error("VIVA pt prefs", error); setP(p); alert("Não consegui salvar. Tente de novo."); return; }
    setSaved(true); setTimeout(() => setSaved(false), 1800);
  }
  if (!p) return null;
  const row = (k: keyof Prefs, label: string, hint: string) => <label className="pp-switch-row"><span><b>{label}</b><small>{hint}</small></span>
    <input type="checkbox" role="switch" checked={Boolean(p[k])} onChange={e => set({ [k]: e.target.checked } as Partial<Prefs>)} /></label>;
  return <section className="pp-card pp-prefs">
    <div className="pp-card-head"><h2><Bell size={18} aria-hidden /> Lembretes no celular</h2>{saved && <span className="pp-muted" role="status">Salvo</span>}</div>
    {who === "student" ? <>
      {row("workout_reminder", "Dia de treino", "Aviso nos dias do seu treino, se ainda não treinou")}
      {p.workout_reminder && <label className="pp-inline pp-pref-time">Horário do aviso<select value={p.workout_time} onChange={e => set({ workout_time: e.target.value })}>
        {Array.from({ length: 17 }, (_, i) => `${String(i + 5).padStart(2, "0")}:00`).map(t => <option key={t} value={t}>{t}</option>)}</select></label>}
      {row("session_reminder", "Horário marcado", "2 horas antes do horário com seu personal")}
      {row("payment_reminder", "Mensalidade", "2 dias antes e no dia do vencimento")}
      {row("weekly_checkin", "Check-in semanal", "Sexta à noite, para contar como foi a semana")}
    </> : <>
      {row("session_reminder", "Horários da agenda", "2 horas antes de cada atendimento")}
      {row("inactivity_alert", "Alunos sem treinar", "Resumo toda segunda com quem está há 7 dias parado")}
    </>}
    <small className="pp-muted">Os avisos chegam se as notificações da VIVA+ estiverem ativadas neste celular.</small>
  </section>;
}
