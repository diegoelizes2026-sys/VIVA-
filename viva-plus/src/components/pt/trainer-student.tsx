"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, Dumbbell, History, Link2, Pencil, Plus, Ruler, StickyNote, Trash2, UserRound, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addDays, agoLabel, brlCents, engagement, fmtDate, followTime, inviteUrl, levelLabel, studentSituation, parseBrl, todayISO, waLink, type PtFeedback, type PtPayment, type PtStudent } from "@/lib/personal-panel";
import Assessments from "@/components/pt/assessments";
import StudentAnamnese from "@/components/pt/student-anamnese";
import StudentFiles from "@/components/pt/student-files";
import PtChat from "@/components/pt/pt-chat";
import LoadProgress from "@/components/pt/load-progress";
import AccessRequests from "@/components/pt/access-requests";
import StudentAvatar from "@/components/pt/student-avatar";
import { FeedbackItem } from "@/components/pt/feedback";
import { TrainerWeeklyCheckins } from "@/components/pt/weekly-checkin";
import { useAppPaid } from "@/components/pt/online-payments";
import { StudentNextSessions } from "@/components/pt/agenda";
import RoutineEditor from "@/components/pt/routine-editor";
import StudentForm from "@/components/pt/student-form";
import { MonthCalendar, ShareLink, Sheet, WeekStrip } from "@/components/pt/pt-ui";
import WhatsAppIcon from "@/components/whatsapp-icon";

type Tab = "inicio" | "mensagens" | "treinos" | "avaliacoes" | "anamnese" | "financeiro" | "documentos" | "opcoes";
const TABS: [Tab, string][] = [["inicio", "Início"], ["mensagens", "Mensagens"], ["treinos", "Treinos"], ["avaliacoes", "Avaliações"], ["anamnese", "Anamnese"], ["financeiro", "Financeiro"], ["documentos", "Documentos"], ["opcoes", "Opções"]];

/** Ficha do aluno no Painel do Personal. */
export default function TrainerStudent({ id, initialTab }: { id: string; initialTab?: string }) {
  const sb = useMemo(() => createClient(), []);
  const router = useRouter();
  const [s, setS] = useState<PtStudent | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>((TABS.some(([t]) => t === initialTab) ? initialTab : "inicio") as Tab);
  const [lateCount, setLateCount] = useState(0);
  const [checkins, setCheckins] = useState<PtFeedback[]>([]);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    sb.from("viva_pt_students").select("*").eq("id", id).maybeSingle().then(({ data }) => setS((data as PtStudent) ?? null));
    // Inadimplência é automática: mensalidades vencidas e não pagas.
    sb.from("viva_pt_payments").select("id", { count: "exact", head: true }).eq("student_link_id", id).is("paid_on", null).lt("due_on", todayISO()).then(({ count }) => setLateCount(count ?? 0));
    sb.from("viva_pt_checkins").select("*").eq("student_link_id", id).gte("done_on", addDays(todayISO(), -400)).order("done_on", { ascending: false }).then(({ data }) => setCheckins((data ?? []) as PtFeedback[]));
  }, [sb, id]);

  // Faixa de abas com rolagem no celular: mantém a aba aberta visível.
  useEffect(() => { document.querySelector(".pp-tabs.many .sel")?.scrollIntoView({ inline: "center", block: "nearest" }); }, [tab, s]);

  if (s === undefined) return <p className="pp-muted pp-loading">Carregando aluno…</p>;
  if (s === null) return <div className="pp-empty"><b>Aluno não encontrado</b><Link className="pp-btn" href="/personal">Voltar aos alunos</Link></div>;
  const student = s;

  async function update(patch: Partial<PtStudent>) {
    const { data, error } = await sb.from("viva_pt_students").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", student.id).select("*").single();
    if (error) { console.error("VIVA pt student update", error); alert(error.message.includes("student_limit") ? "Você chegou ao limite de alunos ativos. Inative outro aluno ou libere +10 alunos no painel." : "Não consegui salvar. Tente de novo."); return false; }
    setS(data as PtStudent); return true;
  }
  async function remove() {
    if (!confirm(`Excluir ${student.name}? Os treinos, a frequência e as cobranças dele também serão apagados.`)) return;
    const { error } = await sb.from("viva_pt_students").delete().eq("id", student.id);
    if (error) { alert("Não consegui excluir. Tente de novo."); return; }
    router.replace("/personal");
  }

  return <div className="pp-stack">
    <Link href="/personal" className="pp-back"><ChevronLeft size={18} />Seus alunos</Link>
    <header className="pp-student-head">
      <StudentAvatar name={student.name} path={student.photo_path} size="lg" />
      <div><h1>{student.name}</h1><p>{student.is_demo ? "Aluna de exemplo (fictícia) · " : ""}{student.status === "inactive" ? "Inativo" : student.student_id ? "Acesso autorizado" : student.pending_student_id ? "Pediu acesso" : "Ainda não entrou pelo link"}{student.goal ? ` · ${student.goal}` : ""}{student.level ? ` · ${levelLabel(student.level)}` : ""}</p>
        <div className="pp-student-tags">{(() => { const sit = studentSituation(student, lateCount); return <em className={"pp-badge " + sit.tone}>{sit.label}</em>; })()}{followTime(student) && <small>{followTime(student)}</small>}</div></div>
      {student.whatsapp && <a className="pp-wa lg" href={waLink(student.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label="Conversar no WhatsApp"><WhatsAppIcon size={22} /></a>}
    </header>
    <AccessRequests students={[student]} only={student.id} onChange={c => (c.deleted ? router.replace("/personal") : setS(c.row))} />
    <nav className="pp-tabs many" role="tablist">
      {TABS.map(([t, l]) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "sel" : ""} onClick={() => setTab(t)}>{l}</button>)}
    </nav>
    {tab === "inicio" && <Overview student={student} checkins={checkins} setCheckins={setCheckins} onTab={setTab} onNotes={notes => update({ notes })} onEdit={() => setEditing(true)} />}
    {tab === "mensagens" && (student.student_id ? <PtChat linkId={student.id} as="trainer" otherName={student.name} /> : <section className="pp-card"><h2>Mensagens</h2><p className="pp-muted">{student.name.split(" ")[0]} ainda não entrou no app pelo seu link. Quando entrar, vocês conversam por aqui e ele recebe aviso no celular.</p></section>)}
    {tab === "treinos" && <RoutineEditor student={student} />}
    {tab === "avaliacoes" && <><Assessments linkId={student.id} editable /><LoadProgress linkId={student.id} forStudent={false} /></>}
    {tab === "anamnese" && <StudentAnamnese student={student} />}
    {tab === "financeiro" && <Finance student={student} />}
    {tab === "documentos" && <StudentFiles linkId={student.id} trainer />}
    {tab === "opcoes" && <div className="pp-stack">
      <section className="pp-card pp-menu">
        {student.whatsapp && <a href={waLink(student.whatsapp)} target="_blank" rel="noopener noreferrer"><span className="wa"><WhatsAppIcon /></span>Conversar no WhatsApp</a>}
        <button type="button" onClick={() => setEditing(true)}><span><Pencil size={18} /></span>Editar informações do aluno</button>
      </section>
      <section className="pp-card">
        <h2><Link2 size={18} aria-hidden /> Link de acesso do aluno</h2>
        <p className="pp-muted">{student.student_id ? "Acesso autorizado: o aluno vê você e os treinos na área Saúde da VIVA." : "Mande este link para o aluno. Ele cria a conta grátis e pede acesso; você autoriza e ele passa a ver os treinos."}</p>
        <ShareLink url={inviteUrl(student.invite_code)} text={`Oi, ${student.name.split(" ")[0]}! Seus treinos ficam na VIVA+. Entre por este link:`} whatsapp={student.whatsapp} />
      </section>
      {student.experimental_until && <section className="pp-card">
        <h2>Período experimental</h2>
        <p className="pp-muted">{student.experimental_until >= todayISO() ? `Experimental até ${fmtDate(student.experimental_until)}.` : `O período experimental acabou em ${fmtDate(student.experimental_until)}.`} Quando o aluno fechar o plano, efetive para tirar o selo.</p>
        <button type="button" className="pp-btn" onClick={() => update({ experimental_until: null })}>Efetivar aluno</button>
      </section>}
      {student.student_id && <section className="pp-card">
        <h2>Check-in semanal</h2>
        <p className="pp-muted">Toda sexta à noite o aluno recebe um lembrete para contar como foi a semana (satisfação, disposição, dificuldade e o que atrapalhou).</p>
        <label className="pp-check"><input type="checkbox" checked={student.weekly_checkin !== false} onChange={e => update({ weekly_checkin: e.target.checked })} /> Pedir check-in semanal para {student.name.split(" ")[0]}</label>
      </section>}
      <section className="pp-card pp-danger-zone">
        <button type="button" className="pp-btn" onClick={() => update({ status: student.status === "active" ? "inactive" : "active" })}>{student.status === "active" ? "Inativar aluno" : "Reativar aluno"}</button>
        <small className="pp-muted">{student.status === "active" ? "Aluno inativo deixa de ver os treinos e sai das suas contas de retenção." : "O aluno volta a ver os treinos."}</small>
        <button type="button" className="pp-text-danger" onClick={remove}><Trash2 size={16} />Excluir aluno</button>
      </section>
    </div>}
    {editing && <Sheet full title="Editar aluno" onClose={() => setEditing(false)}><StudentForm student={student} onSaved={x => { setS(x); setEditing(false); }} /></Sheet>}
  </div>;
}

function Overview({ student, checkins, setCheckins, onTab, onNotes, onEdit }: { student: PtStudent; checkins: PtFeedback[]; setCheckins: (f: (l: PtFeedback[]) => PtFeedback[]) => void; onTab: (t: Tab) => void; onNotes: (n: string | null) => Promise<boolean>; onEdit: () => void }) {
  const sb = useMemo(() => createClient(), []);
  const days = useMemo(() => new Set(checkins.map(c => c.done_on)), [checkins]);
  const e = engagement(checkins);
  const [notes, setNotes] = useState(student.notes ?? ""); const [saved, setSaved] = useState(false);
  const today = todayISO();

  // Presença marcada pelo personal (treino presencial). Tocar num dia já marcado pelo personal desmarca.
  async function toggle(iso: string) {
    const mine = checkins.filter(c => c.done_on === iso && c.source === "personal");
    if (mine.length) {
      const { error } = await sb.from("viva_pt_checkins").delete().in("id", mine.map(c => c.id));
      if (!error) setCheckins(l => l.filter(c => !mine.some(m => m.id === c.id)));
      return;
    }
    if (days.has(iso)) return; // o aluno já marcou esse dia pelo app
    const { data: { user } } = await sb.auth.getUser();
    const { data, error } = await sb.from("viva_pt_checkins").insert({ trainer_id: user?.id, student_link_id: student.id, done_on: iso, source: "personal", workout_name: "Treino presencial" }).select("*").single();
    if (error) { console.error("VIVA pt checkin", error); alert("Não consegui marcar. Tente de novo."); return; }
    setCheckins(l => [data as PtFeedback, ...l].sort((a, b) => b.done_on.localeCompare(a.done_on)));
  }
  async function saveNotes() {
    if ((student.notes ?? "") === notes) return;
    if (await onNotes(notes.trim() || null)) { setSaved(true); setTimeout(() => setSaved(false), 2000); }
  }

  return <div className="pp-stack">
    <section className="pp-card pp-quick">
      <button type="button" onClick={() => onTab("treinos")}><Dumbbell size={20} aria-hidden />Treinos</button>
      <button type="button" onClick={() => onTab("avaliacoes")}><Ruler size={20} aria-hidden />Avaliações</button>
      <button type="button" onClick={() => onTab("financeiro")}><Wallet size={20} aria-hidden />Financeiro</button>
      <button type="button" onClick={() => onTab("opcoes")}><UserRound size={20} aria-hidden />Opções</button>
    </section>
    <StudentProfile student={student} onEdit={onEdit} />
    <section className="pp-card">
      <h2>Frequência de treinos</h2>
      <WeekStrip days={days} />
      <button type="button" className={"pp-btn " + (days.has(today) ? "ghost" : "")} onClick={() => toggle(today)}>{days.has(today) ? <><Check size={18} />Treinou hoje</> : "Marcar treino presencial de hoje"}</button>
    </section>
    <section className="pp-card">
      <div className="pp-card-head"><h2>Engajamento do aluno</h2><em className={"pp-badge " + e.tone}>{e.label}</em></div>
      <div className="pp-summary"><div><span>Último treino</span><b>{agoLabel(e.lastDaysAgo)}</b></div><div><span>Frequência média</span><b>{e.perWeek.toLocaleString("pt-BR")}x por semana</b></div></div>
      {!student.student_id && <p className="pp-note">{student.pending_student_id ? "O aluno pediu acesso: autorize no topo da página." : "O aluno ainda não entrou pelo link."} Enquanto isso, você pode marcar os treinos presenciais no calendário.</p>}
    </section>
    <section className="pp-card">
      <h2>Calendário</h2>
      <MonthCalendar days={days} onToggle={toggle} />
      <small className="pp-muted">Toque num dia para marcar ou desmarcar um treino presencial.</small>
    </section>
    <section className="pp-card">
      <h2><History size={18} aria-hidden /> Últimos treinos e feedbacks</h2>
      {checkins.length ? <ul className="pp-fbs">{checkins.slice(0, 10).map(c => <FeedbackItem key={c.id} item={c} canReply onChange={x => setCheckins(l => l.map(y => (y.id === x.id ? x : y)))} />)}</ul> : <p className="pp-muted">Nenhum treino registrado ainda.</p>}
    </section>
    <StudentNextSessions linkId={student.id} />
    {student.student_id && <TrainerWeeklyCheckins linkId={student.id} enabled={student.weekly_checkin !== false} />}
    <section className="pp-card">
      <h2><StickyNote size={18} aria-hidden /> Anotações</h2>
      <textarea className="pp-notes" maxLength={5000} value={notes} onChange={ev => setNotes(ev.target.value)} onBlur={saveNotes} placeholder="Digite suas anotações aqui… (lesões, preferências, evolução). Só você vê." />
      <small className="pp-muted">{saved ? "Anotações salvas." : "Salva automaticamente quando você sai do campo."}</small>
    </section>
  </div>;
}

function Finance({ student }: { student: PtStudent }) {
  const sb = useMemo(() => createClient(), []);
  const [list, setList] = useState<PtPayment[] | null>(null);
  const [adding, setAdding] = useState(false);
  const today = todayISO();
  const appPaid = useAppPaid(student.id);
  useEffect(() => { sb.from("viva_pt_payments").select("*").eq("student_link_id", student.id).order("due_on", { ascending: false }).then(({ data }) => setList((data ?? []) as PtPayment[])); }, [sb, student.id]);
  if (!list) return <p className="pp-muted">Carregando…</p>;
  const month = today.slice(0, 7); const year = today.slice(0, 4);
  const paidMonth = list.filter(p => p.paid_on?.startsWith(month)).reduce((t, p) => t + p.amount_cents, 0);
  const open = list.filter(p => !p.paid_on).reduce((t, p) => t + p.amount_cents, 0);
  const paidYear = list.filter(p => p.paid_on?.startsWith(year)).reduce((t, p) => t + p.amount_cents, 0);

  async function togglePaid(p: PtPayment) {
    const paid_on = p.paid_on ? null : today;
    const { error } = await sb.from("viva_pt_payments").update({ paid_on }).eq("id", p.id);
    if (!error) setList(l => (l ?? []).map(x => (x.id === p.id ? { ...x, paid_on } : x)));
  }
  async function remove(p: PtPayment) {
    if (!confirm("Excluir esta cobrança?")) return;
    const { error } = await sb.from("viva_pt_payments").delete().eq("id", p.id);
    if (!error) setList(l => (l ?? []).filter(x => x.id !== p.id));
  }

  return <div className="pp-stack">
    <section className="pp-money">
      <div className="ok"><span>Recebido este mês</span><b>{brlCents(paidMonth)}</b></div>
      <div className="bad"><span>Em aberto</span><b>{brlCents(open)}</b></div>
      <div className="ok"><span>Recebido em {year}</span><b>{brlCents(paidYear)}</b></div>
    </section>
    <button type="button" className="pp-btn" onClick={() => setAdding(true)}><Plus size={18} />Nova cobrança</button>
    {!student.monthly_fee_cents && <p className="pp-note">Dica: cadastre a mensalidade em Opções → Editar informações para preencher o valor automaticamente.</p>}
    <section className="pp-card">
      <h2>Cobranças</h2>
      {list.length ? <ul className="pp-payments">{list.map(p => { const late = !p.paid_on && p.due_on < today; return <li key={p.id} className={p.paid_on ? "paid" : late ? "late" : ""}>
        <div><b>{brlCents(p.amount_cents)}</b><span>{p.description || "Mensalidade"} · vence {fmtDate(p.due_on)}</span><em>{p.paid_on ? `Pago em ${fmtDate(p.paid_on)}${appPaid.has(p.id) ? " · pelo app" : ""}` : late ? "Atrasado" : "Em aberto"}</em></div>
        <div className="pp-pay-actions">
          {!p.paid_on && student.whatsapp && <a href={waLink(student.whatsapp, `Oi, ${student.name.split(" ")[0]}! Passando para lembrar da mensalidade de ${brlCents(p.amount_cents)} com vencimento em ${fmtDate(p.due_on)}. Obrigado!`)} target="_blank" rel="noopener noreferrer" aria-label="Lembrar no WhatsApp" className="pp-wa"><WhatsAppIcon size={18} /></a>}
          <button type="button" className={"pp-btn sm " + (p.paid_on ? "ghost" : "")} onClick={() => togglePaid(p)}>{p.paid_on ? "Desfazer" : "Recebi"}</button>
          <button type="button" className="pp-icon-btn danger" onClick={() => remove(p)} aria-label="Excluir cobrança"><Trash2 size={16} /></button>
        </div>
      </li>; })}</ul> : <p className="pp-muted">Nenhuma cobrança ainda.</p>}
    </section>
    {adding && <PaymentForm student={student} onClose={() => setAdding(false)} onSaved={p => { setList(l => [p, ...(l ?? [])].sort((a, b) => b.due_on.localeCompare(a.due_on))); setAdding(false); }} />}
  </div>;
}

function PaymentForm({ student, onClose, onSaved }: { student: PtStudent; onClose: () => void; onSaved: (p: PtPayment) => void }) {
  const today = todayISO();
  const dueDefault = (() => { if (!student.due_day) return today; const [y, m] = today.split("-").map(Number); const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return `${today.slice(0, 7)}-${String(Math.min(student.due_day, last)).padStart(2, "0")}`; })();
  const [f, setF] = useState({ amount: student.monthly_fee_cents ? String(student.monthly_fee_cents / 100).replace(".", ",") : "", due: dueDefault, desc: "Mensalidade", paid: false });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    const cents = parseBrl(f.amount); if (!cents) { setErr("Digite o valor."); return; }
    if (!f.due) { setErr("Escolha o vencimento."); return; }
    setBusy(true);
    const sb = createClient(); const { data: { user } } = await sb.auth.getUser();
    const { data, error } = await sb.from("viva_pt_payments").insert({ trainer_id: user?.id, student_link_id: student.id, amount_cents: cents, due_on: f.due, description: f.desc.trim() || null, paid_on: f.paid ? today : null }).select("*").single();
    setBusy(false);
    if (error || !data) { setErr("Não consegui salvar. Tente de novo."); return; }
    onSaved(data as PtPayment);
  }
  return <Sheet title="Nova cobrança" onClose={onClose}>
    <form className="pp-form" onSubmit={submit}>
      <div className="pp-row"><label>Valor (R$)<input autoFocus inputMode="decimal" maxLength={12} value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} placeholder="250" /></label>
        <label>Vencimento<input type="date" value={f.due} onChange={e => setF({ ...f, due: e.target.value })} /></label></div>
      <label>Descrição<input maxLength={80} value={f.desc} onChange={e => setF({ ...f, desc: e.target.value })} placeholder="Mensalidade" /></label>
      <label className="pp-check"><input type="checkbox" checked={f.paid} onChange={e => setF({ ...f, paid: e.target.checked })} /> Já recebi este valor</label>
      {err && <p className="pp-error" role="alert">{err}</p>}
      <button className="pp-btn" disabled={busy}>{busy ? "Salvando…" : "Salvar cobrança"}</button>
    </form>
  </Sheet>;
}

/** Ficha do aluno: dados do cadastro e anamnese (restrições em destaque). */
function StudentProfile({ student: s, onEdit }: { student: PtStudent; onEdit: () => void }) {
  const years = s.birth_date ? (() => { const b = new Date(s.birth_date + "T12:00:00"), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; })() : null;
  const items: [string, string][] = [
    ["Idade", years != null ? `${years} anos` : "—"], ["Sexo", s.sex ? s.sex[0].toUpperCase() + s.sex.slice(1) : "—"],
    ["Altura", s.height_cm ? `${(s.height_cm / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} m` : "—"], ["Treinos/semana", s.weekly_days ? `${s.weekly_days}x` : "—"],
    ["Objetivo", s.goal || "—"], ["Desde", s.start_on ? new Date(s.start_on + "T12:00:00").toLocaleDateString("pt-BR") : "—"],
  ];
  const empty = !s.birth_date && !s.sex && !s.height_cm && !s.weekly_days && !s.health_notes && !s.start_on;
  return <section className="pp-card pp-profile">
    <div className="pp-card-head"><h2>Ficha do aluno</h2><button type="button" className="pp-link" onClick={onEdit}>{empty ? "Completar" : "Editar"}</button></div>
    <dl className="pp-profile-grid">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {s.health_notes ? <div className="pp-health"><b>Atenção: restrições e saúde</b><p>{s.health_notes}</p></div>
      : <p className="pp-muted">{empty ? "Complete a ficha (idade, altura, frequência e restrições) para montar treinos mais seguros." : "Nenhuma restrição de saúde informada."}</p>}
    {!s.is_demo && <Link className="pp-link" href={`/personal/anamneses?aluno=${s.id}`}>Mandar anamnese completa (PAR-Q) para o aluno responder no celular →</Link>}
  </section>;
}
