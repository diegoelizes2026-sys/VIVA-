"use client";
import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronUp, Copy, MessageCircle, Plus, Printer, Trash2, X } from "lucide-react";
import { QUESTIONS, SECTIONS, bmi, parqAlerts, type Answers } from "@/lib/anamnese";

type Item = { id: string; token: string; student_name: string; student_whatsapp: string | null; extra_questions: string[] | null; status: "sent" | "answered"; answers: Answers | null; created_at: string; answered_at: string | null };
const date = (s: string) => new Date(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

/** Área do Personal › Anamnese: cria o link, manda ao aluno e mostra as respostas. */
export default function PartnerAnamnese({ approved, personalName }: { approved: boolean; personalName: string }) {
  const [list, setList] = useState<Item[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [name, setName] = useState(""); const [wa, setWa] = useState("");
  const [extra, setExtra] = useState<string[]>([]); const [newQ, setNewQ] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [filter, setFilter] = useState<"all" | "sent" | "answered">("all");
  useEffect(() => { setOrigin(window.location.origin); }, []);

  const load = () => fetch("/api/partners/anamneses", { cache: "no-store" }).then(r => r.json()).then(d => { setList(d.list || []); setUnavailable(Boolean(d.unavailable)); }).catch(() => setList([]));
  useEffect(() => { load(); }, []);

  const link = (t: string) => `${origin}/anamnese/${t}`;
  const waLink = (i: Item) => {
    const first = i.student_name.split(" ")[0];
    const text = `Oi, ${first}! Aqui é ${personalName}. Para montar seu treino com segurança, preciso que você responda esta anamnese (leva uns 5 minutos): ${link(i.token)}`;
    return `https://wa.me/${i.student_whatsapp ?? ""}?text=${encodeURIComponent(text)}`;
  };

  async function create(e: FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const pending = newQ.trim() ? [...extra, newQ.trim()].slice(0, 5) : extra;
    const r = await fetch("/api/partners/anamneses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ student_name: name, whatsapp: wa, extra: pending }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(j.error || "Não consegui criar."); return; }
    setName(""); setWa(""); setExtra([]); setNewQ(""); await load();
  }
  async function remove(i: Item) {
    if (!confirm(`Apagar a anamnese de ${i.student_name}? As respostas serão apagadas de vez.`)) return;
    const r = await fetch(`/api/partners/anamneses?id=${i.id}`, { method: "DELETE" });
    if (r.ok) load();
  }

  if (!approved) return <section className="pa-panel"><h2>Anamnese</h2><p className="pa-muted">A anamnese fica liberada quando seu cadastro de personal for aprovado. Assim o aluno vê seu nome e seu CREF verificado no formulário.</p></section>;
  if (unavailable) return <p className="pa-muted">A anamnese estará disponível em instantes. Tente de novo mais tarde.</p>;
  const shown = (list || []).filter(i => filter === "all" || i.status === filter);
  const answered = (list || []).filter(i => i.status === "answered").length;

  return <div className="pa-stack">
    <form className="pa-panel pa-form" onSubmit={create}>
      <h2>Nova anamnese</h2>
      <p className="pa-muted">O aluno recebe um link, responde pelo celular (sem criar conta) e as respostas aparecem aqui. Inclui o PAR-Q, histórico de saúde, hábitos e rotina.</p>
      <div className="pa-row">
        <label>Nome do aluno<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: Maria Souza" /></label>
        <label>WhatsApp do aluno (opcional)<input inputMode="tel" maxLength={20} value={wa} onChange={e => setWa(e.target.value)} placeholder="(85) 99999-0000" /></label>
      </div>
      <fieldset className="pa-fs">
        <legend>Perguntas extras <small>(opcional, até 5)</small></legend>
        {extra.length > 0 && <ol className="pa-qlist">{extra.map((q, i) => <li key={i}><span>{q}</span><button type="button" aria-label="Remover pergunta" onClick={() => setExtra(extra.filter((_, k) => k !== i))}><X size={14} aria-hidden /></button></li>)}</ol>}
        {extra.length < 5 && <div className="pa-add">
          <input maxLength={200} value={newQ} onChange={e => setNewQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (newQ.trim()) { setExtra([...extra, newQ.trim()]); setNewQ(""); } } }} placeholder="Ex.: Tem algum evento ou data importante?" aria-label="Nova pergunta extra" />
          <button type="button" className="pa-mini" onClick={() => { if (newQ.trim()) { setExtra([...extra, newQ.trim()]); setNewQ(""); } }}><Plus size={14} aria-hidden /> Adicionar</button>
        </div>}
      </fieldset>
      {err && <p className="pa-error" role="alert">{err}</p>}
      <button className="pa-btn" disabled={busy}>{busy ? "Criando…" : "Criar link da anamnese"}</button>
    </form>

    <section className="pa-panel">
      <div className="pa-panel-head"><h2>Minhas anamneses</h2><span className="pa-muted">{answered} respondida{answered === 1 ? "" : "s"} de {(list || []).length}</span></div>
      <div className="pa-filter" role="group" aria-label="Filtrar">
        {(["all", "sent", "answered"] as const).map(f => <button key={f} type="button" className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f === "all" ? "Todas" : f === "sent" ? "Aguardando" : "Respondidas"}</button>)}
      </div>
      {!list ? <p className="pa-muted">Carregando…</p> : shown.length === 0 ? <p className="pa-muted">{list.length ? "Nenhuma nesse filtro." : "Você ainda não criou nenhuma anamnese."}</p> :
        <ul className="pa-alist">{shown.map(i => {
          const alerts = parqAlerts(i.answers);
          return <li key={i.id} className="pa-aitem">
            <div className="pa-arow">
              <div className="pa-awho"><b>{i.student_name}</b><small>Criada em {date(i.created_at)}{i.answered_at ? ` · respondida em ${date(i.answered_at)}` : ""}</small></div>
              {i.status === "answered" ? <span className={`pa-badge ${alerts.length ? "warn" : "ok"}`}>{alerts.length ? <><AlertTriangle size={13} aria-hidden /> PAR-Q com “Sim”</> : <><Check size={13} aria-hidden /> Respondida</>}</span> : <span className="pa-badge">Aguardando</span>}
            </div>
            <div className="pa-abtns">
              {i.status === "sent" && <>
                <a className="pa-mini wa" href={waLink(i)} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} aria-hidden /> Enviar no WhatsApp</a>
                <CopyLink text={link(i.token)} />
              </>}
              {i.status === "answered" && <button type="button" className="pa-mini" onClick={() => setOpen(open === i.id ? null : i.id)}>{open === i.id ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />} {open === i.id ? "Fechar" : "Ver respostas"}</button>}
              <button type="button" className="pa-mini ghost" onClick={() => remove(i)}><Trash2 size={14} aria-hidden /> Apagar</button>
            </div>
            {open === i.id && i.answers && <AnswersView item={i} />}
          </li>;
        })}</ul>}
    </section>
  </div>;
}

function CopyLink({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" className="pa-mini ghost2" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 2000); } catch { /* sem permissão */ } }}>{ok ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {ok ? "Copiado" : "Copiar link"}</button>;
}

function AnswersView({ item }: { item: Item }) {
  const a = item.answers || {};
  const alerts = parqAlerts(a);
  const imc = bmi(a);
  const show = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(", ") : v) || "—";
  return <div className="pa-answers" id={`anamnese-${item.id}`}>
    {alerts.length > 0 && <div className="pa-alert" role="note"><AlertTriangle size={18} aria-hidden /><div><b>Peça liberação médica antes de começar.</b><span>O aluno respondeu “Sim” em {alerts.length} pergunta{alerts.length > 1 ? "s" : ""} do PAR-Q:</span><ul>{alerts.map(q => <li key={q.id}>{q.label}</li>)}</ul></div></div>}
    <div className="pa-kpis">
      <div><small>Idade</small><b>{show(a.idade)} anos</b></div>
      <div><small>Peso</small><b>{show(a.peso)} kg</b></div>
      <div><small>Altura</small><b>{show(a.altura)} cm</b></div>
      <div><small>IMC</small><b>{imc ?? "—"}</b></div>
    </div>
    {SECTIONS.filter(s => s !== "Sobre você").map(s => <div key={s} className="pa-asec"><h3>{s}</h3><dl>{QUESTIONS.filter(q => q.section === s).map(q => <div key={q.id} className={a[q.id] === "Sim" && q.section === "Saúde (PAR-Q)" ? "flag" : ""}><dt>{q.label}</dt><dd>{show(a[q.id])}</dd></div>)}</dl></div>)}
    {(item.extra_questions || []).length > 0 && <div className="pa-asec"><h3>Suas perguntas</h3><dl>{(item.extra_questions || []).map((q, i) => <div key={i}><dt>{q}</dt><dd>{show(a[`extra_${i}`])}</dd></div>)}</dl></div>}
    <button type="button" className="pa-mini ghost2" onClick={() => { document.body.dataset.printAnamnese = item.id; window.print(); delete document.body.dataset.printAnamnese; }}><Printer size={14} aria-hidden /> Imprimir ou salvar PDF</button>
  </div>;
}
