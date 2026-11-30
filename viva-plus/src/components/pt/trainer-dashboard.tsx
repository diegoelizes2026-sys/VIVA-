"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search, TrendingUp, UserPlus, Users, Wallet, Dumbbell, MessageSquareText, Video, Link2, Sparkles, Send, ClipboardList, LineChart } from "lucide-react";
import { useRouter } from "next/navigation";
import AccessRequests from "@/components/pt/access-requests";
import StudentAvatar from "@/components/pt/student-avatar";
import CheckoutActions from "@/app/(app)/planos/checkout-actions";
import { createClient } from "@/lib/supabase/client";
import { addDays, agoLabel, brlCents, engagement, inviteUrl, todayISO, weekStart, type PtCheckin, type PtFeedback, type PtStudent } from "@/lib/personal-panel";
import { FeedbackItem } from "@/components/pt/feedback";
import StudentForm from "@/components/pt/student-form";
import { ShareLink, Sheet } from "@/components/pt/pt-ui";
import WhatsAppIcon from "@/components/whatsapp-icon";

type Filter = "active" | "inactive" | "risk" | "pending";

/** Início do Painel do Personal: números do dia, alunos e convite. */
export default function TrainerDashboard({ trainerName }: { trainerName: string }) {
  const [students, setStudents] = useState<PtStudent[] | null>(null);
  const [checkins, setCheckins] = useState<Pick<PtCheckin, "student_link_id" | "done_on">[]>([]);
  const [open, setOpen] = useState(0);
  const [q, setQ] = useState(""); const [filter, setFilter] = useState<Filter>("active");
  const [adding, setAdding] = useState(false); const [created, setCreated] = useState<PtStudent | null>(null);
  const [err, setErr] = useState("");
  const [feedbacks, setFeedbacks] = useState<PtFeedback[]>([]);
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const [refCode, setRefCode] = useState<string | null>(null);
  const [cap, setCap] = useState<{ used: number; limit: number } | null>(null);
  const [extraPrice, setExtraPrice] = useState(19.9);
  const [upgrade, setUpgrade] = useState(false);
  const loadCap = () => { const sb = createClient(); sb.rpc("viva_pt_my_capacity").then(({ data }) => data && setCap(data as { used: number; limit: number })); };

  useEffect(() => {
    const supabase = createClient();
    const since = addDays(todayISO(), -90);
    loadCap();
    supabase.from("viva_plans").select("monthly_price_brl").eq("id", "personal_extra").maybeSingle().then(({ data }) => data && setExtraPrice(Number(data.monthly_price_brl)));
    supabase.rpc("viva_pt_my_join_code").then(({ data }) => setJoinCode(typeof data === "string" ? data : null));
    fetch("/api/referral").then(r => (r.ok ? r.json() : null)).then(d => setRefCode(typeof d?.code === "string" ? d.code : null)).catch(() => null);
    Promise.all([
      supabase.from("viva_pt_students").select("*").order("name"),
      supabase.from("viva_pt_checkins").select("student_link_id,done_on").gte("done_on", since).limit(5000),
      supabase.from("viva_pt_payments").select("amount_cents").is("paid_on", null),
      // Feedbacks que o aluno mandou e o personal ainda não respondeu.
      supabase.from("viva_pt_checkins").select("*").not("feedback_at", "is", null).is("replied_at", null).order("feedback_at", { ascending: false }).limit(20),
    ]).then(([s, c, p, f]) => {
      setFeedbacks((f.data ?? []) as PtFeedback[]);
      if (s.error) { console.error("VIVA pt dashboard", s.error); setErr("Não consegui carregar seus alunos. Atualize a página."); setStudents([]); return; }
      setStudents((s.data ?? []) as PtStudent[]); setCheckins(c.data ?? []);
      setOpen((p.data ?? []).reduce((t, r) => t + (r.amount_cents as number), 0));
    });
  }, []);

  const byStudent = useMemo(() => {
    const m = new Map<string, { done_on: string }[]>();
    checkins.forEach(c => { const l = m.get(c.student_link_id) ?? []; l.push(c); m.set(c.student_link_id, l); });
    return m;
  }, [checkins]);

  const router = useRouter();
  const [demoBusy, setDemoBusy] = useState(false);
  async function openDemo() {
    setDemoBusy(true);
    const { data, error } = await createClient().rpc("viva_pt_create_demo");
    setDemoBusy(false);
    if (error) { setErr(error.message.includes("student_limit") ? "Sua turma está cheia: libere +10 alunos para ver o exemplo." : "Não consegui criar o exemplo agora. Tente de novo."); return; }
    router.push(`/personal/aluno/${(data as { student_id: string }).student_id}`);
  }
  if (!students) return <p className="pp-muted pp-loading">Carregando seus alunos…</p>;
  const active = students.filter(s => s.status === "active");
  const eng = (s: PtStudent) => engagement(byStudent.get(s.id) ?? []);
  const week = weekStart(todayISO());
  const trainedWeek = active.filter(s => (byStudent.get(s.id) ?? []).some(c => c.done_on >= week)).length;
  const retention = active.length ? Math.round((active.filter(s => { const e = eng(s); return e.lastDaysAgo != null && e.lastDaysAgo <= 7; }).length / active.length) * 100) : 0;
  const risk = active.filter(s => eng(s).tone === "bad" || eng(s).tone === "none");
  const pending = active.filter(s => !s.student_id);
  const term = q.trim().toLowerCase();
  const list = (filter === "active" ? active : filter === "inactive" ? students.filter(s => s.status === "inactive") : filter === "risk" ? risk : pending)
    .filter(s => !term || [s.name, s.email ?? "", s.whatsapp ?? ""].some(v => v.toLowerCase().includes(term)));
  const first = trainerName.split(" ")[0];
  const full = cap != null && cap.used >= cap.limit;
  const money = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  function startAdd() { if (full) { setUpgrade(true); return; } setAdding(true); setCreated(null); }

  return <div className="pp-stack">
    <section className="pp-hero">
      <span className="pp-eyebrow">PAINEL DO PERSONAL</span>
      <h1>Olá, {first}!</h1>
      <p>Seus alunos, treinos, frequência e mensalidades em um lugar só.</p>
      <div className="pp-hero-actions"><button type="button" className="pp-btn light" onClick={startAdd}><UserPlus size={18} />Adicionar aluno</button></div>
    </section>

    <section className="pp-stats" aria-label="Resumo">
      <div><Users size={18} aria-hidden /><b>{active.length}</b><span>alunos ativos</span></div>
      <div><Dumbbell size={18} aria-hidden /><b>{trainedWeek}</b><span>treinaram nesta semana</span></div>
      <div><TrendingUp size={18} aria-hidden /><b>{retention}%</b><span>retenção (treinou em 7 dias)</span></div>
      <div><Wallet size={18} aria-hidden /><b>{brlCents(open)}</b><span>mensalidades em aberto</span></div>
    </section>

    {!students.some(s => !s.is_demo) && <section className="pp-card pp-howto">
      <h2>Como funciona em 4 passos</h2>
      <ol>
        <li><span><UserPlus size={18} aria-hidden /></span><div><b>Cadastre o aluno</b><small>Nome, WhatsApp, objetivo e foto. Ou mande seu link e autorize quem pedir acesso.</small></div></li>
        <li><span><ClipboardList size={18} aria-hidden /></span><div><b>Monte o treino</b><small>Pela biblioteca de exercícios, copiando de outro aluno ou com a IA, que faz o rascunho para você revisar.</small></div></li>
        <li><span><Send size={18} aria-hidden /></span><div><b>O aluno treina pelo app</b><small>Ele vê os treinos com seus vídeos, marca cada exercício, usa o cronômetro de descanso e anota a carga.</small></div></li>
        <li><span><LineChart size={18} aria-hidden /></span><div><b>Você acompanha tudo</b><small>Frequência, feedback depois de cada treino, avaliações físicas, evolução de cargas e mensalidades.</small></div></li>
      </ol>
      <button type="button" className="pp-btn ai" onClick={openDemo} disabled={demoBusy}><Sparkles size={18} />{demoBusy ? "Preparando o exemplo…" : students.some(s => s.is_demo) ? "Abrir a aluna de exemplo" : "Ver funcionando com uma aluna de exemplo"}</button>
      <small className="pp-muted">A aluna de exemplo é fictícia (sem conta) e você pode excluir quando quiser.</small>
    </section>}

    {cap && <section className={"pp-card pp-cap" + (full ? " full" : "")}>
      <div className="pp-card-head"><h2><Users size={18} aria-hidden /> Alunos do seu plano</h2><b>{cap.used} de {cap.limit}</b></div>
      <i className="pp-cap-bar"><em style={{ width: `${cap.limit ? Math.min(100, (cap.used / cap.limit) * 100) : 100}%` }} /></i>
      {full ? <p className="pp-muted">Turma cheia. Para cadastrar mais alunos, libere <b>+10 alunos por {money(extraPrice)}/mês</b>. Aluno inativo não conta no limite.</p>
        : <p className="pp-muted">Seu plano inclui {cap.limit} alunos ativos. Precisa de mais? Libere +10 por {money(extraPrice)}/mês.</p>}
      <button type="button" className={"pp-btn " + (full ? "" : "ghost")} onClick={() => setUpgrade(true)}>Liberar +10 alunos</button>
    </section>}

    <AccessRequests students={students} onChange={s => setStudents(l => (l ?? []).flatMap(x => (x.id === s.id ? (s.deleted ? [] : [s.row]) : [x])))} />

    {joinCode && <section className="pp-card">
      <h2><Link2 size={18} aria-hidden /> Seu link para alunos</h2>
      <p className="pp-muted">Mande para quem vai treinar com você. A pessoa cria a conta grátis e pede acesso; você autoriza aqui. Só depois de autorizado ela vê você e os treinos na área Saúde da VIVA. Se o aluno assinar o VIVA+ Pro, você também ganha R$ 10.</p>
      <ShareLink url={inviteUrl(joinCode)} text="Oi! Meus treinos e o acompanhamento agora ficam na VIVA+. Entre por este link e peça acesso:" />
    </section>}

    {refCode && <section className="pp-card pp-earn">
      <h2><Wallet size={18} aria-hidden /> Divulgue a VIVA e ganhe R$ 10 no Pix</h2>
      <p className="pp-muted">Para seguidores e conhecidos que querem só a VIVA (organizar o dinheiro, com IA). Cada pessoa que criar a conta por este link e assinar o Pro rende R$ 10 para você, mais R$ 50 a cada 10 assinantes.</p>
      <ShareLink url={`${typeof window !== "undefined" ? window.location.origin : ""}/cadastro?convite=${refCode}`} text="Tô usando a VIVA+ pra organizar o dinheiro e a saúde. Cria sua conta grátis pelo meu link:" />
      <Link className="pp-link" href="/indique">Ver meus ganhos e sacar no Pix →</Link>
    </section>}

    <Link href="/personal/videos" className="pp-card pp-row-link"><span className="pp-routine-ic" aria-hidden><Video size={20} /></span><span><b>Meus vídeos de exercícios</b><small>Grave cada exercício uma vez: ele aparece para todos os alunos que têm esse exercício.</small></span><ChevronRight size={18} aria-hidden /></Link>

    {feedbacks.length > 0 && <section className="pp-card">
      <div className="pp-card-head"><h2><MessageSquareText size={18} aria-hidden /> Feedbacks novos</h2><em className="pp-badge warn">{feedbacks.length}</em></div>
      <ul className="pp-fbs">{feedbacks.map(fb => <FeedbackItem key={fb.id} item={fb} who={students.find(s => s.id === fb.student_link_id)?.name.split(" ")[0]} canReply onChange={x => { if (x.replied_at) setTimeout(() => setFeedbacks(l => l.filter(y => y.id !== x.id)), 1200); setFeedbacks(l => l.map(y => (y.id === x.id ? x : y))); }} />)}</ul>
    </section>}

    {err && <p className="pp-error" role="alert">{err}</p>}



    <section className="pp-card">
      <div className="pp-card-head"><h2>Seus alunos</h2><button type="button" className="pp-link" onClick={startAdd}><UserPlus size={16} />Adicionar</button></div>
      <label className="pp-search"><Search size={18} aria-hidden /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por nome, e-mail ou telefone" aria-label="Buscar aluno" /></label>
      <div className="pp-chips" role="tablist">
        {([["active", `Ativos ${active.length}`], ["risk", `Em risco ${risk.length}`], ["pending", `Sem acesso ${pending.length}`], ["inactive", `Inativos ${students.length - active.length}`]] as [Filter, string][]).map(([id, label]) =>
          <button key={id} type="button" role="tab" aria-selected={filter === id} className={filter === id ? "sel" : ""} onClick={() => setFilter(id)}>{label}</button>)}
      </div>
      {!students.length ? <div className="pp-empty"><Users size={30} aria-hidden /><b>Comece adicionando seu primeiro aluno</b><span>Você monta os treinos e manda o link: o aluno vê tudo no celular e marca cada treino feito.</span><button type="button" className="pp-btn" onClick={startAdd}><UserPlus size={18} />Adicionar aluno</button></div>
        : !list.length ? <p className="pp-muted">Nenhum aluno aqui.</p>
        : <ul className="pp-students">{list.map(s => { const e = eng(s); return <li key={s.id}>
            <Link href={`/personal/aluno/${s.id}`}>
              <StudentAvatar name={s.name} path={s.photo_path} />
              <span className="pp-st-main"><b>{s.name}{s.is_demo && <em className="pp-badge none pp-demo">exemplo</em>}</b><small>{s.pending_student_id ? "Pediu acesso: autorize acima" : !s.student_id ? "Ainda não entrou pelo link" : `Último treino: ${agoLabel(e.lastDaysAgo).toLowerCase()}`}</small></span>
              {s.status === "active" && <em className={"pp-badge " + e.tone}>{e.label}</em>}
              <ChevronRight size={18} aria-hidden />
            </Link>
            {s.whatsapp && <a className="pp-wa" href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${s.name}`}><WhatsAppIcon /></a>}
          </li>; })}</ul>}
    </section>

    {upgrade && <Sheet title="Liberar +10 alunos" onClose={() => { setUpgrade(false); loadCap(); }}>
      <p>Cada pacote libera <b>mais 10 alunos ativos</b> por <b>{money(extraPrice)}/mês</b> (menos de R$ 2 por aluno). Pode assinar quantos pacotes precisar.</p>
      <CheckoutActions planId="personal_extra" interval="monthly" returnTo="/personal" successHref="/personal" successLabel="Voltar ao painel" />
    </Sheet>}
    {adding && <Sheet title={created ? "Aluno adicionado" : "Adicionar aluno"} onClose={() => setAdding(false)}>
      {created ? <div className="pp-stack sm">
        <p>Agora mande o link de acesso para <b>{created.name}</b>. Ele cria a conta grátis na VIVA+ e pede acesso; quando você autorizar, ele vê os treinos que você montar.</p>
        <ShareLink url={inviteUrl(created.invite_code)} text={`Oi, ${created.name.split(" ")[0]}! Seus treinos agora ficam na VIVA+. Entre por este link:`} whatsapp={created.whatsapp} />
        <Link className="pp-btn" href={`/personal/aluno/${created.id}?aba=treinos`}>Montar o treino agora</Link>
      </div> : <StudentForm onSaved={s => { setStudents(l => [...(l ?? []), s].sort((a, b) => a.name.localeCompare(b.name))); setCreated(s); loadCap(); }} />}
    </Sheet>}
  </div>;
}
