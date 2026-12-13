"use client";
import { useEffect, useMemo, useState } from "react";
import { Dumbbell, TrendingDown, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { fmtDate, num, type PtLoadLog } from "@/lib/personal-panel";

/** Evolução de cargas do aluno: um gráfico de linha por exercício (carga usada em cada dia). */
export default function LoadProgress({ linkId, forStudent }: { linkId: string; forStudent: boolean }) {
  const sb = useMemo(() => createClient(), []);
  const [logs, setLogs] = useState<PtLoadLog[] | null>(null);
  useEffect(() => {
    sb.from("viva_pt_load_logs").select("*").eq("student_link_id", linkId).order("done_on").limit(3000)
      .then(({ data, error }) => { if (error) console.error("VIVA pt loads", error); setLogs((data ?? []) as PtLoadLog[]); });
  }, [sb, linkId]);
  if (!logs) return <p className="pp-muted">Carregando cargas…</p>;
  const groups = new Map<string, PtLoadLog[]>();
  logs.forEach(l => { const g = groups.get(l.exercise_key) ?? []; g.push(l); groups.set(l.exercise_key, g); });
  // Exercícios com mais registros primeiro (onde a evolução aparece melhor).
  const list = [...groups.values()].sort((a, b) => b.length - a.length || a[0].exercise_name.localeCompare(b[0].exercise_name));
  return <section className="pp-card">
    <h2><Dumbbell size={18} aria-hidden /> Evolução de cargas</h2>
    {!list.length ? <p className="pp-muted">{forStudent ? "Durante o treino, anote a carga que você usou em cada exercício. Aqui aparece a sua evolução." : "Quando o aluno anotar a carga usada no treino, a evolução de cada exercício aparece aqui."}</p>
      : <div className="pp-loads">{list.map(g => <LoadChart key={g[0].exercise_key} logs={g} />)}</div>}
  </section>;
}

function LoadChart({ logs }: { logs: PtLoadLog[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const first = logs[0], last = logs[logs.length - 1];
  const diff = Math.round((Number(last.load_kg) - Number(first.load_kg)) * 10) / 10;
  const pct = Number(first.load_kg) > 0 ? Math.round((diff / Number(first.load_kg)) * 100) : null;
  // Geometria: escala única (kg), começando um pouco abaixo da menor carga.
  const W = 320, H = 130, L = 34, R = 14, T = 16, B = 22;
  const vals = logs.map(l => Number(l.load_kg));
  const lo = Math.max(0, Math.floor(Math.min(...vals) * 0.9)), hi = Math.ceil(Math.max(...vals) * 1.05) || 1;
  const x = (i: number) => (logs.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (logs.length - 1));
  const y = (v: number) => T + (H - T - B) * (1 - (v - lo) / Math.max(1, hi - lo));
  const path = logs.map((l, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(Number(l.load_kg)).toFixed(1)}`).join(" ");
  const a = active != null ? logs[active] : null;
  return <article className="pp-load">
    <div className="pp-load-head"><b>{first.exercise_name}</b>
      <span>{num(Number(last.load_kg))} kg{logs.length > 1 && diff !== 0 && <em className={diff > 0 ? "up" : "down"}>{diff > 0 ? <TrendingUp size={13} aria-hidden /> : <TrendingDown size={13} aria-hidden />}{diff > 0 ? "+" : ""}{num(diff)} kg{pct != null ? ` (${diff > 0 ? "+" : ""}${pct}%)` : ""}</em>}</span></div>
    {table ? <table className="pp-load-table"><thead><tr><th scope="col">Data</th><th scope="col">Carga</th><th scope="col">Reps</th></tr></thead>
      <tbody>{[...logs].reverse().map(l => <tr key={l.id}><td>{fmtDate(l.done_on)}</td><td>{num(Number(l.load_kg))} kg</td><td>{l.reps ?? "—"}</td></tr>)}</tbody></table>
    : <svg viewBox={`0 0 ${W} ${H}`} className="pp-load-svg" role="img" aria-label={`${first.exercise_name}: de ${num(Number(first.load_kg))} kg em ${fmtDate(first.done_on)} para ${num(Number(last.load_kg))} kg em ${fmtDate(last.done_on)}`} onPointerLeave={() => setActive(null)}>
      {[lo, hi].map(v => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 6} y={y(v) + 4} textAnchor="end" className="axis">{num(v)}</text></g>)}
      <text x={L} y={H - 6} className="axis">{fmtDate(first.done_on).slice(0, 5)}</text>
      {logs.length > 1 && <text x={W - R} y={H - 6} textAnchor="end" className="axis">{fmtDate(last.done_on).slice(0, 5)}</text>}
      {a && <line x1={x(active!)} x2={x(active!)} y1={T - 6} y2={H - B} className="cross" />}
      <path d={path} className="line" />
      {logs.map((l, i) => <g key={l.id}>
        <circle cx={x(i)} cy={y(Number(l.load_kg))} r={i === active ? 6 : 4} className="dot" />
        {/* Área de toque maior que o ponto. */}
        <rect x={x(i) - 14} y={T - 6} width={28} height={H - T - B + 12} fill="transparent" onPointerEnter={() => setActive(i)} onClick={() => setActive(i)} />
      </g>)}
      {/* Rótulo direto só no último ponto (e no ponto tocado). */}
      {!a && <text x={x(logs.length - 1)} y={y(Number(last.load_kg)) - 10} textAnchor={logs.length > 1 ? "end" : "middle"} className="val">{num(Number(last.load_kg))} kg</text>}
      {a && <text x={Math.min(Math.max(x(active!), L + 40), W - R - 40)} y={T - 4} textAnchor="middle" className="val">{num(Number(a.load_kg))} kg{a.reps ? ` × ${a.reps}` : ""} · {fmtDate(a.done_on).slice(0, 5)}</text>}
    </svg>}
    <button type="button" className="pp-link sm" onClick={() => setTable(t => !t)}>{table ? "Ver gráfico" : `Ver em lista (${logs.length} ${logs.length === 1 ? "registro" : "registros"})`}</button>
  </article>;
}
