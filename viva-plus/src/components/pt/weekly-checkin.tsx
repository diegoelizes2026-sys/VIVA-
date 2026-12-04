"use client";
import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, LineChart, MessageSquareReply, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { fmtDate, todayISO, weekStart } from "@/lib/personal-panel";

// Etapa 6 — check-in semanal: o aluno conta como foi a semana (1 minuto) e o personal responde.
export type PtWeekly = {
  id: string; student_link_id: string; week_start: string; satisfaction: number; energy: number; difficulty: number;
  struggles: string[]; comment: string | null; reply: string | null; replied_at: string | null; created_at: string;
};
export const STRUGGLES = [
  { id: "tempo", label: "Falta de tempo" }, { id: "motivacao", label: "Motivação" }, { id: "dor", label: "Dor ou desconforto" },
  { id: "cansaco", label: "Cansaço" }, { id: "alimentacao", label: "Alimentação" }, { id: "sono", label: "Sono" },
  { id: "tecnica", label: "Dúvida na execução" }, { id: "rotina", label: "Rotina corrida" },
] as const;
const strugglesLabel = (s: string) => STRUGGLES.find(x => x.id === s)?.label ?? s;
const SCALES = [
  { key: "satisfaction", label: "Satisfação", q: "Quanto você ficou satisfeito com os treinos?", low: "Nada", high: "Muito" },
  { key: "energy", label: "Disposição", q: "Como estava sua disposição na semana?", low: "Sem energia", high: "Ótima" },
  { key: "difficulty", label: "Dificuldade", q: "Quão difíceis foram os treinos?", low: "Leves", high: "Pesados" },
] as const;
type ScaleKey = (typeof SCALES)[number]["key"];
const COLS = "id,student_link_id,week_start,satisfaction,energy,difficulty,struggles,comment,reply,replied_at,created_at";
const weekLabel = (w: string) => `Semana de ${fmtDate(w).slice(0, 5)}`;

function useWeekly(linkId: string) {
  const sb = useMemo(() => createClient(), []);
  const [list, setList] = useState<PtWeekly[] | null>(null);
  useEffect(() => {
    sb.from("viva_pt_weekly_checkins").select(COLS).eq("student_link_id", linkId).order("week_start", { ascending: false }).limit(26)
      .then(({ data, error }) => { if (error) console.error("VIVA pt weekly", error); setList(((data ?? []) as PtWeekly[]).slice().sort((a, b) => b.week_start.localeCompare(a.week_start))); });
  }, [sb, linkId]);
  return [list, setList] as const;
}

function Scale({ label, q, low, high, value, onChange }: { label: string; q: string; low: string; high: string; value: number; onChange: (n: number) => void }) {
  return <fieldset className="pp-scale"><legend><b>{label}</b><small>{q}</small></legend>
    <div role="radiogroup" aria-label={label}>{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" role="radio" aria-checked={value === n} className={value === n ? "sel" : ""} onClick={() => onChange(n)}>{n}</button>)}</div>
    <span className="pp-scale-ends" aria-hidden><small>{low}</small><small>{high}</small></span>
  </fieldset>;
}

function WeeklyBody({ w }: { w: PtWeekly }) {
  return <div className="pp-fb-body">
    <div className="pp-fb-tags">{SCALES.map(s => <em key={s.key}>{s.label} {w[s.key]}/5</em>)}{w.struggles.map(s => <em key={s} className={s === "dor" ? "pain" : ""}>{strugglesLabel(s)}</em>)}</div>
    {w.comment && <p>“{w.comment}”</p>}
  </div>;
}

/** Aluno: responder o check-in desta semana e ver as respostas do personal. */
export function StudentWeeklyCheckin({ linkId, trainerName }: { linkId: string; trainerName: string }) {
  const [list, setList] = useWeekly(linkId);
  const week = weekStart(todayISO());
  const current = list?.find(w => w.week_start === week) ?? null;
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState<Record<ScaleKey, number>>({ satisfaction: 0, energy: 0, difficulty: 0 });
  const [struggles, setStruggles] = useState<string[]>([]); const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  function startEdit() { if (current) { setV({ satisfaction: current.satisfaction, energy: current.energy, difficulty: current.difficulty }); setStruggles(current.struggles); setComment(current.comment ?? ""); } setEditing(true); setOk(""); }
  async function send() {
    if (!v.satisfaction || !v.energy || !v.difficulty) { setErr("Marque as três notas de 1 a 5."); return; }
    setBusy(true); setErr("");
    const { data, error } = await createClient().rpc("viva_pt_weekly_submit", { p_link: linkId, p_satisfaction: v.satisfaction, p_energy: v.energy, p_difficulty: v.difficulty, p_struggles: struggles, p_comment: comment });
    setBusy(false);
    if (error) { console.error("VIVA pt weekly submit", error); setErr("Não consegui enviar. Confira a conexão e tente de novo."); return; }
    const id = (data as { id?: string })?.id ?? current?.id ?? week;
    const row: PtWeekly = { id, student_link_id: linkId, week_start: week, ...v, struggles, comment: comment.trim() || null, reply: current?.reply ?? null, replied_at: current?.replied_at ?? null, created_at: new Date().toISOString() };
    setList(l => [row, ...(l ?? []).filter(x => x.week_start !== week)]);
    setEditing(false); setOk(`Enviado! ${trainerName.split(" ")[0]} vai ver e pode te responder.`);
  }
  if (!list) return <p className="pp-muted pp-loading">Carregando check-in…</p>;
  const showForm = !current || editing;
  const past = list.filter(w => w.week_start !== week);
  return <>
    <section className="pp-card">
      <h2><CalendarCheck size={18} aria-hidden /> Check-in da semana</h2>
      {showForm ? <div className="pp-stack sm">
        <p className="pp-muted">Leva 1 minuto e ajuda {trainerName.split(" ")[0]} a ajustar seus treinos.</p>
        {SCALES.map(s => <Scale key={s.key} label={s.label} q={s.q} low={s.low} high={s.high} value={v[s.key]} onChange={n => setV(x => ({ ...x, [s.key]: n }))} />)}
        <fieldset className="pp-scale"><legend><b>O que atrapalhou?</b><small>Marque se algo pesou nesta semana (opcional)</small></legend>
          <div className="pp-chips">{STRUGGLES.map(s => { const on = struggles.includes(s.id); return <button key={s.id} type="button" aria-pressed={on} className={on ? "sel" : ""} onClick={() => setStruggles(l => on ? l.filter(x => x !== s.id) : [...l, s.id])}>{s.label}</button>; })}</div>
        </fieldset>
        <textarea className="pp-notes sm" maxLength={600} value={comment} onChange={e => setComment(e.target.value)} placeholder="Quer contar algo para o seu personal? (opcional)" aria-label="Comentário" />
        {err && <p className="pp-error" role="alert">{err}</p>}
        <div className="pp-row pp-wk-actions">
          <button type="button" className="pp-btn" onClick={send} disabled={busy}><Send size={16} aria-hidden />{busy ? "Enviando…" : current ? "Salvar alterações" : "Enviar check-in"}</button>
          {editing && <button type="button" className="pp-btn ghost" onClick={() => setEditing(false)}>Cancelar</button>}
        </div>
      </div> : <ul className="pp-fbs"><li className="pp-fb">
        <div className="pp-fb-head"><b>{weekLabel(current.week_start)}</b><button type="button" className="pp-link" onClick={startEdit}>Editar</button></div>
        <WeeklyBody w={current} />
        {current.reply ? <div className="pp-fb-reply"><MessageSquareReply size={15} aria-hidden /><p><b>{trainerName.split(" ")[0]}:</b> {current.reply}</p></div> : <p className="pp-muted">Enviado. Aguardando a resposta do seu personal.</p>}
      </li></ul>}
      {ok && <p className="pp-ok" role="status">{ok}</p>}
    </section>
    {past.length > 0 && <section className="pp-card"><h2>Semanas anteriores</h2><ul className="pp-fbs">{past.map(w => <li key={w.id} className="pp-fb">
      <div className="pp-fb-head"><b>{weekLabel(w.week_start)}</b></div>
      <WeeklyBody w={w} />
      {w.reply && <div className="pp-fb-reply"><MessageSquareReply size={15} aria-hidden /><p><b>{trainerName.split(" ")[0]}:</b> {w.reply}</p></div>}
    </li>)}</ul></section>}
  </>;
}

function WeeklyReply({ w, onChange }: { w: PtWeekly; onChange: (w: PtWeekly) => void }) {
  const [text, setText] = useState(w.reply ?? ""); const [editing, setEditing] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function send() {
    setBusy(true); setErr("");
    const { error } = await createClient().rpc("viva_pt_weekly_reply", { p_id: w.id, p_reply: text });
    setBusy(false);
    if (error) { setErr("Não consegui enviar. Tente de novo."); return; }
    setEditing(false); onChange({ ...w, reply: text.trim() || null, replied_at: text.trim() ? new Date().toISOString() : null });
  }
  return <>
    {w.reply && !editing && <div className="pp-fb-reply"><MessageSquareReply size={15} aria-hidden /><p><b>Sua resposta:</b> {w.reply}</p><button type="button" className="pp-link" onClick={() => setEditing(true)}>Editar</button></div>}
    {(!w.reply || editing) && <div className="pp-fb-form">
      <textarea maxLength={600} value={text} onChange={e => setText(e.target.value)} placeholder="Responder ao aluno… (ex.: vamos reduzir o volume na semana que vem)" aria-label="Resposta ao check-in" />
      <button type="button" className="pp-btn sm" onClick={send} disabled={busy || !text.trim()}><Send size={15} />{busy ? "Enviando…" : "Responder"}</button>
    </div>}
    {err && <p className="pp-error" role="alert">{err}</p>}
  </>;
}

/** Gráfico de uma nota (1 a 5) ao longo das semanas: uma série, eixo fixo, dica ao tocar e tabela. */
function WeeklyChart({ list }: { list: PtWeekly[] }) {
  const [key, setKey] = useState<ScaleKey>("satisfaction"); const [hover, setHover] = useState<number | null>(null);
  const pts = list.slice().sort((a, b) => a.week_start.localeCompare(b.week_start)).slice(-12).map(w => ({ d: w.week_start, v: w[key] }));
  if (pts.length < 2) return null;
  const s = SCALES.find(x => x.key === key)!;
  const W = 340, H = 150, L = 26, R = 12, T = 12, B = 24;
  const x = (i: number) => L + (i / (pts.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - 1) / 4) * (H - T - B);
  const path = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const hp = hover != null ? pts[hover] : null;
  const avg = Math.round((pts.reduce((t, p) => t + p.v, 0) / pts.length) * 10) / 10;
  function move(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(pts.length - 1, Math.round(((px - L) / (W - L - R)) * (pts.length - 1)))));
  }
  return <div className="pp-stack sm">
    <div className="pp-chips" role="group" aria-label="Nota do gráfico">{SCALES.map(o => <button key={o.key} type="button" className={o.key === key ? "sel" : ""} onClick={() => { setKey(o.key); setHover(null); }}>{o.label}</button>)}</div>
    <p className="pp-muted">{s.label}: média {String(avg).replace(".", ",")} nas últimas {pts.length} semanas</p>
    <div className="pp-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${s.label} por semana, de ${pts[0].v} a ${pts[pts.length - 1].v} (de 1 a 5)`} onPointerMove={move} onPointerLeave={() => setHover(null)} onPointerDown={move}>
        {[1, 3, 5].map(t => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 6} y={y(t) + 4} textAnchor="end" className="tick">{t}</text></g>)}
        <text x={L} y={H - 6} className="tick">{fmtDate(pts[0].d).slice(0, 5)}</text>
        <text x={W - R} y={H - 6} textAnchor="end" className="tick">{fmtDate(pts[pts.length - 1].d).slice(0, 5)}</text>
        <path d={path} className="line" />
        {pts.map((p, i) => <circle key={p.d} cx={x(i)} cy={y(p.v)} r={hover === i ? 6 : 4.5} className="dot" />)}
        {hp && <line x1={x(hover!)} x2={x(hover!)} y1={T} y2={H - B} className="cross" />}
      </svg>
      {hp && <div className="pp-chart-tip" style={{ left: `${(x(hover!) / W) * 100}%` }}><b>{hp.v}/5</b><small>{weekLabel(hp.d)}</small></div>}
    </div>
    <details className="pp-chart-table"><summary>Ver em tabela</summary><table><thead><tr><th>Semana</th>{SCALES.map(o => <th key={o.key}>{o.label}</th>)}</tr></thead>
      <tbody>{list.slice().sort((a, b) => a.week_start.localeCompare(b.week_start)).slice(-12).map(w => <tr key={w.id}><td>{fmtDate(w.week_start).slice(0, 5)}</td>{SCALES.map(o => <td key={o.key}>{w[o.key]}</td>)}</tr>)}</tbody></table></details>
  </div>;
}

/** Personal: check-ins semanais do aluno, gráfico e resposta. */
export function TrainerWeeklyCheckins({ linkId, enabled }: { linkId: string; enabled: boolean }) {
  const [list, setList] = useWeekly(linkId);
  const week = weekStart(todayISO());
  if (!list) return null;
  const answeredThisWeek = list.some(w => w.week_start === week);
  return <section className="pp-card">
    <h2><LineChart size={18} aria-hidden /> Check-in semanal</h2>
    <p className="pp-muted">{!enabled ? "Desligado para este aluno." : answeredThisWeek ? "Respondido nesta semana." : "Aguardando a resposta desta semana."}</p>
    {!list.length ? <p className="pp-muted">{enabled ? "Toda sexta à noite o aluno recebe um lembrete para contar como foi a semana. As respostas aparecem aqui." : "O check-in semanal está desligado para este aluno (mude em Opções)."}</p> : <>
      <WeeklyChart list={list} />
      <ul className="pp-fbs">{list.slice(0, 6).map(w => <li key={w.id} className={"pp-fb" + (!w.replied_at ? " new" : "")}>
        <div className="pp-fb-head"><b>{weekLabel(w.week_start)}</b><span>enviado {fmtDate(w.created_at.slice(0, 10))}</span></div>
        <WeeklyBody w={w} />
        <WeeklyReply w={w} onChange={n => setList(l => (l ?? []).map(x => (x.id === n.id ? n : x)))} />
      </li>)}</ul>
    </>}
  </section>;
}
