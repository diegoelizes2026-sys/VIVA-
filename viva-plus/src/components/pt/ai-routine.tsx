"use client";
import { useEffect, useMemo, useState } from "react";
import { History, ShieldCheck, Sparkles, Wand2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { LEVELS, fmtDate, type Level, type PtExercise, type PtRoutine, type PtStudent, type PtWorkout } from "@/lib/personal-panel";
import { AI_EQUIPMENT, equipmentFor, restrictionsFromAnamnese, type AiEquipment } from "@/lib/pt-ai";
import type { Answers } from "@/lib/anamnese";
import { Sheet } from "@/components/pt/pt-ui";

// Etapa 9 — VIVA+ IA. A IA só faz RASCUNHOS: a ficha é salva como rascunho e o aluno só vê quando o personal libera.

export type AiDraft = { name: string; split?: string; notes: string; workouts: { name: string; exercises: { name: string; muscle: string; sets_reps: string; rest_seconds: number; notes: string }[] }[] };
type Mode = "new" | "version" | "adjust" | "evolve";
type Version = { id: string | null; draft: AiDraft; kind: Mode; at: string };
type Loc = "academia" | "casa" | "ar_livre";
export type AiBase = { routine: PtRoutine; workouts: PtWorkout[]; exercises: PtExercise[] };

const LOCS: { id: Loc; label: string }[] = [{ id: "academia", label: "Academia" }, { id: "casa", label: "Em casa" }, { id: "ar_livre", label: "Ao ar livre" }];
const KIND: Record<Mode, string> = { new: "Nova", version: "Outra versão", adjust: "Ajustada", evolve: "Próxima fase" };
const TEMPO: Record<string, number> = { "30 min": 30, "45 min": 45, "1 hora": 60, "Mais de 1 hora": 75 };

function baseToDraft(b: AiBase): AiDraft {
  return { name: b.routine.name, split: "", notes: "", workouts: [...b.workouts].sort((x, y) => x.position - y.position).map(w => ({ name: w.name,
    exercises: b.exercises.filter(e => e.workout_id === w.id).sort((x, y) => x.position - y.position).slice(0, 14)
      .map(e => ({ name: e.name.slice(0, 80), muscle: e.muscle ?? "", sets_reps: (e.sets_reps ?? "").slice(0, 30), rest_seconds: e.rest_seconds ?? 0, notes: "" })) })).filter(w => w.exercises.length).slice(0, 7) };
}

export default function AiRoutine({ student, base, onClose, onSaved }: { student: PtStudent; base?: AiBase | null; onClose: () => void; onSaved: (r: PtRoutine) => void }) {
  const sb = useMemo(() => createClient(), []);
  const [f, setF] = useState({ goal: base?.routine.goal || student.goal || "", level: (base?.routine.level || student.level || "iniciante") as Level,
    days: Math.min(6, Math.max(2, base?.workouts.length || student.weekly_days || 3)), minutes: 60, location: "academia" as Loc, focus: "", limitations: "" });
  const [equip, setEquip] = useState<AiEquipment[]>(equipmentFor("academia"));
  const [equipTouched, setEquipTouched] = useState(false);
  const [source, setSource] = useState<{ items: string[]; date: string | null; notes: boolean } | null>(null);
  const [saved, setSaved] = useState<{ id: string; kind: Mode; draft: AiDraft; created_at: string; routine_id: string | null }[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [cur, setCur] = useState(0);
  const [step, setStep] = useState<"form" | "draft">("form");
  const [adjust, setAdjust] = useState("");
  const [busy, setBusy] = useState<"" | Mode | "save">(""); const [err, setErr] = useState(""); const [credits, setCredits] = useState<number | null>(null);

  // Anamnese respondida (o aluno consentiu ao responder) e observações de saúde (só com consentimento registrado).
  useEffect(() => {
    let off = false;
    (async () => {
      const [{ data: an }, { data: past }] = await Promise.all([
        sb.from("viva_partner_anamneses").select("answers,answered_at").eq("student_link_id", student.id).eq("status", "answered").order("answered_at", { ascending: false }).limit(1).maybeSingle(),
        sb.from("viva_pt_ai_drafts").select("id,kind,draft,created_at,routine_id").eq("student_link_id", student.id).order("created_at", { ascending: false }).limit(8),
      ]);
      if (off) return;
      setSaved((past ?? []) as typeof saved);
      const answers = (an?.answers ?? null) as Answers | null;
      const items = restrictionsFromAnamnese(answers);
      const notes = Boolean(student.health_consent_at && student.health_notes?.trim());
      if (notes) items.push(`Observações de saúde: ${student.health_notes!.trim().slice(0, 200)}`);
      setSource({ items, date: an?.answered_at ?? null, notes });
      setF(p => {
        const n = { ...p };
        if (!n.limitations && items.length) n.limitations = items.join(". ").slice(0, 600);
        if (answers && !base) {
          const d = Number(answers.dias); if (!student.weekly_days && d >= 2 && d <= 6) n.days = d;
          if (typeof answers.tempo === "string" && TEMPO[answers.tempo]) n.minutes = TEMPO[answers.tempo];
          const loc = Array.isArray(answers.local) ? answers.local : [];
          if (!loc.includes("Academia")) { if (loc.includes("Em casa") || loc.includes("Condomínio")) n.location = "casa"; else if (loc.includes("Ao ar livre")) n.location = "ar_livre"; }
        }
        return n;
      });
    })();
    return () => { off = true; };
  }, [sb, student, base]);
  useEffect(() => { if (!equipTouched) setEquip(equipmentFor(f.location)); }, [f.location, equipTouched]);

  const v = versions[cur];

  async function generate(mode: Mode) {
    if (f.goal.trim().length < 2) { setErr("Escreva o objetivo do aluno."); return; }
    if (mode === "adjust" && adjust.trim().length < 3) { setErr("Escreva o que a IA deve ajustar."); return; }
    const previous = mode === "evolve" ? (base ? baseToDraft(base) : undefined) : mode === "new" ? undefined : v?.draft;
    if (mode === "evolve" && !previous?.workouts.length) { setErr("Esta ficha ainda não tem exercícios para evoluir."); return; }
    setBusy(mode); setErr("");
    try {
      const r = await fetch("/api/personal/ai-routine", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, equipment: equip, studentId: student.id, mode, previous, adjust: mode === "adjust" || mode === "evolve" ? adjust.trim() : "", requestId: crypto.randomUUID() }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.draft) { setErr(j.error || "A IA não conseguiu montar agora. Tente de novo."); return; }
      const nv: Version = { id: j.draftId ?? null, draft: j.draft as AiDraft, kind: mode, at: new Date().toISOString() };
      setVersions(l => { const next = [...l, nv].slice(-6); setCur(next.length - 1); return next; });
      setCredits(c => (typeof j.credits === "number" ? (c ?? 0) + j.credits : c)); setStep("draft"); setAdjust("");
    } catch { setErr("Sem conexão. Tente de novo."); } finally { setBusy(""); }
  }

  function openSaved(s: (typeof saved)[number]) {
    setVersions(l => { const next = [...l, { id: s.id, draft: s.draft, kind: s.kind, at: s.created_at }].slice(-6); setCur(next.length - 1); return next; });
    setStep("draft"); setErr("");
  }
  // Ajuste manual antes de salvar: tirar um exercício.
  function dropExercise(wi: number, ei: number) {
    setVersions(l => l.map((x, i) => i !== cur ? x : { ...x, draft: { ...x.draft, workouts: x.draft.workouts.map((w, j) => j !== wi ? w : { ...w, exercises: w.exercises.filter((_, k) => k !== ei) }).filter(w => w.exercises.length) } }));
  }

  async function save() {
    if (!v) return;
    setBusy("save"); setErr("");
    const { data: { user } } = await sb.auth.getUser();
    const { data: routine, error } = await sb.from("viva_pt_routines").insert({ trainer_id: user?.id, student_link_id: student.id, name: v.draft.name.slice(0, 80), goal: f.goal.trim().slice(0, 80) || null, level: f.level, draft: true, position: -Date.now() % 100000 }).select("*").single();
    if (error || !routine) { setBusy(""); setErr("Não consegui salvar. Tente de novo."); return; }
    for (const [i, w] of v.draft.workouts.entries()) {
      const { data: wk } = await sb.from("viva_pt_workouts").insert({ trainer_id: user?.id, routine_id: routine.id, name: w.name.slice(0, 60), position: i }).select("id").single();
      if (wk) await sb.from("viva_pt_exercises").insert(w.exercises.map((e, k) => ({ trainer_id: user?.id, workout_id: wk.id, name: e.name, muscle: e.muscle || null, sets_reps: e.sets_reps || null, rest_seconds: e.rest_seconds || null, notes: e.notes || null, position: k })));
    }
    if (v.id) await sb.rpc("viva_pt_ai_draft_used", { p_draft: v.id, p_routine: routine.id });
    setBusy(""); onSaved(routine as PtRoutine);
  }

  const first = student.name.split(" ")[0];
  return <Sheet title={base ? "Próxima fase com IA" : "Montar rotina com IA"} onClose={onClose}>
    {step === "form" || !v ? <div className="pp-form">
      <p className="pp-muted">{base ? <>A IA parte da ficha <b>{base.routine.name}</b> e monta a próxima fase (novo estímulo e progressão).</> : "A IA monta um rascunho com a divisão, os treinos e os exercícios."} Você revisa, ajusta e só depois libera para {first}. Cada geração usa créditos de IA do seu plano.</p>
      <div className="pp-row">
        <label>Objetivo<input maxLength={80} value={f.goal} onChange={e => setF({ ...f, goal: e.target.value })} placeholder="Ex.: Hipertrofia" /></label>
        <label>Nível<select value={f.level} onChange={e => setF({ ...f, level: e.target.value as Level })}>{LEVELS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
      </div>
      <label>Treinos por semana<div className="pp-chips">{[2, 3, 4, 5, 6].map(n => <button type="button" key={n} className={f.days === n ? "sel" : ""} onClick={() => setF({ ...f, days: n })}>{n}x</button>)}</div></label>
      <label>Tempo por treino<div className="pp-chips">{[30, 45, 60, 75, 90].map(n => <button type="button" key={n} className={f.minutes === n ? "sel" : ""} onClick={() => setF({ ...f, minutes: n })}>{n} min</button>)}</div></label>
      <label>Onde treina<div className="pp-chips">{LOCS.map(l => <button type="button" key={l.id} className={f.location === l.id ? "sel" : ""} onClick={() => setF({ ...f, location: l.id })}>{l.label}</button>)}</div></label>
      <fieldset className="pp-fieldset"><legend>Equipamentos disponíveis</legend>
        <div className="pp-chips wrap">{AI_EQUIPMENT.map(e => { const on = equip.includes(e); return <button type="button" key={e} className={on ? "sel" : ""} aria-pressed={on}
          onClick={() => { setEquipTouched(true); setEquip(l => (on ? l.filter(x => x !== e) : [...l, e])); }}>{e}</button>; })}</div>
        <small className="pp-muted">A IA só usa exercícios possíveis com o que estiver marcado.</small></fieldset>
      <label>{base ? "O que mudar na próxima fase (opcional)" : "Pedido para a IA (opcional)"}
        {base ? <input maxLength={300} value={adjust} onChange={e => setAdjust(e.target.value)} placeholder="Ex.: mais volume de glúteos, trocar o supino reto" />
          : <input maxLength={300} value={f.focus} onChange={e => setF({ ...f, focus: e.target.value })} placeholder="Ex.: ênfase em glúteos, incluir 20 min de esteira" />}</label>
      <label>Restrições do aluno<textarea rows={3} maxLength={600} value={f.limitations} onChange={e => setF({ ...f, limitations: e.target.value })} placeholder="Ex.: dor no joelho esquerdo, hérnia lombar" /></label>
      {source && (source.items.length ? <p className="pp-ai-src"><ShieldCheck size={15} aria-hidden /><span>Preenchido com {source.date ? `a anamnese de ${fmtDate(source.date.slice(0, 10))}` : "os dados de saúde"}{source.notes && source.date ? " e as observações de saúde" : ""}. Revise antes de gerar: só este texto vai para a IA, sem o nome ou o contato de {first}.</span></p>
        : <p className="pp-ai-src"><ShieldCheck size={15} aria-hidden /><span>Sem anamnese respondida. Escreva as restrições que você conhece; o nome e o contato de {first} não vão para a IA.</span></p>)}
      {err && <p className="pp-error" role="alert">{err}</p>}
      <button type="button" className="pp-btn ai" onClick={() => generate(base ? "evolve" : "new")} disabled={busy !== ""}><Sparkles size={18} />{busy ? "Montando o rascunho…" : base ? "Gerar próxima fase" : "Gerar rascunho"}</button>
      {versions.length > 0 && <button type="button" className="pp-link" onClick={() => setStep("draft")}>Voltar para as versões geradas</button>}
      {saved.length > 0 && <details className="pp-ai-saved"><summary><History size={15} aria-hidden />Versões anteriores de {first} ({saved.length})</summary>
        <ul>{saved.map(s => <li key={s.id}><button type="button" onClick={() => openSaved(s)}><b>{s.draft.name}</b><small>{KIND[s.kind]} · {fmtDate(s.created_at.slice(0, 10))}{s.routine_id ? " · virou ficha" : ""}</small></button></li>)}</ul>
        <small className="pp-muted">Abrir uma versão anterior não usa créditos.</small></details>}
    </div> : <div className="pp-stack sm">
      {versions.length > 1 && <div className="pp-chips" role="tablist" aria-label="Versões">{versions.map((x, i) => <button type="button" role="tab" key={i} aria-selected={i === cur} className={i === cur ? "sel" : ""} onClick={() => setCur(i)}>Versão {i + 1}</button>)}</div>}
      <div className="pp-ai-head"><b>{v.draft.name}</b><small>{KIND[v.kind]}{credits != null ? ` · ${credits} créditos usados` : ""}</small></div>
      {v.draft.split && <p className="pp-ai-split"><b>Divisão sugerida</b>{v.draft.split}</p>}
      {v.draft.notes && <p className="pp-note">{v.draft.notes}</p>}
      <div className="pp-ai-list">{v.draft.workouts.map((w, wi) => <section key={wi}><h4>{w.name}</h4><ol>{w.exercises.map((e, i) => <li key={i}>
        <b>{e.name}</b><span>{[e.sets_reps, e.rest_seconds ? `${e.rest_seconds}s de descanso` : "", e.muscle].filter(Boolean).join(" · ")}</span>{e.notes && <small>{e.notes}</small>}
        <button type="button" className="pp-ai-drop" onClick={() => dropExercise(wi, i)} aria-label={`Tirar ${e.name}`} title="Tirar do rascunho"><X size={14} /></button></li>)}</ol></section>)}</div>
      <div className="pp-ai-adjust">
        <input maxLength={300} value={adjust} onChange={e => setAdjust(e.target.value)} placeholder="Pedir ajuste. Ex.: trocar agachamento por leg press" aria-label="Pedir ajuste à IA" />
        <button type="button" className="pp-btn sm ghost" onClick={() => generate("adjust")} disabled={busy !== "" || adjust.trim().length < 3}><Wand2 size={16} />{busy === "adjust" ? "Ajustando…" : "Ajustar"}</button>
      </div>
      <div className="pp-row-btns">
        <button type="button" className="pp-btn ghost" onClick={() => generate("version")} disabled={busy !== ""}><Sparkles size={16} />{busy === "version" ? "Gerando…" : "Outra versão"}</button>
        <button type="button" className="pp-btn ghost" onClick={() => { setStep("form"); setErr(""); }} disabled={busy !== ""}>Mudar pedido</button>
      </div>
      {err && <p className="pp-error" role="alert">{err}</p>}
      <button type="button" className="pp-btn" onClick={save} disabled={busy !== "" || !v.draft.workouts.length}>{busy === "save" ? "Salvando…" : "Salvar como rascunho"}</button>
      <small className="pp-muted">A ficha fica como <b>rascunho</b>: {first} só vê depois que você revisar e tocar em “Liberar para o aluno”. A IA não define carga.</small>
    </div>}
  </Sheet>;
}
