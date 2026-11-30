"use client";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { LEVELS, normalizeWhatsapp, parseBrl, type Level, type PtStudent } from "@/lib/personal-panel";

/** Cadastro/edição do aluno pelo personal. */
export default function StudentForm({ student, onSaved }: { student?: PtStudent; onSaved: (s: PtStudent) => void }) {
  const [f, setF] = useState({
    name: student?.name ?? "", whatsapp: student?.whatsapp ? student.whatsapp.replace(/^55/, "") : "", email: student?.email ?? "",
    goal: student?.goal ?? "", level: (student?.level ?? "") as Level | "",
    fee: student?.monthly_fee_cents ? String(student.monthly_fee_cents / 100).replace(".", ",") : "", due: student?.due_day ? String(student.due_day) : "",
  });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    if (f.name.trim().length < 2) { setErr("Digite o nome do aluno."); return; }
    const wa = normalizeWhatsapp(f.whatsapp);
    if (wa === "invalid") { setErr("WhatsApp inválido. Use DDD + número."); return; }
    const fee = f.fee.trim() ? parseBrl(f.fee) : null;
    if (f.fee.trim() && fee == null) { setErr("Mensalidade inválida."); return; }
    const due = f.due.trim() ? Number(f.due) : null;
    if (due != null && !(due >= 1 && due <= 31)) { setErr("Dia de vencimento entre 1 e 31."); return; }
    setBusy(true);
    const supabase = createClient();
    const row = { name: f.name.trim(), whatsapp: wa, email: f.email.trim() || null, goal: f.goal.trim() || null, level: f.level || null, monthly_fee_cents: fee, due_day: due, updated_at: new Date().toISOString() };
    let res;
    if (student) res = await supabase.from("viva_pt_students").update(row).eq("id", student.id).select("*").single();
    else {
      const { data: { user } } = await supabase.auth.getUser();
      res = await supabase.from("viva_pt_students").insert({ ...row, trainer_id: user?.id }).select("*").single();
    }
    setBusy(false);
    if (res.error || !res.data) { console.error("VIVA pt student", res.error); setErr(res.error?.message?.includes("student_limit") ? "Você chegou ao limite de alunos do seu plano. Libere +10 alunos no painel para cadastrar mais." : "Não consegui salvar. Tente de novo."); return; }
    onSaved(res.data as PtStudent);
  }

  return <form className="pp-form" onSubmit={submit}>
    <label>Nome do aluno<input required maxLength={80} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Ex.: Maria Souza" /></label>
    <div className="pp-row">
      <label>WhatsApp<input inputMode="tel" maxLength={20} value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} placeholder="(85) 99999-0000" /></label>
      <label>E-mail (opcional)<input type="email" maxLength={120} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} placeholder="maria@email.com" /></label>
    </div>
    <div className="pp-row">
      <label>Objetivo<input maxLength={80} value={f.goal} onChange={e => setF({ ...f, goal: e.target.value })} placeholder="Ex.: Emagrecimento" /></label>
      <label>Nível<select value={f.level} onChange={e => setF({ ...f, level: e.target.value as Level | "" })}><option value="">Escolha</option>{LEVELS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
    </div>
    <div className="pp-row">
      <label>Mensalidade (R$)<input inputMode="decimal" maxLength={12} value={f.fee} onChange={e => setF({ ...f, fee: e.target.value })} placeholder="Ex.: 250" /></label>
      <label>Vence todo dia<input inputMode="numeric" maxLength={2} value={f.due} onChange={e => setF({ ...f, due: e.target.value.replace(/\D/g, "") })} placeholder="Ex.: 10" /></label>
    </div>
    {err && <p className="pp-error" role="alert">{err}</p>}
    <button className="pp-btn" disabled={busy}>{busy ? "Salvando…" : student ? "Salvar alterações" : "Adicionar aluno"}</button>
  </form>;
}
