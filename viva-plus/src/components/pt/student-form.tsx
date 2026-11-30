"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Camera } from "lucide-react";
import { shrinkSquare } from "@/lib/image-shrink";
import { forgetStudentPhoto, studentPhotoUrl } from "@/components/pt/student-avatar";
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
  const [photo, setPhoto] = useState<File | null>(null); const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (student?.photo_path) studentPhotoUrl(student.photo_path).then(u => u && setPreview(p => p ?? u)); }, [student?.photo_path]);
  async function pick(file: File | undefined) {
    if (!file) return; setErr("");
    try { const small = await shrinkSquare(file); setPhoto(small); setPreview(URL.createObjectURL(small)); } catch { setErr("Não consegui ler essa foto. Tente outra."); }
  }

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
    const row: Record<string, unknown> = { name: f.name.trim(), whatsapp: wa, email: f.email.trim() || null, goal: f.goal.trim() || null, level: f.level || null, monthly_fee_cents: fee, due_day: due, updated_at: new Date().toISOString() };
    // Foto (privada): vai para a pasta do personal antes de salvar a ficha.
    if (photo) {
      const { data: { user } } = await supabase.auth.getUser();
      const path = `${user?.id}/${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await supabase.storage.from("viva-pt-students").upload(path, photo, { contentType: "image/jpeg", upsert: false });
      if (upErr) { console.error("VIVA pt student photo", upErr); setBusy(false); setErr("Não consegui enviar a foto. Tente de novo ou salve sem foto."); return; }
      row.photo_path = path;
    }
    let res;
    if (student) res = await supabase.from("viva_pt_students").update(row).eq("id", student.id).select("*").single();
    else {
      const { data: { user } } = await supabase.auth.getUser();
      res = await supabase.from("viva_pt_students").insert({ ...row, trainer_id: user?.id }).select("*").single();
    }
    setBusy(false);
    if (!res.error && photo && student?.photo_path) { await supabase.storage.from("viva-pt-students").remove([student.photo_path]); forgetStudentPhoto(student.photo_path); }
    if (res.error || !res.data) { console.error("VIVA pt student", res.error); setErr(res.error?.message?.includes("student_limit") ? "Você chegou ao limite de alunos do seu plano. Libere +10 alunos no painel para cadastrar mais." : "Não consegui salvar. Tente de novo."); return; }
    onSaved(res.data as PtStudent);
  }

  return <form className="pp-form" onSubmit={submit}>
    <div className="pp-photo-pick">
      <button type="button" className="pp-photo-btn" onClick={() => fileRef.current?.click()} aria-label={preview ? "Trocar foto do aluno" : "Adicionar foto do aluno"}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview ? <img src={preview} alt="" /> : <Camera aria-hidden />}
      </button>
      <span><b>{preview ? "Foto do aluno" : "Adicionar foto do aluno"}</b><small>Tire na hora ou escolha da galeria. Ajuda a reconhecer cada aluno; só você vê.</small></span>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} />
    </div>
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
