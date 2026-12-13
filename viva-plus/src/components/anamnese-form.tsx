"use client";
import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { QUESTIONS, SECTIONS, type Answers, type Question } from "@/lib/anamnese";

/** Formulário público da anamnese (o aluno responde pelo link, sem conta). */
export default function AnamneseForm({ token, firstName, personalName, extra }: { token: string; firstName: string; personalName: string; extra: string[] }) {
  const [a, setA] = useState<Answers>({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [done, setDone] = useState(false);
  const set = (id: string, v: string | string[]) => setA(prev => ({ ...prev, [id]: v }));
  const extras: Question[] = extra.map((label, i) => ({ id: `extra_${i}`, section: `Perguntas de ${personalName.split(" ")[0]}`, label, type: "longtext" }));
  const sections = [...SECTIONS, ...(extras.length ? [extras[0].section] : [])];
  const all = [...QUESTIONS, ...extras];

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    const missing = all.find(q => q.required && (Array.isArray(a[q.id]) ? !(a[q.id] as string[]).length : !String(a[q.id] ?? "").trim()));
    if (missing) { setErr(`Falta responder: ${missing.label}`); document.getElementById(`q-${missing.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (!consent) { setErr("Marque a autorização no final para enviar."); return; }
    setBusy(true);
    const r = await fetch(`/api/anamnese/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: a, consent: true }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(j.error || "Não consegui enviar. Tente de novo."); return; }
    setDone(true); window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (done) return <section className="an-done"><CheckCircle2 size={44} aria-hidden /><h2>Pronto, {firstName}!</h2><p>Suas respostas foram enviadas para {personalName}. Agora é só aguardar o contato para montar seu treino.</p></section>;

  return <form className="an-form" onSubmit={submit} noValidate>
    {sections.map(s => <fieldset key={s} className="an-sec">
      <legend>{s}</legend>
      {s === "Saúde (PAR-Q)" && <p className="an-help">Responda com sinceridade. Um “Sim” não impede você de treinar, só indica que é bom ter a liberação do seu médico antes.</p>}
      {all.filter(q => q.section === s).map(q => <Field key={q.id} q={q} v={a[q.id]} set={v => set(q.id, v)} />)}
    </fieldset>)}
    <label className="an-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> <span>Autorizo enviar estas informações, incluindo dados de saúde, para <b>{personalName}</b> usar só para planejar e acompanhar meu treino. Os dados ficam guardados na VIVA+ e só esse personal tem acesso. Posso pedir para apagar quando quiser.</span></label>
    {err && <p className="an-error" role="alert">{err}</p>}
    <button className="an-btn" disabled={busy}>{busy ? "Enviando…" : "Enviar respostas"}</button>
  </form>;
}

function Field({ q, v, set }: { q: Question; v: string | string[] | undefined; set: (v: string | string[]) => void }) {
  const id = `q-${q.id}`;
  const label = <>{q.label}{q.required && <span className="an-req" aria-hidden> *</span>}</>;
  if (q.type === "yesno" || q.type === "choice") {
    const opts = q.type === "yesno" ? ["Sim", "Não"] : q.options ?? [];
    return <div className="an-q" id={id} role="radiogroup" aria-label={q.label} aria-required={q.required}>
      <p className="an-label">{label}</p>
      <div className={`an-opts${q.type === "yesno" ? " yn" : ""}`}>{opts.map(o => <label key={o} className={v === o ? "on" : ""}><input type="radio" name={q.id} checked={v === o} onChange={() => set(o)} /> {o}</label>)}</div>
    </div>;
  }
  if (q.type === "multi") {
    const arr = Array.isArray(v) ? v : [];
    const toggle = (o: string) => {
      if (o === "Nenhuma") return set(arr.includes(o) ? [] : ["Nenhuma"]);
      const base = arr.filter(x => x !== "Nenhuma");
      set(base.includes(o) ? base.filter(x => x !== o) : [...base, o]);
    };
    return <div className="an-q" id={id} role="group" aria-label={q.label}>
      <p className="an-label">{label}</p>
      <div className="an-opts">{(q.options ?? []).map(o => <label key={o} className={arr.includes(o) ? "on" : ""}><input type="checkbox" checked={arr.includes(o)} onChange={() => toggle(o)} /> {o}</label>)}</div>
    </div>;
  }
  return <label className="an-q" id={id}>
    <span className="an-label">{label}</span>
    {q.type === "longtext" ? <textarea rows={3} maxLength={1000} value={(v as string) ?? ""} onChange={e => set(e.target.value)} />
      : <span className="an-input"><input type="text" inputMode={q.type === "number" ? "decimal" : "text"} maxLength={q.type === "number" ? 6 : 160} value={(v as string) ?? ""} onChange={e => set(e.target.value)} required={q.required} />{q.unit && <i>{q.unit}</i>}</span>}
    {q.hint && <small className="an-hint">{q.hint}</small>}
  </label>;
}
