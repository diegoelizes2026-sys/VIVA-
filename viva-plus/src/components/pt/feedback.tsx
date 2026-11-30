"use client";
import { useState } from "react";
import { MessageSquareReply, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FEELINGS, feelingLabel, fmtDate, type Feeling, type PtFeedback } from "@/lib/personal-panel";

/** Um treino feito, com o feedback do aluno e a resposta do personal. */
export function FeedbackItem({ item, who, canReply, onChange }: { item: PtFeedback; who?: string; canReply: boolean; onChange?: (f: PtFeedback) => void }) {
  const [text, setText] = useState(item.reply ?? ""); const [editing, setEditing] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function send() {
    setBusy(true); setErr("");
    const { error } = await createClient().rpc("viva_pt_reply", { p_checkin: item.id, p_reply: text });
    setBusy(false);
    if (error) { setErr("Não consegui enviar. Tente de novo."); return; }
    setEditing(false); onChange?.({ ...item, reply: text.trim() || null, replied_at: text.trim() ? new Date().toISOString() : null });
  }
  const hasFeedback = Boolean(item.feedback_at);
  return <li className={"pp-fb" + (hasFeedback && !item.replied_at && canReply ? " new" : "")}>
    <div className="pp-fb-head"><b>{who ? `${who} · ` : ""}{item.workout_name || "Treino"}</b><span>{fmtDate(item.done_on)} · {item.source === "aluno" ? "pelo app" : "presencial"}</span></div>
    {hasFeedback && <div className="pp-fb-body">
      <div className="pp-fb-tags">{item.feeling && <em>{feelingLabel(item.feeling)}</em>}{item.pain && <em className="pain">Sentiu dor</em>}</div>
      {item.comment && <p>“{item.comment}”</p>}
    </div>}
    {item.reply && !editing && <div className="pp-fb-reply"><MessageSquareReply size={15} aria-hidden /><p><b>{canReply ? "Sua resposta" : "Seu personal"}:</b> {item.reply}</p>{canReply && <button type="button" className="pp-link" onClick={() => setEditing(true)}>Editar</button>}</div>}
    {canReply && hasFeedback && (!item.reply || editing) && <div className="pp-fb-form">
      <textarea maxLength={500} value={text} onChange={e => setText(e.target.value)} placeholder="Responder ao aluno… (ex.: ótimo! Semana que vem subimos a carga)" aria-label="Resposta" />
      <button type="button" className="pp-btn sm" onClick={send} disabled={busy || !text.trim()}><Send size={15} />{busy ? "Enviando…" : "Responder"}</button>
    </div>}
    {err && <p className="pp-error" role="alert">{err}</p>}
  </li>;
}

/** Aluno: "Como foi o treino?" logo depois de concluir. */
export function FeedbackForm({ checkinId, onDone }: { checkinId: string; onDone: (f: { feeling: Feeling | null; pain: boolean; comment: string }) => void }) {
  const [feeling, setFeeling] = useState<Feeling | null>(null); const [pain, setPain] = useState(false); const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function send() {
    if (!feeling && !comment.trim() && !pain) { onDone({ feeling: null, pain: false, comment: "" }); return; }
    setBusy(true); setErr("");
    const { error } = await createClient().rpc("viva_pt_feedback", { p_checkin: checkinId, p_feeling: feeling, p_pain: pain, p_comment: comment });
    setBusy(false);
    if (error) { setErr("Não consegui enviar. Tente de novo."); return; }
    onDone({ feeling, pain, comment: comment.trim() });
  }
  return <div className="pp-stack sm">
    <p>Seu personal vai ver e pode te responder.</p>
    <div className="pp-feelings">{FEELINGS.map(f => <button type="button" key={f.id} className={feeling === f.id ? "sel" : ""} aria-pressed={feeling === f.id} onClick={() => setFeeling(f.id)}><span aria-hidden>{f.emoji}</span>{f.label}</button>)}</div>
    <label className="pp-check"><input type="checkbox" checked={pain} onChange={e => setPain(e.target.checked)} /> Senti alguma dor ou desconforto</label>
    <textarea className="pp-notes sm" maxLength={500} value={comment} onChange={e => setComment(e.target.value)} placeholder={pain ? "Onde doeu e em qual exercício?" : "Quer contar algo? (opcional)"} />
    {err && <p className="pp-error" role="alert">{err}</p>}
    <button type="button" className="pp-btn" onClick={send} disabled={busy}>{busy ? "Enviando…" : "Enviar para o personal"}</button>
  </div>;
}
