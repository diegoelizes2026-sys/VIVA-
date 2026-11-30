"use client";
import { useState } from "react";
import { Check, ShieldCheck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PtStudent } from "@/lib/personal-panel";

/** Pedidos de acesso: o aluno só vê o personal e os treinos depois que o personal autoriza. */
export default function AccessRequests({ students, onChange, only }: { students: PtStudent[]; onChange: (c: { id: string; row: PtStudent; deleted: boolean }) => void; only?: string }) {
  const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  // Fichas já cadastradas que ainda não têm acesso: o pedido pode ser juntado a uma delas.
  const free = students.filter(x => !x.student_id && !x.pending_student_id && x.status === "active" && !x.is_demo);
  const norm = (t: string | null) => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const guess = (s: PtStudent) => free.find(x => norm(x.name) === norm(s.request_name) || (!!s.request_email && norm(x.email) === norm(s.request_email)))?.id ?? "";
  const [into, setInto] = useState<Record<string, string>>({});
  const list = students.filter(s => s.pending_student_id && (!only || s.id === only));
  if (!list.length) return null;
  async function decide(s: PtStudent, approve: boolean) {
    if (!approve && !confirm(`Recusar o pedido de ${s.request_name || s.name}?`)) return;
    setBusy(s.id); setErr("");
    const target = approve && s.origin === "link" ? (into[s.id] ?? guess(s)) : "";
    if (target) {
      const { error } = await createClient().rpc("viva_pt_approve_into", { p_request: s.id, p_target: target });
      setBusy("");
      if (error) { setErr("Não consegui juntar com essa ficha. Tente de novo ou escolha Nova ficha."); return; }
      const t = students.find(x => x.id === target)!;
      onChange({ id: s.id, deleted: true, row: s });
      onChange({ id: t.id, deleted: false, row: { ...t, student_id: s.pending_student_id, linked_at: new Date().toISOString(), request_name: s.request_name, request_email: s.request_email } });
      return;
    }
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
      {s.origin === "link" && free.length > 0 && <label className="pp-into">Já cadastrou esta pessoa?
        <select value={into[s.id] ?? guess(s)} onChange={e => setInto(m => ({ ...m, [s.id]: e.target.value }))}>
          <option value="">Não: criar uma ficha nova</option>
          {free.map(x => <option key={x.id} value={x.id}>Sim: juntar com a ficha “{x.name}”</option>)}
        </select>
        <small>Juntando, o aluno já vê os treinos montados nessa ficha.</small></label>}
      <div className="pp-row-btns">
        <button type="button" className="pp-btn ghost sm" disabled={busy === s.id} onClick={() => decide(s, false)}><X size={16} />Recusar</button>
        <button type="button" className="pp-btn sm" disabled={busy === s.id} onClick={() => decide(s, true)}><Check size={16} />Autorizar</button>
      </div>
    </li>)}</ul>
    {err && <p className="pp-error" role="alert">{err}</p>}
  </section>;
}
