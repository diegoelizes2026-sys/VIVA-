"use client";
import { useState } from "react";
import { Check, ShieldCheck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PtStudent } from "@/lib/personal-panel";

/** Pedidos de acesso: o aluno só vê o personal e os treinos depois que o personal autoriza. */
export default function AccessRequests({ students, onChange, only }: { students: PtStudent[]; onChange: (c: { id: string; row: PtStudent; deleted: boolean }) => void; only?: string }) {
  const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  const list = students.filter(s => s.pending_student_id && (!only || s.id === only));
  if (!list.length) return null;
  async function decide(s: PtStudent, approve: boolean) {
    if (!approve && !confirm(`Recusar o pedido de ${s.request_name || s.name}?`)) return;
    setBusy(s.id); setErr("");
    const { data, error } = await createClient().rpc("viva_pt_decide_request", { p_link: s.id, p_approve: approve });
    setBusy("");
    if (error) { setErr(error.message.includes("already_linked") ? "Essa conta já é sua aluna em outra ficha." : "Não consegui salvar. Tente de novo."); return; }
    const status = (data as { status?: string })?.status;
    if (status === "approved") onChange({ id: s.id, deleted: false, row: { ...s, student_id: s.pending_student_id, pending_student_id: null, status: "active", linked_at: new Date().toISOString() } });
    else onChange({ id: s.id, deleted: s.origin === "link" && !s.student_id, row: { ...s, pending_student_id: null, requested_at: null } });
  }
  return <section className="pp-card pp-requests">
    <div className="pp-card-head"><h2><ShieldCheck size={18} aria-hidden /> {only ? "Pedido de acesso" : "Pedidos de acesso"}</h2>{!only && <em className="pp-badge warn">{list.length}</em>}</div>
    <p className="pp-muted">Confira se é mesmo seu aluno. Só depois de autorizar ele vê você e os treinos no app.</p>
    <ul>{list.map(s => <li key={s.id}>
      <div><b>{s.request_name || s.name}</b><span>{s.request_email}{s.origin === "invite" ? ` · pelo link da ficha "${s.name}"` : " · pelo seu link"}</span></div>
      <div className="pp-row-btns">
        <button type="button" className="pp-btn ghost sm" disabled={busy === s.id} onClick={() => decide(s, false)}><X size={16} />Recusar</button>
        <button type="button" className="pp-btn sm" disabled={busy === s.id} onClick={() => decide(s, true)}><Check size={16} />Autorizar</button>
      </div>
    </li>)}</ul>
    {err && <p className="pp-error" role="alert">{err}</p>}
  </section>;
}
