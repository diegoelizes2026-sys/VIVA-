"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, CalendarCheck, ClipboardX, Dumbbell, Plus, Receipt, Trash2, TrendingDown, TrendingUp, UserMinus, UserPlus, Users, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addDays, fmtDate, todayISO, weekStart } from "@/lib/personal-panel";
import { brl } from "@/lib/pt-offers";

// Etapa 10 — relatórios do personal: alunos, frequência, treinos, receita, a receber, inadimplência, despesas e evolução.
// Tudo é lido com as regras de acesso do banco: o personal só vê os próprios alunos e lançamentos.

type St = { id: string; name: string; status: "active" | "inactive"; created_at: string; start_on: string | null; is_demo?: boolean; student_id: string | null };
type Ck = { student_link_id: string; done_on: string };
type Pay = { id: string; student_link_id: string; amount_cents: number; due_on: string; paid_on: string | null };
type Rt = { student_link_id: string; ends_on: string | null; draft?: boolean };
type As = { student_link_id: string; assessed_on: string; weight_kg: number | null; body_fat_pct: number | null };
type Ex = { id: string; spent_on: string; description: string; category: string; amount_cents: number };
type Fee = { on: string; fee_cents: number };
type Bar = { key: string; label: string; value: number; lines: string[] };

const PERIODS = [{ id: 30, label: "30 dias" }, { id: 90, label: "3 meses" }, { id: 180, label: "6 meses" }, { id: 365, label: "12 meses" }] as const;
const CATS: [string, string][] = [["aluguel", "Aluguel / espaço"], ["equipamentos", "Equipamentos"], ["transporte", "Transporte"], ["marketing", "Divulgação"], ["impostos", "Impostos / taxas"], ["software", "Apps e sistemas"], ["cursos", "Cursos"], ["outros", "Outros"]];
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const monthKey = (iso: string) => iso.slice(0, 7);
const monthLabel = (k: string) => `${MES[Number(k.slice(5, 7)) - 1]}/${k.slice(2, 4)}`;
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const pct = (n: number) => `${Math.round(n * 100)}%`;
const kg = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}`;
function monthsBack(today: string, n: number) { const out: string[] = []; const d = new Date(today.slice(0, 7) + "-15T12:00:00Z"); for (let i = n - 1; i >= 0; i--) { const x = new Date(d); x.setUTCMonth(d.getUTCMonth() - i); out.push(x.toISOString().slice(0, 7)); } return out; }

export function TrainerReports() {
  const sb = useMemo(() => createClient(), []);
  const today = todayISO();
  const [days, setDays] = useState<number>(90);
  const [d, setD] = useState<{ st: St[]; ck: Ck[]; pay: Pay[]; rt: Rt[]; as: As[]; ex: Ex[]; fee: Fee[] } | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    const from = addDays(today, -400);
    Promise.all([
      sb.from("viva_pt_students").select("id,name,status,created_at,start_on,is_demo,student_id").order("name"),
      sb.from("viva_pt_checkins").select("student_link_id,done_on").gte("done_on", from).limit(20000),
      sb.from("viva_pt_payments").select("id,student_link_id,amount_cents,due_on,paid_on").or(`due_on.gte.${from},paid_on.is.null,paid_on.gte.${from}`).limit(10000),
      sb.from("viva_pt_routines").select("student_link_id,ends_on,draft").eq("archived", false).limit(5000),
      sb.from("viva_pt_assessments").select("student_link_id,assessed_on,weight_kg,body_fat_pct").order("assessed_on").limit(10000),
      sb.from("viva_pt_expenses").select("id,spent_on,description,category,amount_cents").gte("spent_on", from).order("spent_on", { ascending: false }).limit(5000),
      sb.rpc("viva_pt_my_app_fees", { p_from: from }),
    ]).then(([a, b, c, r, s, e, f]) => {
      if (a.error || b.error || c.error) { setErr("Não consegui carregar os relatórios. Tente de novo."); return; }
      setD({ st: (a.data ?? []) as St[], ck: (b.data ?? []) as Ck[], pay: (c.data ?? []) as Pay[], rt: (r.data ?? []) as Rt[], as: (s.data ?? []) as As[], ex: (e.data ?? []) as Ex[], fee: (Array.isArray(f.data) ? f.data : []) as Fee[] });
    });
  }, [sb, today]);

  const R = useMemo(() => {
    if (!d) return null;
    const from = addDays(today, -days + 1);
    const real = d.st.filter(s => !s.is_demo);
    const active = real.filter(s => s.status === "active");
    const name = new Map(d.st.map(s => [s.id, s.name]));
    const newcomers = real.filter(s => (s.start_on || s.created_at.slice(0, 10)) >= from);
    const ckP = d.ck.filter(c => c.done_on >= from && c.done_on <= today && name.has(c.student_link_id));
    const trained30 = new Set(d.ck.filter(c => c.done_on > addDays(today, -30)).map(c => c.student_link_id));
    const trained7 = new Set(d.ck.filter(c => c.done_on > addDays(today, -7)).map(c => c.student_link_id));
    const retention = active.length ? active.filter(s => trained30.has(s.id)).length / active.length : 0;
    const weeks = Math.max(1, days / 7);
    const perWeek = active.length ? ckP.length / weeks / active.length : 0;
    const hasRoutine = new Set(d.rt.filter(r => !r.draft && (!r.ends_on || r.ends_on >= today)).map(r => r.student_link_id));
    const noRoutine = active.filter(s => !hasRoutine.has(s.id));
    const idle = active.filter(s => s.student_id && !trained7.has(s.id));

    // Frequência: por semana até 6 meses, por mês em 12 meses.
    let freq: Bar[];
    if (days <= 180) {
      const ws: string[] = []; for (let w = weekStart(from); w <= today; w = addDays(w, 7)) ws.push(w);
      freq = ws.map(w => { const n = ckP.filter(c => c.done_on >= w && c.done_on < addDays(w, 7)).length; const ppl = new Set(ckP.filter(c => c.done_on >= w && c.done_on < addDays(w, 7)).map(c => c.student_link_id)).size;
        return { key: w, label: dm(w), value: n, lines: [`Semana de ${dm(w)}`, `${n} treino${n === 1 ? "" : "s"}`, `${ppl} aluno${ppl === 1 ? "" : "s"} treinaram`] }; });
    } else {
      freq = monthsBack(today, 12).map(m => { const n = ckP.filter(c => monthKey(c.done_on) === m).length; return { key: m, label: monthLabel(m), value: n, lines: [monthLabel(m), `${n} treino${n === 1 ? "" : "s"}`] }; });
    }

    // Dinheiro.
    const months = monthsBack(today, Math.max(3, Math.round(days / 30)));
    const paidIn = (m: string) => d.pay.filter(p => p.paid_on && monthKey(p.paid_on) === m).reduce((t, p) => t + p.amount_cents, 0);
    // A taxa da VIVA+ (mensalidades pagas pelo app) entra como custo no resultado.
    const spentIn = (m: string) => d.ex.filter(e => monthKey(e.spent_on) === m).reduce((t, e) => t + e.amount_cents, 0) + d.fee.filter(x => monthKey(x.on) === m).reduce((t, x) => t + x.fee_cents, 0);
    const revenue: Bar[] = months.map(m => { const r = paidIn(m), e = spentIn(m); return { key: m, label: monthLabel(m), value: r, lines: [monthLabel(m), `Receita ${brl(r)}`, `Despesas ${brl(e)}`, `Resultado ${brl(r - e)}`] }; });
    const feeP = d.fee.filter(x => x.on >= from && x.on <= today).reduce((t, x) => t + x.fee_cents, 0);
    const revP = d.pay.filter(p => p.paid_on && p.paid_on >= from && p.paid_on <= today).reduce((t, p) => t + p.amount_cents, 0);
    const expP = d.ex.filter(e => e.spent_on >= from && e.spent_on <= today).reduce((t, e) => t + e.amount_cents, 0) + feeP;
    const open = d.pay.filter(p => !p.paid_on && name.has(p.student_link_id));
    const toReceive = open.filter(p => p.due_on >= today).reduce((t, p) => t + p.amount_cents, 0);
    const lateList = open.filter(p => p.due_on < today);
    const late = lateList.reduce((t, p) => t + p.amount_cents, 0);
    const lateStudents = new Set(lateList.map(p => p.student_link_id));
    const dueP = d.pay.filter(p => p.due_on >= from && p.due_on < today && name.has(p.student_link_id));
    const dueTotal = dueP.reduce((t, p) => t + p.amount_cents, 0);
    const defaultRate = dueTotal ? dueP.filter(p => !p.paid_on).reduce((t, p) => t + p.amount_cents, 0) / dueTotal : 0;

    // Evolução: 1ª avaliação × última, por aluno com 2 ou mais.
    const byStudent = new Map<string, As[]>();
    for (const a of d.as) { if (!name.has(a.student_link_id)) continue; const l = byStudent.get(a.student_link_id) ?? []; l.push(a); byStudent.set(a.student_link_id, l); }
    const evo = [...byStudent.entries()].filter(([, l]) => l.length >= 2).map(([id, l]) => {
      const first = l[0], last = l[l.length - 1];
      const dw = first.weight_kg != null && last.weight_kg != null ? Number(last.weight_kg) - Number(first.weight_kg) : null;
      const df = first.body_fat_pct != null && last.body_fat_pct != null ? Number(last.body_fat_pct) - Number(first.body_fat_pct) : null;
      return { id, name: name.get(id)!, n: l.length, since: first.assessed_on, last: last.assessed_on, dw, df };
    }).sort((a, b) => (a.df ?? a.dw ?? 0) - (b.df ?? b.dw ?? 0));
    const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; };
    const assessedP = new Set(d.as.filter(a => a.assessed_on >= from && name.has(a.student_link_id)).map(a => a.student_link_id)).size;

    return { from, active, newcomers, inactive: real.filter(s => s.status === "inactive"), retention, perWeek, ckP, noRoutine, idle, freq, revenue, revP, expP, feeP, toReceive, late, lateStudents, defaultRate,
      evo, avgW: avg(evo.map(e => e.dw)), avgF: avg(evo.map(e => e.df)), assessedP, expenses: d.ex.filter(e => e.spent_on >= from && e.spent_on <= today) };
  }, [d, days, today]);

  if (err) return <p className="pp-error" role="alert">{err}</p>;
  if (!R) return <p className="pp-muted">Carregando relatórios…</p>;
  const label = PERIODS.find(p => p.id === days)!.label;

  return <div className="pp-stack">
    <div className="pp-page-head"><h1>Relatórios</h1></div>
    <div className="pp-chips pp-period" role="group" aria-label="Período">{PERIODS.map(p => <button type="button" key={p.id} className={days === p.id ? "sel" : ""} aria-pressed={days === p.id} onClick={() => setDays(p.id)}>{p.label}</button>)}</div>
    <p className="pp-muted pp-period-note">De {fmtDate(R.from)} até hoje.</p>

    <section className="pp-card"><h2><Users size={18} aria-hidden /> Alunos</h2>
      <div className="pp-kpis">
        <Kpi icon={<Users size={17} />} tone="t-violet" value={String(R.active.length)} label="ativos agora" />
        <Kpi icon={<UserPlus size={17} />} tone="t-green" value={String(R.newcomers.length)} label={`novos em ${label}`} />
        <Kpi icon={<UserMinus size={17} />} tone="t-red" value={String(R.inactive.length)} label="inativos (total)" />
        <Kpi icon={<Activity size={17} />} tone="t-teal" value={pct(R.retention)} label="retenção: ativos que treinaram em 30 dias" />
      </div>
    </section>

    <section className="pp-card"><h2><CalendarCheck size={18} aria-hidden /> Treinos e frequência</h2>
      <div className="pp-kpis two">
        <Kpi icon={<Dumbbell size={17} />} tone="t-violet" value={String(R.ckP.length)} label={`treinos realizados em ${label}`} />
        <Kpi icon={<CalendarCheck size={17} />} tone="t-teal" value={R.perWeek.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} label="treinos por aluno por semana" />
      </div>
      <BarChart title={days <= 180 ? "Treinos realizados por semana" : "Treinos realizados por mês"} bars={R.freq} fmt={n => String(n)} unit="treinos" />
    </section>

    <section className="pp-card"><h2><ClipboardX size={18} aria-hidden /> Alunos com treino pendente</h2>
      <Pending title="Sem ficha válida (sem ficha, só rascunho ou ficha vencida)" list={R.noRoutine} hint="Montar treino" tab="treinos" />
      <Pending title="Sem treinar há 7 dias ou mais" list={R.idle} hint="Mandar mensagem" tab="mensagens" />
    </section>

    <section className="pp-card"><h2><Wallet size={18} aria-hidden /> Financeiro</h2>
      <div className="pp-kpis">
        <Kpi icon={<TrendingUp size={17} />} tone="t-green" value={brl(R.revP)} label={`recebido em ${label}`} />
        <Kpi icon={<Wallet size={17} />} tone="t-teal" value={brl(R.toReceive)} label="a receber (em dia)" />
        <Kpi icon={<AlertTriangle size={17} />} tone="t-red" value={brl(R.late)} label={`atrasado · ${R.lateStudents.size} aluno${R.lateStudents.size === 1 ? "" : "s"}`} />
        <Kpi icon={<TrendingDown size={17} />} tone="t-amber" value={pct(R.defaultRate)} label={`inadimplência do que venceu em ${label}`} />
      </div>
      <BarChart title="Receita por mês" bars={R.revenue} fmt={brl} unit="recebido" />
      <div className="pp-result"><span>Receita <b>{brl(R.revP)}</b></span><span>Despesas <b>{brl(R.expP)}</b></span><span className={R.revP - R.expP < 0 ? "neg" : ""}>Resultado <b>{brl(R.revP - R.expP)}</b></span></div>
      {R.feeP > 0 && <p className="pp-muted pp-fee-note">Despesas incluem {brl(R.feeP)} de taxa da VIVA+ nas mensalidades pagas pelo app.</p>}
      <Link className="pp-link" href="/personal?aba=financeiro">Ver mensalidades em aberto →</Link>
    </section>

    <Expenses list={R.expenses} onAdd={e => setD(x => (x ? { ...x, ex: [e, ...x.ex] } : x))} onDel={id => setD(x => (x ? { ...x, ex: x.ex.filter(e => e.id !== id) } : x))} />

    <section className="pp-card"><h2><TrendingDown size={18} aria-hidden /> Evolução dos alunos</h2>
      {!R.evo.length ? <p className="pp-muted">Quando um aluno tiver 2 avaliações ou mais, a evolução dele aparece aqui. {R.assessedP ? `${R.assessedP} aluno${R.assessedP === 1 ? " foi avaliado" : "s foram avaliados"} em ${label}.` : ""}</p> : <>
        <div className="pp-kpis two">
          <Kpi icon={<Activity size={17} />} tone="t-violet" value={R.avgF == null ? "—" : `${kg(R.avgF)} pp`} label="% de gordura, média desde a 1ª avaliação" />
          <Kpi icon={<Activity size={17} />} tone="t-teal" value={R.avgW == null ? "—" : `${kg(R.avgW)} kg`} label="peso, média desde a 1ª avaliação" />
        </div>
        <ul className="pp-evo">{R.evo.slice(0, 8).map(e => <li key={e.id}><Link href={`/personal/aluno/${e.id}?aba=avaliacoes`}>
          <span><b>{e.name}</b><small>{e.n} avaliações · desde {fmtDate(e.since)}</small></span>
          <span className="pp-evo-v">{e.df != null && <em className={e.df <= 0 ? "good" : "bad"}>{kg(e.df)} pp gordura</em>}{e.dw != null && <em>{kg(e.dw)} kg</em>}</span></Link></li>)}</ul>
        <small className="pp-muted">{R.assessedP} aluno{R.assessedP === 1 ? "" : "s"} avaliado{R.assessedP === 1 ? "" : "s"} em {label}. Peso e gordura dependem do objetivo de cada aluno: veja o detalhe na ficha.</small>
      </>}
    </section>
  </div>;
}

function Kpi({ icon, tone, value, label }: { icon: React.ReactNode; tone: string; value: string; label: string }) {
  return <div className="pp-kpi"><span className={tone} aria-hidden>{icon}</span><b>{value}</b><small>{label}</small></div>;
}

function Pending({ title, list, hint, tab }: { title: string; list: St[]; hint: string; tab: string }) {
  return <div className="pp-pending"><h3>{title} <em className={"pp-badge " + (list.length ? "warn" : "ok")}>{list.length}</em></h3>
    {list.length > 0 && <ul>{list.slice(0, 6).map(s => <li key={s.id}><Link href={`/personal/aluno/${s.id}?aba=${tab}`}>{s.name}<small>{hint} →</small></Link></li>)}</ul>}
    {list.length > 6 && <small className="pp-muted">e mais {list.length - 6}.</small>}
  </div>;
}

/** Barras de uma série só (sem legenda: o título diz o que é). Toque ou passe o mouse para ver o valor; há também a tabela. */
function BarChart({ title, bars, fmt, unit }: { title: string; bars: Bar[]; fmt: (n: number) => string; unit: string }) {
  const [on, setOn] = useState<string | null>(null);
  const max = Math.max(1, ...bars.map(b => b.value));
  const every = Math.ceil(bars.length / 7);
  const peak = bars.reduce((m, b, i) => (b.value > bars[m].value ? i : m), 0);
  const cur = bars.find(b => b.key === on);
  return <figure className="pp-chart">
    <figcaption>{title}</figcaption>
    <div className="pp-chart-plot" onMouseLeave={() => setOn(null)}>
      <span className="pp-chart-grid top" aria-hidden><i>{fmt(max)}</i></span><span className="pp-chart-grid mid" aria-hidden><i>{fmt(Math.round(max / 2))}</i></span>
      <div className="pp-chart-bars">{bars.map((b, i) => <button type="button" key={b.key} className={"pp-chart-col" + (on === b.key ? " on" : "")}
        onMouseEnter={() => setOn(b.key)} onFocus={() => setOn(b.key)} onBlur={() => setOn(null)} onClick={() => setOn(o => (o === b.key ? null : b.key))} aria-label={b.lines.join(", ")}>
        <i style={{ height: `${b.value ? Math.max(2, (b.value / max) * 100) : 0}%` }}>{i === peak && b.value > 0 && on == null && <span className="pp-chart-peak">{fmt(b.value)}</span>}</i></button>)}</div>
      {cur && <div className="pp-chart-tip" role="status" style={{ left: `${Math.min(78, Math.max(22, ((bars.indexOf(cur) + 0.5) / bars.length) * 100))}%` }}>{cur.lines.map((l, i) => i ? <span key={i}>{l}</span> : <b key={i}>{l}</b>)}</div>}
    </div>
    <div className="pp-chart-x" aria-hidden>{bars.map((b, i) => <span key={b.key}>{i % every === 0 || (i === bars.length - 1 && i % every >= Math.ceil(every / 2) + 1) ? b.label : ""}</span>)}</div>
    <details className="pp-chart-table"><summary>Ver em tabela</summary>
      <table><thead><tr><th scope="col">Período</th><th scope="col">{unit}</th></tr></thead><tbody>{bars.map(b => <tr key={b.key}><td>{b.lines[0]}</td><td>{b.lines.slice(1).join(" · ")}</td></tr>)}</tbody></table>
    </details>
  </figure>;
}

function Expenses({ list, onAdd, onDel }: { list: Ex[]; onAdd: (e: Ex) => void; onDel: (id: string) => void }) {
  const sb = useMemo(() => createClient(), []);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ spent_on: todayISO(), description: "", category: "outros", amount: "" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const total = list.reduce((t, e) => t + e.amount_cents, 0);
  async function add() {
    const cents = Math.round(Number(f.amount.replace(/\./g, "").replace(",", ".")) * 100);
    if (f.description.trim().length < 2) return setErr("Descreva a despesa.");
    if (!Number.isFinite(cents) || cents <= 0) return setErr("Confira o valor.");
    if (!f.spent_on || f.spent_on > todayISO()) return setErr("Confira a data.");
    setBusy(true); setErr("");
    const { data, error } = await sb.from("viva_pt_expenses").insert({ spent_on: f.spent_on, description: f.description.trim().slice(0, 80), category: f.category, amount_cents: cents }).select("id,spent_on,description,category,amount_cents").single();
    setBusy(false);
    if (error || !data) { setErr("Não consegui salvar. Tente de novo."); return; }
    onAdd(data as Ex); setF({ ...f, description: "", amount: "" }); setOpen(false);
  }
  async function del(e: Ex) {
    if (!confirm(`Excluir a despesa "${e.description}"?`)) return;
    const { error } = await sb.from("viva_pt_expenses").delete().eq("id", e.id);
    if (error) { setErr("Não consegui excluir."); return; } onDel(e.id);
  }
  return <section className="pp-card"><div className="pp-card-head"><h2><Receipt size={18} aria-hidden /> Despesas</h2><b>{brl(total)}</b></div>
    <p className="pp-muted">Lance seus custos (espaço, equipamentos, transporte…) para ver o resultado de verdade. Só você vê.</p>
    {open ? <div className="pp-form">
      <div className="pp-row2"><label>Data<input type="date" max={todayISO()} value={f.spent_on} onChange={e => setF({ ...f, spent_on: e.target.value })} /></label>
        <label>Valor (R$)<input inputMode="decimal" maxLength={12} value={f.amount} onChange={e => setF({ ...f, amount: e.target.value.replace(/[^\d.,]/g, "") })} placeholder="120,00" /></label></div>
      <label>Descrição<input maxLength={80} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} placeholder="Ex.: aluguel da sala" /></label>
      <label>Categoria<select value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{CATS.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>
      {err && <p className="pp-error" role="alert">{err}</p>}
      <div className="pp-row-btns"><button type="button" className="pp-btn ghost" onClick={() => { setOpen(false); setErr(""); }}>Cancelar</button><button type="button" className="pp-btn" onClick={add} disabled={busy}>{busy ? "Salvando…" : "Salvar despesa"}</button></div>
    </div> : <button type="button" className="pp-btn ghost" onClick={() => setOpen(true)}><Plus size={17} aria-hidden />Lançar despesa</button>}
    {list.length > 0 && <ul className="pp-expenses">{list.slice(0, 30).map(e => <li key={e.id}><span><b>{e.description}</b><small>{fmtDate(e.spent_on)} · {CATS.find(c => c[0] === e.category)?.[1] ?? e.category}</small></span><b>{brl(e.amount_cents)}</b>
      <button type="button" className="pp-icon-btn danger" onClick={() => del(e)} aria-label={`Excluir ${e.description}`}><Trash2 size={15} /></button></li>)}</ul>}
    {!open && err && <p className="pp-error" role="alert">{err}</p>}
  </section>;
}
