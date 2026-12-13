"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, Check, HeartPulse, Target, UserRound, Wallet } from "lucide-react";
import { shrinkSquare } from "@/lib/image-shrink";
import { forgetStudentPhoto, studentPhotoUrl } from "@/components/pt/student-avatar";
import { createClient } from "@/lib/supabase/client";
import { LEVELS, normalizeWhatsapp, parseBrl, type Level, type PtStudent } from "@/lib/personal-panel";

type Sex = "feminino" | "masculino" | "outro";
const STEPS = [
  { id: "dados", label: "Dados", icon: UserRound },
  { id: "treino", label: "Treino", icon: Target },
  { id: "saude", label: "Saúde", icon: HeartPulse },
  { id: "financeiro", label: "Financeiro", icon: Wallet },
] as const;
const GOALS = ["Emagrecimento", "Hipertrofia", "Condicionamento", "Força", "Saúde e qualidade de vida", "Reabilitação", "Performance esportiva"];
const HEALTH_CHIPS = ["Dor lombar", "Dor no joelho", "Lesão no ombro", "Hipertensão", "Diabetes", "Problema cardíaco", "Asma", "Gestante", "Cirurgia recente", "Usa medicamento contínuo"];
const DUE = [5, 10, 15, 20];
const today = () => new Date().toISOString().slice(0, 10);
const maskPhone = (v: string) => { const d = v.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11); if (d.length <= 2) return d; if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`; if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; };
const age = (iso: string) => { const b = new Date(iso + "T12:00:00"), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
/** Promessa com prazo: rede ruim não pode deixar o botão "Salvando…" preso para sempre. */
function withTimeout<T>(p: PromiseLike<T>, ms = 20000): Promise<T> {
  return Promise.race([Promise.resolve(p), new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

/** Cadastro/edição do aluno pelo personal, em etapas (Dados, Treino, Saúde, Financeiro), com o botão sempre à vista. */
export default function StudentForm({ student, onSaved }: { student?: PtStudent; onSaved: (s: PtStudent) => void }) {
  const editing = !!student;
  const [step, setStep] = useState(0);
  const [f, setF] = useState({
    name: student?.name ?? "", whatsapp: student?.whatsapp ? maskPhone(student.whatsapp) : "", email: student?.email ?? "",
    sex: (student?.sex ?? "") as Sex | "", birth: student?.birth_date ?? "", height: student?.height_cm ? String(student.height_cm) : "",
    goal: student?.goal ?? "", level: (student?.level ?? "") as Level | "", days: student?.weekly_days ?? 0,
    health: student?.health_notes ?? "",
    fee: student?.monthly_fee_cents ? String(student.monthly_fee_cents / 100).replace(".", ",") : "", due: student?.due_day ? String(student.due_day) : "",
    start: student?.start_on ?? (student ? "" : today()),
    exp: student?.experimental_until ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF(x => ({ ...x, [k]: v })); setErr(""); };
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [photo, setPhoto] = useState<File | null>(null); const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (student?.photo_path) studentPhotoUrl(student.photo_path).then(u => u && setPreview(p => p ?? u)); }, [student?.photo_path]);
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [step]);
  async function pick(file: File | undefined) {
    if (!file) return; setErr("");
    try { const small = await shrinkSquare(file); setPhoto(small); setPreview(URL.createObjectURL(small)); } catch { setErr("Não consegui ler essa foto. Tente outra."); }
  }

  /** Confere a etapa atual; devolve a mensagem de erro (ou "" se está tudo certo). */
  function check(i: number): string {
    if (i === 0) {
      if (f.name.trim().length < 2) return "Digite o nome do aluno.";
      if (normalizeWhatsapp(f.whatsapp) === "invalid") return "WhatsApp inválido. Use DDD + número.";
      if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return "Confira o e-mail.";
      if (f.birth && (f.birth > today() || f.birth < "1900-01-02")) return "Confira a data de nascimento.";
      if (f.height && !(Number(f.height) >= 80 && Number(f.height) <= 250)) return "Altura em centímetros, entre 80 e 250.";
    }
    if (i === 3) {
      if (f.fee.trim() && parseBrl(f.fee) == null) return "Mensalidade inválida.";
      if (f.due && !(Number(f.due) >= 1 && Number(f.due) <= 31)) return "Dia de vencimento entre 1 e 31.";
    }
    return "";
  }
  function next() { const e = check(step); if (e) { setErr(e); return; } if (step < STEPS.length - 1) setStep(step + 1); else void save(); }

  async function save() {
    for (let i = 0; i < STEPS.length; i++) { const e = check(i); if (e) { setStep(i); setErr(e); return; } }
    setErr(""); setBusy(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await withTimeout(supabase.auth.getUser());
      if (!user) { setErr("Sua sessão expirou. Entre de novo para salvar."); return; }
      const wa = normalizeWhatsapp(f.whatsapp);
      const row: Record<string, unknown> = {
        name: f.name.trim(), whatsapp: wa === "invalid" ? null : wa, email: f.email.trim() || null,
        sex: f.sex || null, birth_date: f.birth || null, height_cm: f.height ? Number(f.height) : null,
        goal: f.goal.trim() || null, level: f.level || null, weekly_days: f.days || null, health_notes: f.health.trim() || null,
        monthly_fee_cents: f.fee.trim() ? parseBrl(f.fee) : null, due_day: f.due ? Number(f.due) : null, start_on: f.start || null,
        experimental_until: f.exp || null,
        updated_at: new Date().toISOString(),
      };
      // Foto (privada): vai para a pasta do personal antes de salvar a ficha.
      if (photo) {
        const path = `${user.id}/${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await withTimeout(supabase.storage.from("viva-pt-students").upload(path, photo, { contentType: "image/jpeg", upsert: false }), 30000);
        if (upErr) { console.error("VIVA pt student photo", upErr); setErr("Não consegui enviar a foto. Tente de novo ou salve sem foto."); return; }
        row.photo_path = path;
      }
      const res = editing
        ? await withTimeout(supabase.from("viva_pt_students").update(row).eq("id", student!.id).select("*").single())
        : await withTimeout(supabase.from("viva_pt_students").insert({ ...row, trainer_id: user.id }).select("*").single());
      if (res.error || !res.data) {
        console.error("VIVA pt student", res.error);
        setErr(res.error?.message?.includes("student_limit") ? "Você chegou ao limite de alunos do seu plano. Libere +10 alunos no painel para cadastrar mais." : "Não consegui salvar. Confira a internet e tente de novo.");
        return;
      }
      if (photo && student?.photo_path) { void supabase.storage.from("viva-pt-students").remove([student.photo_path]); forgetStudentPhoto(student.photo_path); }
      onSaved(res.data as PtStudent);
    } catch (e) {
      console.error("VIVA pt student save", e);
      setErr(e instanceof Error && e.message === "timeout" ? "A internet está lenta e não consegui salvar. Tente de novo." : "Não consegui salvar. Tente de novo.");
    } finally { setBusy(false); }
  }

  const chips = <T extends string | number>(list: readonly (readonly [T, string])[], cur: T, onPick: (v: T) => void) =>
    <div className="sf-chips">{list.map(([v, l]) => <button key={String(v)} type="button" className={cur === v ? "on" : ""} aria-pressed={cur === v} onClick={() => onPick(cur === v ? ("" as T) : v)}>{l}</button>)}</div>;
  const toggleHealth = (c: string) => { const parts = f.health.split(/\s*[,;\n]\s*/).filter(Boolean); set("health", (parts.includes(c) ? parts.filter(p => p !== c) : [...parts, c]).join(", ")); };
  const healthHas = (c: string) => f.health.split(/\s*[,;\n]\s*/).includes(c);

  return <div className="sf">
    <ol className="sf-steps" aria-label="Etapas do cadastro">{STEPS.map((s, i) => { const Icon = s.icon; return <li key={s.id} className={i === step ? "on" : i < step ? "done" : ""}>
      <button type="button" onClick={() => { if (i <= step || editing) { setErr(""); setStep(i); } }} aria-current={i === step ? "step" : undefined}><span>{i < step && !editing ? <Check size={16} strokeWidth={3} aria-hidden /> : <Icon size={16} aria-hidden />}</span>{s.label}</button></li>; })}</ol>

    <div className="sf-body" ref={bodyRef}>
      {step === 0 && <>
        <div className="sf-photo">
          <button type="button" onClick={() => fileRef.current?.click()} aria-label={preview ? "Trocar foto do aluno" : "Adicionar foto do aluno"}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview ? <img src={preview} alt="" /> : <Camera size={26} aria-hidden />}<i><Camera size={14} aria-hidden /></i>
          </button>
          <small>{preview ? "Toque para trocar" : "Foto (opcional): só você vê"}</small>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} />
        </div>
        <label className="sf-field">Nome completo<input maxLength={80} autoComplete="off" value={f.name} onChange={e => set("name", e.target.value)} placeholder="Ex.: Maria Souza" /></label>
        <label className="sf-field">WhatsApp<input inputMode="tel" autoComplete="off" maxLength={16} value={f.whatsapp} onChange={e => set("whatsapp", maskPhone(e.target.value))} placeholder="(85) 99999-0000" /><small>Para mandar o acesso, os treinos e lembretes.</small></label>
        <label className="sf-field"><span>E-mail <em>(opcional)</em></span><input type="email" inputMode="email" autoComplete="off" maxLength={120} value={f.email} onChange={e => set("email", e.target.value)} placeholder="maria@email.com" /></label>
        <div className="sf-field"><span>Sexo</span>{chips([["feminino", "Feminino"], ["masculino", "Masculino"], ["outro", "Outro"]] as const, f.sex, v => set("sex", v as Sex | ""))}</div>
        <div className="sf-row">
          <label className="sf-field">Nascimento<input type="date" max={today()} value={f.birth} onChange={e => set("birth", e.target.value)} />{f.birth && f.birth <= today() ? <small>{age(f.birth)} anos</small> : null}</label>
          <label className="sf-field">Altura (cm)<input inputMode="numeric" maxLength={3} value={f.height} onChange={e => set("height", e.target.value.replace(/\D/g, ""))} placeholder="Ex.: 168" /></label>
        </div>
      </>}

      {step === 1 && <>
        <div className="sf-field"><span>Objetivo principal</span>{chips(GOALS.map(g => [g, g] as const), f.goal, v => set("goal", v))}
          <input maxLength={80} value={GOALS.includes(f.goal) ? "" : f.goal} onChange={e => set("goal", e.target.value)} placeholder="Outro objetivo (opcional)" /></div>
        <div className="sf-field"><span>Nível de experiência</span>{chips(LEVELS.map(l => [l.id, l.label] as const), f.level, v => set("level", v as Level | ""))}</div>
        <div className="sf-field"><span>Treinos por semana</span>{chips([1, 2, 3, 4, 5, 6, 7].map(n => [n, `${n}x`] as const), f.days, v => set("days", Number(v) || 0))}</div>
      </>}

      {step === 2 && <>
        <div className="sf-intro"><HeartPulse size={20} aria-hidden /><p><b>Anamnese rápida.</b> Marque o que o aluno contou e escreva o resto. Aparece na ficha do aluno para você montar o treino com segurança.</p></div>
        <div className="sf-field"><span>Lesões, doenças e restrições</span>
          <div className="sf-chips">{HEALTH_CHIPS.map(c => <button key={c} type="button" className={healthHas(c) ? "on" : ""} aria-pressed={healthHas(c)} onClick={() => toggleHealth(c)}>{c}</button>)}</div>
          <textarea rows={4} maxLength={2000} value={f.health} onChange={e => set("health", e.target.value)} placeholder="Ex.: tendinite no ombro direito, toma losartana, liberado pelo cardiologista em 10/2026" /></div>
        <p className="sf-hint">Sem restrições? É só continuar.</p>
      </>}

      {step === 3 && <>
        <label className="sf-field"><span>Mensalidade (R$) <em>(opcional)</em></span><input inputMode="decimal" maxLength={12} value={f.fee} onChange={e => set("fee", e.target.value.replace(/[^\d.,]/g, ""))} placeholder="Ex.: 250,00" /></label>
        <div className="sf-field"><span>Vence todo dia</span>{chips(DUE.map(d => [String(d), `Dia ${d}`] as const), f.due, v => set("due", String(v)))}
          <input inputMode="numeric" maxLength={2} value={DUE.map(String).includes(f.due) ? "" : f.due} onChange={e => set("due", e.target.value.replace(/\D/g, ""))} placeholder="Outro dia (1 a 31)" /></div>
        <label className="sf-field">Início do acompanhamento<input type="date" value={f.start} onChange={e => set("start", e.target.value)} /></label>
        <label className="sf-field"><span>Período experimental até <em>(opcional)</em></span><input type="date" value={f.exp} onChange={e => set("exp", e.target.value)} /><small>{f.exp ? "O aluno aparece como experimental até essa data. Ele vê os treinos normalmente." : "Deixe em branco se o aluno já é efetivo."}</small></label>
        {f.exp && <button type="button" className="pp-link sf-clear" onClick={() => set("exp", "")}>Tirar período experimental</button>}
        {!editing && <div className="sf-intro"><Check size={20} aria-hidden /><p>Depois de salvar, você manda o <b>link de acesso</b> pelo WhatsApp. O aluno entra no app e já vê os treinos que você montar.</p></div>}
      </>}
    </div>

    {err && <p className="pp-error sf-err" role="alert">{err}</p>}
    <footer className="sf-foot">
      {step > 0 ? <button type="button" className="pp-btn ghost" onClick={() => { setErr(""); setStep(step - 1); }} disabled={busy}><ArrowLeft size={18} />Voltar</button> : <span />}
      {editing && step < STEPS.length - 1 && <button type="button" className="pp-btn ghost" onClick={save} disabled={busy}>Salvar</button>}
      <button type="button" className="pp-btn" onClick={next} disabled={busy}>{busy ? "Salvando…" : step < STEPS.length - 1 ? <>Continuar<ArrowRight size={18} /></> : editing ? "Salvar alterações" : <><Check size={18} />Cadastrar aluno</>}</button>
    </footer>
  </div>;
}
