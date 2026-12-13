"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertTriangle, Check, ChevronDown, ChevronLeft, ChevronUp, ClipboardList, Copy, MessageCircle, Plus, Printer, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PUBLIC_SITE } from "@/lib/site";
import { QUESTIONS, SECTIONS, bmi, parqAlerts, type Answers } from "@/lib/anamnese";

export type AnamneseItem = Item;
type Item = { id: string; token: string; student_name: string; student_whatsapp: string | null; extra_questions: string[] | null; status: "sent" | "answered"; answers: Answers | null; created_at: string; answered_at: string | null; student_link_id: string | null };
type Student = { id: string; name: string; whatsapp: string | null; status: string; is_demo?: boolean };
const date = (s: string) => new Date(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

/** Painel do Personal › Anamnese: o personal manda o link, o aluno responde no celular e as respostas aparecem aqui. */
export default function AnamneseManager({ trainerName, initialStudent }: { trainerName: string; initialStudent?: string }) {
  const sb = useMemo(() => createClient(), []);
  const [list, setList] = useState<Item[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [studentId, setStudentId] = useState(initialStudent ?? "");
  const [name, setName] = useState(""); const [wa, setWa] = useState("");
  const [extra, setExtra] = useState<string[]>([]); const [newQ, setNewQ] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "sent" | "answered">("all");
  const [justCreated, setJustCreated] = useState<string | null>(null);

  const load = () => fetch("/api/partners/anamneses", { cache: "no-store" }).then(r => r.json()).then(d => { setList(d.list || []); setUnavailable(Boolean(d.unavailable)); }).catch(() => setList([]));
  useEffect(() => { load(); }, []);
  useEffect(() => {
    sb.from("viva_pt_students").select("id,name,whatsapp,status,is_demo").order("name").then(({ data }) => setStudents(((data ?? []) as Student[]).filter(s => s.status === "active" && !s.is_demo)));
  }, [sb]);
  useEffect(() => {
    const s = students.find(x => x.id === studentId);
    if (s) { setName(s.name); setWa(s.whatsapp ? s.whatsapp.replace(/^55/, "") : ""); }
  }, [studentId, students]);

  const link = (t: string) => `${PUBLIC_SITE}/anamnese/${t}`;
  const waText = (i: Item) => `Oi, ${i.student_name.split(" ")[0]}! Aqui é ${trainerName}. Para montar seu treino com segurança, responda esta anamnese (leva uns 5 minutos):`;

  async function create(e: FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const pending = newQ.trim() ? [...extra, newQ.trim()].slice(0, 5) : extra;
    const r = await fetch("/api/partners/anamneses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ student_name: name, whatsapp: wa, extra: pending, student_link_id: studentId || null }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(j.error || "Não consegui criar."); return; }
    setJustCreated(j.id ?? null); setStudentId(""); setName(""); setWa(""); setExtra([]); setNewQ(""); await load();
  }
  async function remove(i: Item) {
    if (!confirm(`Apagar a anamnese de ${i.student_name}? As respostas serão apagadas de vez.`)) return;
    const r = await fetch(`/api/partners/anamneses?id=${i.id}`, { method: "DELETE" });
    if (r.ok) load();
  }
  const addQ = () => { if (newQ.trim() && extra.length < 5) { setExtra([...extra, newQ.trim()]); setNewQ(""); } };

  const shown = (list || []).filter(i => filter === "all" || i.status === filter);
  const answered = (list || []).filter(i => i.status === "answered").length;

  return <div className="pp-stack">
    <Link href="/personal?aba=mais" className="pp-back"><ChevronLeft size={18} />Painel</Link>
    <section className="pp-hero"><span className="pp-eyebrow">ANAMNESE</span><h1>Anamnese pelo celular</h1><p>O aluno recebe um link, responde sem criar conta (PAR-Q, saúde, hábitos e rotina) e as respostas aparecem aqui, com alerta quando ele precisa de liberação médica.</p></section>

    {unavailable ? <p className="pp-muted">A anamnese estará disponível em instantes. Tente de novo mais tarde.</p> : <>
      <form className="pp-card pp-form" onSubmit={create}>
        <h2><ClipboardList size={18} aria-hidden /> Nova anamnese</h2>
        {students.length > 0 && <label>Aluno<select value={studentId} onChange={e => { setStudentId(e.target.value); if (!e.target.value) { setName(""); setWa(""); } }}>
          <option value="">Outra pessoa (digitar nome)</option>
          {students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select></label>}
        <div className="pp-row">
          <label>Nome<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: Maria Souza" /></label>
          <label>WhatsApp (opcional)<input inputMode="tel" maxLength={20} value={wa} onChange={e => setWa(e.target.value)} placeholder="(85) 99999-0000" /></label>
        </div>
        <div className="pp-an-extra">
          <span className="pp-an-label">Perguntas extras <small>(opcional, até 5)</small></span>
          {extra.length > 0 && <ol>{extra.map((q, i) => <li key={i}><span>{q}</span><button type="button" aria-label="Remover pergunta" onClick={() => setExtra(extra.filter((_, k) => k !== i))}><X size={14} aria-hidden /></button></li>)}</ol>}
          {extra.length < 5 && <div className="pp-an-add">
            <input maxLength={200} value={newQ} onChange={e => setNewQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addQ(); } }} placeholder="Ex.: Tem alguma data importante?" aria-label="Nova pergunta extra" />
            <button type="button" className="pp-btn ghost sm" onClick={addQ}><Plus size={16} aria-hidden />Adicionar</button>
          </div>}
        </div>
        {err && <p className="pp-error" role="alert">{err}</p>}
        <button className="pp-btn big" disabled={busy}>{busy ? "Criando…" : "Criar link da anamnese"}</button>
      </form>

      <section className="pp-card">
        <div className="pp-card-head"><h2>Anamneses</h2><span className="pp-muted">{answered} de {(list || []).length} respondidas</span></div>
        <div className="pp-chips" role="group" aria-label="Filtrar">
          {(["all", "sent", "answered"] as const).map(f => <button key={f} type="button" className={filter === f ? "sel" : ""} onClick={() => setFilter(f)}>{f === "all" ? "Todas" : f === "sent" ? "Aguardando" : "Respondidas"}</button>)}
        </div>
        {!list ? <p className="pp-muted">Carregando…</p> : shown.length === 0 ? <p className="pp-muted">{list.length ? "Nenhuma nesse filtro." : "Você ainda não mandou nenhuma anamnese."}</p> :
          <ul className="pp-an-list">{shown.map(i => {
            const alerts = parqAlerts(i.answers);
            return <li key={i.id} className={justCreated === i.id ? "new" : ""}>
              <div className="pp-an-row">
                <div><b>{i.student_name}</b><small>Enviada em {date(i.created_at)}{i.answered_at ? ` · respondida em ${date(i.answered_at)}` : ""}</small></div>
                {i.status === "answered" ? <em className={"pp-badge " + (alerts.length ? "bad" : "ok")}>{alerts.length ? "PAR-Q com “Sim”" : "Respondida"}</em> : <em className="pp-badge warn">Aguardando</em>}
              </div>
              <div className="pp-an-btns">
                {i.status === "sent" && <>
                  <a className="pp-btn sm pp-wa-btn" href={`https://wa.me/${i.student_whatsapp ?? ""}?text=${encodeURIComponent(`${waText(i)} ${link(i.token)}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} aria-hidden />Enviar no WhatsApp</a>
                  <CopyLink text={link(i.token)} />
                </>}
                {i.status === "answered" && <button type="button" className="pp-btn sm" onClick={() => setOpen(open === i.id ? null : i.id)}>{open === i.id ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}{open === i.id ? "Fechar" : "Ver respostas"}</button>}
                {i.student_link_id && <Link className="pp-btn ghost sm" href={`/personal/aluno/${i.student_link_id}`}>Ficha do aluno</Link>}
                <button type="button" className="pp-btn ghost sm pp-danger" onClick={() => remove(i)}><Trash2 size={16} aria-hidden />Apagar</button>
              </div>
              {open === i.id && i.answers && <AnswersView item={i} />}
            </li>;
          })}</ul>}
      </section>
    </>}
  </div>;
}

function CopyLink({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" className="pp-btn ghost sm" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 2000); } catch { /* sem permissão */ } }}>{ok ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{ok ? "Copiado" : "Copiar link"}</button>;
}

export function AnswersView({ item }: { item: Item }) {
  const a = item.answers || {};
  const alerts = parqAlerts(a);
  const imc = bmi(a);
  const show = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(", ") : v) || "—";
  return <div className="pp-an-answers">
    {alerts.length > 0 && <div className="pp-an-alert" role="note"><AlertTriangle size={18} aria-hidden /><div><b>Peça liberação médica antes de começar.</b><span>Respondeu “Sim” em {alerts.length} pergunta{alerts.length > 1 ? "s" : ""} do PAR-Q:</span><ul>{alerts.map(q => <li key={q.id}>{q.label}</li>)}</ul></div></div>}
    <div className="pp-an-kpis">
      <div><small>Idade</small><b>{show(a.idade)} anos</b></div>
      <div><small>Peso</small><b>{show(a.peso)} kg</b></div>
      <div><small>Altura</small><b>{show(a.altura)} cm</b></div>
      <div><small>IMC</small><b>{imc ?? "—"}</b></div>
    </div>
    {SECTIONS.filter(s => s !== "Sobre você").map(s => <div key={s} className="pp-an-sec"><h3>{s}</h3><dl>{QUESTIONS.filter(q => q.section === s).map(q => <div key={q.id} className={a[q.id] === "Sim" && q.section === "Saúde (PAR-Q)" ? "flag" : ""}><dt>{q.label}</dt><dd>{show(a[q.id])}</dd></div>)}</dl></div>)}
    {(item.extra_questions || []).length > 0 && <div className="pp-an-sec"><h3>Suas perguntas</h3><dl>{(item.extra_questions || []).map((q, i) => <div key={i}><dt>{q}</dt><dd>{show(a[`extra_${i}`])}</dd></div>)}</dl></div>}
    <button type="button" className="pp-btn ghost sm pp-an-print" onClick={() => { document.body.dataset.printAnamnese = item.id; window.print(); delete document.body.dataset.printAnamnese; }}><Printer size={16} aria-hidden />Imprimir ou salvar PDF</button>
  </div>;
}
