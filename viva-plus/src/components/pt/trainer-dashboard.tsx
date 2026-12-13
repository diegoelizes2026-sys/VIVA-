"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, BookOpen, CalendarCheck, MessageCircle, CalendarDays, Hand, CalendarClock, Check, MapPin, ChevronRight, ClipboardList, Dumbbell, LineChart, Link2, MessageSquareText, Plus, Search, Send, Sparkles, TrendingUp, UserPlus, Users, Video, Wallet, Gift, BarChart3, Tag, Images } from "lucide-react";
import { useRouter } from "next/navigation";
import AccessRequests from "@/components/pt/access-requests";
import StudentAvatar from "@/components/pt/student-avatar";
import CheckoutActions from "@/app/(app)/planos/checkout-actions";
import { createClient } from "@/lib/supabase/client";
import { MpConnectCard } from "@/components/pt/online-payments";
import { TodayAgenda } from "@/components/pt/agenda";
import { addDays, agoLabel, brlCents, engagement, inviteUrl, studentSituation, todayISO, weekStart, type PtCheckin, type PtFeedback, type PtPayment, type PtRoutine, type PtStudent } from "@/lib/personal-panel";
import { FeedbackItem } from "@/components/pt/feedback";
import StudentForm from "@/components/pt/student-form";
import { ShareLink, Sheet } from "@/components/pt/pt-ui";
import WhatsAppIcon from "@/components/whatsapp-icon";
import { MyPublicPage } from "@/components/pt/my-public-page";
import type { PtTab } from "@/components/pt/pt-tabbar";
import { PUBLIC_SITE } from "@/lib/site";

type Filter = "active" | "inactive" | "risk" | "pending" | "late";
type WeeklyPending = { id: string; student_link_id: string; week_start: string; satisfaction: number; energy: number; difficulty: number; struggles: string[] };
type RoutineRow = Pick<PtRoutine, "id" | "student_link_id" | "name" | "ends_on">;
const TABS: PtTab[] = ["inicio", "alunos", "treinos", "financeiro", "mais"];
const dm = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

/** Painel do Personal como aplicativo: Início (atalhos), Alunos, Treinos, Financeiro e Mais. */
export default function TrainerDashboard({ trainerName, tab: tabParam }: { trainerName: string; tab?: string }) {
  const tab: PtTab = (TABS.includes(tabParam as PtTab) ? tabParam : "inicio") as PtTab;
  const [students, setStudents] = useState<PtStudent[] | null>(null);
  const [checkins, setCheckins] = useState<Pick<PtCheckin, "student_link_id" | "done_on">[]>([]);
  const [routines, setRoutines] = useState<RoutineRow[]>([]);
  const [payments, setPayments] = useState<PtPayment[]>([]);
  const [paidMonth, setPaidMonth] = useState(0);
  const [q, setQ] = useState(""); const [filter, setFilter] = useState<Filter>("active");
  const [adding, setAdding] = useState(false); const [created, setCreated] = useState<PtStudent | null>(null);
  const [err, setErr] = useState("");
  const [feedbacks, setFeedbacks] = useState<PtFeedback[]>([]);
  const [weekly, setWeekly] = useState<WeeklyPending[]>([]);
  const [unread, setUnread] = useState<{ link_id: string; unread: number; name: string }[]>([]);
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const [refCode, setRefCode] = useState<string | null>(null);
  const [cap, setCap] = useState<{ used: number; limit: number } | null>(null);
  const [extraPrice, setExtraPrice] = useState(19.9);
  const [upgrade, setUpgrade] = useState(false);
  const [onMap, setOnMap] = useState<boolean | null>(null);
  const loadCap = () => { const sb = createClient(); sb.rpc("viva_pt_my_capacity").then(({ data }) => data && setCap(data as { used: number; limit: number })); };

  useEffect(() => {
    const supabase = createClient();
    const since = addDays(todayISO(), -90);
    const monthStart = todayISO().slice(0, 8) + "01";
    loadCap();
    // Personal sem endereço no mapa não aparece no Radar por distância: avisa no Início.
    supabase.auth.getUser().then(({ data: { user } }) => user && supabase.from("viva_partner_profiles").select("service_lat").eq("user_id", user.id).maybeSingle().then(({ data }) => setOnMap(data ? data.service_lat != null : null)));
    supabase.from("viva_plans").select("monthly_price_brl").eq("id", "personal_extra").maybeSingle().then(({ data }) => data && setExtraPrice(Number(data.monthly_price_brl)));
    // Check-ins semanais que o personal ainda não respondeu (últimas 4 semanas).
    supabase.from("viva_pt_weekly_checkins").select("id,student_link_id,week_start,satisfaction,energy,difficulty,struggles").is("replied_at", null).gte("week_start", addDays(todayISO(), -28)).order("week_start", { ascending: false }).limit(30)
      .then(({ data, error }) => { if (error) console.error("VIVA pt weekly pending", error); setWeekly((data ?? []) as WeeklyPending[]); });
    supabase.rpc("viva_pt_unread").then(({ data }) => setUnread(Array.isArray(data) ? (data as { link_id: string; unread: number; name: string }[]).map(x => ({ ...x, unread: Number(x.unread) })) : []));
    supabase.rpc("viva_pt_my_join_code").then(({ data }) => setJoinCode(typeof data === "string" ? data : null));
    fetch("/api/referral").then(r => (r.ok ? r.json() : null)).then(d => setRefCode(typeof d?.code === "string" ? d.code : null)).catch(() => null);
    Promise.all([
      supabase.from("viva_pt_students").select("*").order("name"),
      supabase.from("viva_pt_checkins").select("student_link_id,done_on").gte("done_on", since).limit(5000),
      supabase.from("viva_pt_payments").select("*").is("paid_on", null).order("due_on").limit(500),
      // Feedbacks que o aluno mandou e o personal ainda não respondeu.
      supabase.from("viva_pt_checkins").select("*").not("feedback_at", "is", null).is("replied_at", null).order("feedback_at", { ascending: false }).limit(20),
      supabase.from("viva_pt_routines").select("id,student_link_id,name,ends_on").eq("archived", false).limit(2000),
      supabase.from("viva_pt_payments").select("amount_cents").gte("paid_on", monthStart).limit(2000),
    ]).then(([s, c, p, f, r, pm]) => {
      setFeedbacks((f.data ?? []) as PtFeedback[]);
      setRoutines((r.data ?? []) as RoutineRow[]);
      setPaidMonth((pm.data ?? []).reduce((t, x) => t + (x.amount_cents as number), 0));
      if (s.error) { console.error("VIVA pt dashboard", s.error); setErr("Não consegui carregar seus alunos. Atualize a página."); setStudents([]); return; }
      setStudents((s.data ?? []) as PtStudent[]); setCheckins(c.data ?? []); setPayments((p.data ?? []) as PtPayment[]);
    });
  }, []);

  const byStudent = useMemo(() => {
    const m = new Map<string, { done_on: string }[]>();
    checkins.forEach(c => { const l = m.get(c.student_link_id) ?? []; l.push(c); m.set(c.student_link_id, l); });
    return m;
  }, [checkins]);

  const router = useRouter();
  const go = (t: PtTab) => router.replace(t === "inicio" ? "/personal" : `/personal?aba=${t}`, { scroll: false });
  useEffect(() => { document.querySelector(".pp-main")?.scrollTo({ top: 0 }); }, [tab]);
  const [demoBusy, setDemoBusy] = useState(false);
  async function openDemo() {
    setDemoBusy(true);
    const { data, error } = await createClient().rpc("viva_pt_create_demo");
    setDemoBusy(false);
    if (error) { setErr(error.message.includes("student_limit") ? "Sua turma está cheia: libere +10 alunos para ver o exemplo." : "Não consegui criar o exemplo agora. Tente de novo."); return; }
    router.push(`/personal/aluno/${(data as { student_id: string }).student_id}`);
  }
  const closeAdd = useCallback(() => setAdding(false), []);
  if (!students) return <div className="pp-skeleton" aria-busy="true"><i /><i /><i /><span className="pp-muted">Carregando seus alunos…</span></div>;

  const today = todayISO();
  const active = students.filter(s => s.status === "active");
  const eng = (s: PtStudent) => engagement(byStudent.get(s.id) ?? []);
  const week = weekStart(today);
  const trainedWeek = active.filter(s => (byStudent.get(s.id) ?? []).some(c => c.done_on >= week)).length;
  const retention = active.length ? Math.round((active.filter(s => { const e = eng(s); return e.lastDaysAgo != null && e.lastDaysAgo <= 7; }).length / active.length) * 100) : 0;
  const risk = active.filter(s => eng(s).tone === "bad" || eng(s).tone === "none");
  const pending = active.filter(s => !s.student_id);
  const openTotal = payments.reduce((t, p) => t + p.amount_cents, 0);
  const late = payments.filter(p => p.due_on < today);
  const lateTotal = late.reduce((t, p) => t + p.amount_cents, 0);
  // Inadimplente: calculado pelas mensalidades vencidas e não pagas (Etapa 2).
  const lateCount = (id: string) => late.filter(p => p.student_link_id === id).length;
  const lateStudents = students.filter(s => s.status === "active" && lateCount(s.id) > 0);
  const routineOf = (id: string) => routines.filter(r => r.student_link_id === id && (!r.ends_on || r.ends_on >= today));
  const noWorkout = active.filter(s => !routineOf(s.id).length);
  const expiring = active.filter(s => routineOf(s.id).some(r => r.ends_on && r.ends_on <= addDays(today, 7)));
  const term = q.trim().toLowerCase();
  const list = (filter === "late" ? lateStudents : filter === "active" ? active : filter === "inactive" ? students.filter(s => s.status === "inactive") : filter === "risk" ? risk : pending)
    .filter(s => !term || [s.name, s.email ?? "", s.whatsapp ?? ""].some(v => v.toLowerCase().includes(term)));
  const first = trainerName.split(" ")[0];
  const full = cap != null && cap.used >= cap.limit;
  const money = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const nameOf = (id: string) => students.find(s => s.id === id)?.name ?? "Aluno";
  const hasReal = students.some(s => !s.is_demo);
  function startAdd() { if (full) { setUpgrade(true); return; } setAdding(true); setCreated(null); }

  const shortcuts: { label: string; icon: typeof Users; tone: string; badge?: number; onClick?: () => void; href?: string }[] = [
    { label: "Alunos", icon: Users, tone: "violet", badge: active.length || undefined, onClick: () => go("alunos") },
    { label: "Novo aluno", icon: UserPlus, tone: "green", onClick: startAdd },
    { label: "Treinos", icon: Dumbbell, tone: "orange", badge: noWorkout.length || undefined, onClick: () => go("treinos") },
    { label: "Treino IA", icon: Sparkles, tone: "pink", onClick: () => go("treinos") },
    { label: "Financeiro", icon: Wallet, tone: "teal", badge: late.length || undefined, onClick: () => go("financeiro") },
    { label: "Feedbacks", icon: MessageSquareText, tone: "blue", badge: feedbacks.length || undefined, onClick: () => document.getElementById("pp-feedbacks")?.scrollIntoView({ behavior: "smooth" }) },
    { label: "Vídeos", icon: Video, tone: "red", href: "/personal/videos" },
    { label: "Convidar", icon: Link2, tone: "amber", onClick: () => go("mais") },
  ];

  const studentRow = (s: PtStudent, extra?: React.ReactNode, href = `/personal/aluno/${s.id}`) => { const e = eng(s); return <li key={s.id}>
    <Link href={href}>
      <StudentAvatar name={s.name} path={s.photo_path} />
      <span className="pp-st-main"><b>{s.name}{s.is_demo && <em className="pp-badge none pp-demo">exemplo</em>}</b><small>{!extra && (() => { const sit = studentSituation(s, lateCount(s.id)); return sit.id === "late" || sit.id.startsWith("experimental") ? <i className={"pp-sit " + (sit.id === "late" ? "bad" : "warn")}>{sit.id === "late" ? "Inadimplente" : "Experimental"}</i> : null; })()}{extra ?? (s.pending_student_id ? "Pediu acesso: autorize no Início" : !s.student_id ? "Ainda não entrou pelo link" : `Último treino: ${agoLabel(e.lastDaysAgo).toLowerCase()}`)}</small></span>
      {!extra && s.status === "active" && <em className={"pp-badge " + e.tone}>{e.label}</em>}
      <ChevronRight size={18} aria-hidden />
    </Link>
    {s.whatsapp && <a className="pp-wa" href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${s.name}`}><WhatsAppIcon /></a>}
  </li>; };

  return <div className="pp-stack">
    {tab === "inicio" && <>
      <section className="pp-hello">
        <div className="pp-hello-text">
          <span className="pp-eyebrow"><CalendarDays size={17} aria-hidden />{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</span>
          <h1>Olá, {first}! <Hand size={30} className="pp-wave" aria-hidden /></h1>
          <p>Gerencie seus alunos, treinos e resultados em um só lugar.</p>
        </div>
        <svg className="pp-hello-art" viewBox="0 0 200 160" aria-hidden="true">
          <defs>
            <linearGradient id="ppPlate" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c9a6ff" /><stop offset=".45" stopColor="#7a2ee0" /><stop offset="1" stopColor="#2c0670" /></linearGradient>
            <linearGradient id="ppBarM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f4ecff" /><stop offset=".5" stopColor="#b9a3d9" /><stop offset="1" stopColor="#6f5a93" /></linearGradient>
            <linearGradient id="ppBottle" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#3a0889" /><stop offset=".35" stopColor="#8b3de8" /><stop offset=".7" stopColor="#6410C9" /><stop offset="1" stopColor="#2c0670" /></linearGradient>
          </defs>
          <g transform="translate(146 8)">
            <rect x="0" y="22" width="44" height="120" rx="12" fill="url(#ppBottle)" />
            <rect x="4" y="8" width="36" height="20" rx="6" fill="#2c0670" />
            <rect x="12" y="0" width="20" height="10" rx="4" fill="#4c0aa3" />
            <rect x="6" y="32" width="6" height="96" rx="3" fill="#fff" opacity=".22" />
            <text x="22" y="72" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff" opacity=".9" fontFamily="inherit">V+</text>
          </g>
          <g transform="rotate(-18 90 104)">
            <rect x="22" y="97" width="140" height="14" rx="7" fill="url(#ppBarM)" />
            <rect x="8" y="64" width="34" height="80" rx="13" fill="url(#ppPlate)" />
            <rect x="36" y="74" width="20" height="60" rx="9" fill="url(#ppPlate)" />
            <rect x="128" y="74" width="20" height="60" rx="9" fill="url(#ppPlate)" />
            <rect x="142" y="64" width="34" height="80" rx="13" fill="url(#ppPlate)" />
            <rect x="13" y="70" width="6" height="66" rx="3" fill="#fff" opacity=".25" />
            <rect x="147" y="70" width="6" height="66" rx="3" fill="#fff" opacity=".25" />
          </g>
        </svg>
        <button type="button" className="pp-fab-inline" onClick={startAdd} aria-label="Adicionar aluno"><UserPlus size={20} /></button>
      </section>

      <section className="pp-tiles" aria-label="Resumo">
        <button type="button" onClick={() => go("alunos")}><span className="t-violet"><Users size={18} aria-hidden /></span><b>{active.length}</b><small>alunos ativos</small></button>
        <button type="button" onClick={() => go("alunos")}><span className="t-orange"><Dumbbell size={18} aria-hidden /></span><b>{trainedWeek}</b><small>treinaram na semana</small></button>
        <button type="button" onClick={() => { setFilter("risk"); go("alunos"); }}><span className="t-green"><TrendingUp size={18} aria-hidden /></span><b>{retention}%</b><small>retenção em 7 dias</small></button>
        <button type="button" onClick={() => go("financeiro")}><span className="t-teal"><Wallet size={18} aria-hidden /></span><b>{brlCents(openTotal).replace(/\u00a0/g, " ")}</b><small>a receber</small></button>
      </section>

      <section className="pp-grid-icons" aria-label="Atalhos">
        {shortcuts.map(({ label, icon: Icon, tone, badge, onClick, href }) => { const inner = <><span className={"pp-gi t-" + tone}><Icon size={24} aria-hidden />{badge ? <em>{badge > 99 ? "99+" : badge}</em> : null}</span><b>{label}</b></>;
          return href ? <Link key={label} href={href}>{inner}</Link> : <button key={label} type="button" onClick={onClick}>{inner}</button>; })}
      </section>

      <button type="button" className="pp-promo" onClick={() => go("treinos")}>
        <span className="pp-promo-text">
          <span className="pp-brand">VIVA<span>+</span> <em>Personal</em></span>
          <b>Evolução dos seus alunos com mais inteligência!</b>
          <span className="pp-promo-list"><i><Check size={13} strokeWidth={3} aria-hidden /></i>Treinos personalizados</span>
          <span className="pp-promo-list"><i><Check size={13} strokeWidth={3} aria-hidden /></i>Acompanhamento em tempo real</span>
          <span className="pp-promo-list"><i><Check size={13} strokeWidth={3} aria-hidden /></i><span>Mais retenção e <strong>resultados</strong></span></span>
        </span>
        <svg className="pp-promo-art" viewBox="0 0 150 110" aria-hidden="true"><defs><linearGradient id="ppBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8b3de8" /><stop offset="1" stopColor="#6410C9" /></linearGradient></defs><rect x="6" y="84" width="24" height="20" rx="4" fill="#c9a8f5" /><rect x="38" y="68" width="24" height="36" rx="4" fill="#b48af0" /><rect x="70" y="50" width="24" height="54" rx="4" fill="#9b62ea" /><rect x="102" y="28" width="26" height="76" rx="4" fill="url(#ppBar)" /><path d="M8 70 C40 62 72 50 112 16" fill="none" stroke="#6410C9" strokeWidth="6" strokeLinecap="round" /><path d="M100 10 L122 8 L116 30 Z" fill="#6410C9" /></svg>
      </button>

      <MyPublicPage compact />

      {onMap === false && <Link href="/parceiros#onde-atendo" className="pp-card pp-radar-warn"><span className="pp-gi t-amber"><MapPin size={22} aria-hidden /></span><span><b>Você ainda não aparece no Radar por distância</b><small>Cadastre a academia ou o bairro onde atende para alunos perto de você te encontrarem.</small></span><ChevronRight size={18} aria-hidden /></Link>}

      <AccessRequests students={students} onChange={s => setStudents(l => (l ?? []).flatMap(x => (x.id === s.id ? (s.deleted ? [] : [s.row]) : [x])))} />

      {!hasReal && <section className="pp-card pp-howto">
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

      <TodayAgenda />
      <span id="pp-avisos" className="pp-anchor" />
      {unread.length > 0 && <section className="pp-card">
        <div className="pp-card-head"><h2><MessageCircle size={18} aria-hidden /> Mensagens novas</h2><em className="pp-badge warn">{unread.reduce((t, x) => t + x.unread, 0)}</em></div>
        <ul className="pp-students">{unread.map(u => <li key={u.link_id}><Link href={`/personal/aluno/${u.link_id}?aba=mensagens`}>
          <StudentAvatar name={u.name} path={students.find(s => s.id === u.link_id)?.photo_path ?? null} />
          <span className="pp-st-main"><b>{u.name}</b><small>{u.unread === 1 ? "1 mensagem nova" : `${u.unread} mensagens novas`}</small></span>
          <ChevronRight size={18} aria-hidden /></Link></li>)}</ul>
      </section>}

      {weekly.length > 0 && <section className="pp-card">
        <div className="pp-card-head"><h2><CalendarCheck size={18} aria-hidden /> Check-ins da semana</h2><em className="pp-badge warn">{weekly.length}</em></div>
        <ul className="pp-students">{weekly.map(w => { const st = students.find(x => x.id === w.student_link_id); const alert = w.satisfaction <= 2 || w.energy <= 2 || w.struggles.includes("dor");
          return <li key={w.id}><Link href={`/personal/aluno/${w.student_link_id}`}>
            <StudentAvatar name={st?.name ?? "Aluno"} path={st?.photo_path ?? null} />
            <span className="pp-st-main"><b>{st?.name ?? "Aluno"}</b><small>{alert && <i className="pp-sit bad">{w.struggles.includes("dor") ? "Relatou dor" : "Semana difícil"}</i>}Satisfação {w.satisfaction}/5 · disposição {w.energy}/5 · responder</small></span>
            <ChevronRight size={18} aria-hidden /></Link></li>; })}</ul>
      </section>}

      {feedbacks.length > 0 && <section className="pp-card" id="pp-feedbacks">
        <div className="pp-card-head"><h2><MessageSquareText size={18} aria-hidden /> Feedbacks novos</h2><em className="pp-badge warn">{feedbacks.length}</em></div>
        <ul className="pp-fbs">{feedbacks.map(fb => <FeedbackItem key={fb.id} item={fb} who={students.find(s => s.id === fb.student_link_id)?.name.split(" ")[0]} canReply onChange={x => { if (x.replied_at) setTimeout(() => setFeedbacks(l => l.filter(y => y.id !== x.id)), 1200); setFeedbacks(l => l.map(y => (y.id === x.id ? x : y))); }} />)}</ul>
      </section>}

      {risk.length > 0 && <section className="pp-card">
        <div className="pp-card-head"><h2><AlertTriangle size={18} aria-hidden /> Precisam de atenção</h2><button type="button" className="pp-link" onClick={() => { setFilter("risk"); go("alunos"); }}>Ver todos</button></div>
        <ul className="pp-students">{risk.slice(0, 4).map(s => studentRow(s))}</ul>
      </section>}
    </>}

    {tab === "alunos" && <>
      <div className="pp-page-head"><h1>Alunos</h1><button type="button" className="pp-btn sm" onClick={startAdd}><Plus size={18} />Novo</button></div>
      <label className="pp-search"><Search size={18} aria-hidden /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por nome, e-mail ou telefone" aria-label="Buscar aluno" /></label>
      <div className="pp-chips" role="tablist">
        {([["active", `Ativos ${active.length}`], ["risk", `Em risco ${risk.length}`], ["pending", `Sem acesso ${pending.length}`], ["inactive", `Inativos ${students.length - active.length}`], ...(lateStudents.length ? [["late", `Inadimplentes ${lateStudents.length}`]] as [Filter, string][] : [])] as [Filter, string][]).map(([id, label]) =>
          <button key={id} type="button" role="tab" aria-selected={filter === id} className={filter === id ? "sel" : ""} onClick={() => setFilter(id)}>{label}</button>)}
      </div>
      {!students.length ? <div className="pp-empty"><Users size={30} aria-hidden /><b>Comece adicionando seu primeiro aluno</b><span>Você monta os treinos e manda o link: o aluno vê tudo no celular e marca cada treino feito.</span><button type="button" className="pp-btn" onClick={startAdd}><UserPlus size={18} />Adicionar aluno</button></div>
        : !list.length ? <p className="pp-muted">Nenhum aluno aqui.</p>
        : <ul className="pp-students pp-card">{list.map(s => studentRow(s))}</ul>}
    </>}

    {tab === "treinos" && <>
      <div className="pp-page-head"><h1>Treinos</h1></div>
      <section className="pp-tiles three">
        <div><span className="t-orange"><Dumbbell size={18} aria-hidden /></span><b>{active.length - noWorkout.length}</b><small>com treino</small></div>
        <div><span className="t-red"><AlertTriangle size={18} aria-hidden /></span><b>{noWorkout.length}</b><small>sem treino</small></div>
        <div><span className="t-amber"><CalendarClock size={18} aria-hidden /></span><b>{expiring.length}</b><small>vencem em 7 dias</small></div>
      </section>
      <section className="pp-card pp-ai-tip"><span className="pp-gi t-pink"><Sparkles size={22} aria-hidden /></span><div><b>Monte em segundos com a IA</b><small>Abra o aluno, toque em Treinos e use “Montar com IA”: ela faz o rascunho pelo objetivo e nível, e você revisa. Também dá para copiar o treino de outro aluno.</small></div></section>
      {noWorkout.length > 0 && <section className="pp-card"><div className="pp-card-head"><h2>Sem treino</h2><em className="pp-badge bad">{noWorkout.length}</em></div>
        <ul className="pp-students">{noWorkout.map(s => studentRow(s, "Toque para montar o treino", `/personal/aluno/${s.id}?aba=treinos`))}</ul></section>}
      <section className="pp-card"><div className="pp-card-head"><h2>Treinos ativos</h2></div>
        {active.length - noWorkout.length === 0 ? <p className="pp-muted">Nenhum aluno com treino ainda.</p>
          : <ul className="pp-students">{active.filter(s => routineOf(s.id).length).map(s => { const rs = routineOf(s.id); const end = rs.map(r => r.ends_on).filter(Boolean).sort()[0];
            return studentRow(s, `${rs.map(r => r.name).join(" · ")}${end ? ` · até ${dm(end)}` : ""}`, `/personal/aluno/${s.id}?aba=treinos`); })}</ul>}
      </section>
    </>}

    {tab === "financeiro" && <>
      <div className="pp-page-head"><h1>Financeiro</h1></div>
      <section className="pp-tiles three">
        <div><span className="t-teal"><Wallet size={18} aria-hidden /></span><b>{brlCents(openTotal).replace(/\u00a0/g, " ")}</b><small>a receber</small></div>
        <div><span className="t-red"><AlertTriangle size={18} aria-hidden /></span><b>{brlCents(lateTotal).replace(/\u00a0/g, " ")}</b><small>atrasado</small></div>
        <div><span className="t-green"><TrendingUp size={18} aria-hidden /></span><b>{brlCents(paidMonth).replace(/\u00a0/g, " ")}</b><small>recebido no mês</small></div>
      </section>
      <MpConnectCard />
      <div className="pp-quick-links"><Link href="/personal/relatorios"><BarChart3 size={17} aria-hidden />Relatórios e despesas</Link><Link href="/personal/planos"><Tag size={17} aria-hidden />Planos e preços</Link></div>
      <section className="pp-card"><div className="pp-card-head"><h2>Mensalidades em aberto</h2>{late.length > 0 && <em className="pp-badge bad">{late.length} atrasada{late.length > 1 ? "s" : ""}</em>}</div>
        {!payments.length ? <div className="pp-empty sm"><Wallet size={26} aria-hidden /><b>Nada em aberto</b><span>Lance as mensalidades na ficha de cada aluno, na aba Financeiro. Dá para mandar o lembrete pelo WhatsApp.</span></div>
          : <ul className="pp-pays">{payments.map(p => <li key={p.id}><Link href={`/personal/aluno/${p.student_link_id}?aba=financeiro`}>
              <span className="pp-st-main"><b>{nameOf(p.student_link_id)}</b><small>{p.description || "Mensalidade"} · vence {dm(p.due_on)}</small></span>
              <span className="pp-pay-val"><b>{brlCents(p.amount_cents)}</b>{p.due_on < today ? <em className="pp-badge bad">atrasada</em> : <em className="pp-badge none">em aberto</em>}</span>
              <ChevronRight size={18} aria-hidden /></Link></li>)}</ul>}
      </section>
    </>}

    {tab === "mais" && <>
      <div className="pp-page-head"><h1>Mais</h1></div>
      <MyPublicPage />
      <div className="pp-feats">
        <Link href="/personal/anamneses" className="pp-feat"><span className="pp-gi t-blue"><ClipboardList size={22} aria-hidden /></span><b>Anamnese pelo celular</b><small>Mande o link: o aluno responde e você vê PAR-Q, saúde e rotina</small><em>Abrir <ChevronRight size={15} aria-hidden /></em></Link>
        <Link href="/personal/resultados" className="pp-feat"><span className="pp-gi t-pink"><Images size={22} aria-hidden /></span><b>Resultados de alunos</b><small>Antes e depois na sua página, com autorização do aluno</small><em>Cadastrar <ChevronRight size={15} aria-hidden /></em></Link>
        <Link href="/personal/relatorios" className="pp-feat"><span className="pp-gi t-green"><BarChart3 size={22} aria-hidden /></span><b>Relatórios</b><small>Alunos, frequência, receita, inadimplência e evolução, com gráficos</small><em>Ver relatórios <ChevronRight size={15} aria-hidden /></em></Link>
      </div>
      <h2 className="pp-sec-title">Ferramentas</h2>
      <section className="pp-more">
        <Link href="/personal/planos"><span className="pp-gi t-pink"><Tag size={22} aria-hidden /></span><span><b>Planos e preços</b><small>O que você vende, na sua página com botão de contratar</small></span><ChevronRight size={18} aria-hidden /></Link>
        <Link href="/personal/agenda"><span className="pp-gi t-teal"><CalendarDays size={22} aria-hidden /></span><span><b>Agenda</b><small>Horários com os alunos, com aviso no celular</small></span><ChevronRight size={18} aria-hidden /></Link>
        <Link href="/personal/exercicios"><span className="pp-gi t-violet"><BookOpen size={22} aria-hidden /></span><span><b>Biblioteca de exercícios</b><small>Passo a passo e erros comuns para mandar ao aluno</small></span><ChevronRight size={18} aria-hidden /></Link>
        <Link href="/personal/videos"><span className="pp-gi t-red"><Video size={22} aria-hidden /></span><span><b>Meus vídeos de exercícios</b><small>Grave uma vez: aparece para todos os alunos com o exercício</small></span><ChevronRight size={18} aria-hidden /></Link>
        <button type="button" onClick={openDemo} disabled={demoBusy}><span className="pp-gi t-pink"><Sparkles size={22} aria-hidden /></span><span><b>{students.some(s => s.is_demo) ? "Abrir a aluna de exemplo" : "Ver com uma aluna de exemplo"}</b><small>Veja como o aluno recebe o treino</small></span><ChevronRight size={18} aria-hidden /></button>
        <Link href="/saude"><span className="pp-gi t-green"><Dumbbell size={22} aria-hidden /></span><span><b>VIVA Saúde</b><small>Seu diário de alimentação e treinos</small></span><ChevronRight size={18} aria-hidden /></Link>
        <Link href="/meu-dia"><span className="pp-gi t-violet"><Wallet size={22} aria-hidden /></span><span><b>VIVA Finanças</b><small>Seu dinheiro do dia a dia</small></span><ChevronRight size={18} aria-hidden /></Link>
      </section>

      {cap && <section className={"pp-card pp-cap" + (full ? " full" : "")}>
        <div className="pp-card-head"><h2><Users size={18} aria-hidden /> Alunos do seu plano</h2><b>{cap.used} de {cap.limit}</b></div>
        <i className="pp-cap-bar"><em style={{ width: `${cap.limit ? Math.min(100, (cap.used / cap.limit) * 100) : 100}%` }} /></i>
        {full ? <p className="pp-muted">Turma cheia. Para cadastrar mais alunos, libere <b>+10 alunos por {money(extraPrice)}/mês</b>. Aluno inativo não conta no limite.</p>
          : <p className="pp-muted">Seu plano inclui {cap.limit} alunos ativos. Precisa de mais? Libere +10 por {money(extraPrice)}/mês.</p>}
        <button type="button" className={"pp-btn " + (full ? "" : "ghost")} onClick={() => setUpgrade(true)}>Liberar +10 alunos</button>
      </section>}

      {joinCode && <section className="pp-card">
        <h2><Link2 size={18} aria-hidden /> Seu link para alunos</h2>
        <p className="pp-muted">Mande para quem vai treinar com você. A pessoa cria a conta grátis e pede acesso; você autoriza no Início. Só depois de autorizado ela vê você e os treinos na área Saúde da VIVA. Se o aluno assinar o VIVA+ Pro, você também ganha R$ 10.</p>
        <ShareLink url={inviteUrl(joinCode)} text="Oi! Meus treinos e o acompanhamento agora ficam na VIVA+. Entre por este link e peça acesso:" />
      </section>}

      {refCode && <section className="pp-card pp-earn">
        <h2><Gift size={18} aria-hidden /> Divulgue a VIVA e ganhe R$ 10 no Pix</h2>
        <p className="pp-muted">Cada pessoa que criar a conta pelo seu link e assinar o Pro rende R$ 10 para você, mais R$ 50 a cada 10 assinantes.</p>
        <ShareLink url={`${PUBLIC_SITE}/cadastro?convite=${refCode}`} text="Tô usando a VIVA+ pra organizar o dinheiro e a saúde. Cria sua conta grátis pelo meu link:" />
        <Link className="pp-link" href="/indique">Ver meus ganhos e sacar no Pix →</Link>
      </section>}
    </>}

    {err && <p className="pp-error" role="alert">{err}</p>}

    {upgrade && <Sheet title="Liberar +10 alunos" onClose={() => { setUpgrade(false); loadCap(); }}>
      <p>Cada pacote libera <b>mais 10 alunos ativos</b> por <b>{money(extraPrice)}/mês</b> (menos de R$ 2 por aluno). Pode assinar quantos pacotes precisar.</p>
      <CheckoutActions planId="personal_extra" interval="monthly" returnTo="/personal" successHref="/personal" successLabel="Voltar ao painel" />
    </Sheet>}
    {adding && <Sheet full title={created ? "Aluno cadastrado" : "Novo aluno"} onClose={closeAdd}>
      {created ? <div className="sf-done">
        <span className="sf-done-ok"><Check size={34} strokeWidth={3} aria-hidden /></span>
        <StudentAvatar name={created.name} path={created.photo_path} />
        <h2>{created.name.split(" ")[0]} está cadastrado!</h2>
        <p>Agora mande o acesso. O aluno cria a conta grátis na VIVA+, pede acesso e, quando você autorizar, vê no app os treinos que você montar.</p>
        <ShareLink url={inviteUrl(created.invite_code)} text={`Oi, ${created.name.split(" ")[0]}! Seus treinos agora ficam na VIVA+. Entre por este link:`} whatsapp={created.whatsapp} />
        <Link className="pp-btn big" href={`/personal/aluno/${created.id}?aba=treinos`}><Dumbbell size={20} />Montar o treino agora</Link>
        <button type="button" className="pp-btn ghost" onClick={() => setCreated(null)}><UserPlus size={18} />Cadastrar outro aluno</button>
      </div> : <StudentForm key="novo" onSaved={s => { setStudents(l => [...(l ?? []), s].sort((a, b) => a.name.localeCompare(b.name))); setCreated(s); loadCap(); }} />}
    </Sheet>}
  </div>;
}
