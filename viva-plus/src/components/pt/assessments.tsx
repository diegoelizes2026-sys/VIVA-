"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ClipboardPlus, Ruler, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ASSESSMENT_FIELDS, bmi, fmtDate, num, todayISO, type PtAssessment } from "@/lib/personal-panel";
import { Sheet } from "@/components/pt/pt-ui";

/** Avaliações físicas do aluno: última avaliação com a evolução e o histórico. O personal cria e apaga; o aluno só vê. */
export default function Assessments({ linkId, editable }: { linkId: string; editable: boolean }) {
  const sb = useMemo(() => createClient(), []);
  const [list, setList] = useState<PtAssessment[] | null>(null);
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    sb.from("viva_pt_assessments").select("*").eq("student_link_id", linkId).order("assessed_on", { ascending: false }).order("created_at", { ascending: false })
      .then(({ data }) => setList((data ?? []) as PtAssessment[]));
  }, [sb, linkId]);
  if (!list) return <p className="pp-muted">Carregando avaliações…</p>;

  async function remove(a: PtAssessment) {
    if (!confirm(`Excluir a avaliação de ${fmtDate(a.assessed_on)}?`)) return;
    const { error } = await sb.from("viva_pt_assessments").delete().eq("id", a.id);
    if (!error) setList(l => (l ?? []).filter(x => x.id !== a.id));
  }
  const [last, prev] = list; const first = list[list.length - 1];

  return <div className="pp-stack">
    {editable && <button type="button" className="pp-btn" onClick={() => setAdding(true)}><ClipboardPlus size={18} />Nova avaliação</button>}
    {!list.length ? <div className="pp-empty"><Ruler size={30} aria-hidden /><b>Nenhuma avaliação ainda</b><span>{editable ? "Registre peso, gordura corporal e medidas. O aluno acompanha a evolução no app dele." : "Quando seu personal fizer sua avaliação física, ela aparece aqui com a sua evolução."}</span></div> : <>
      <section className="pp-card">
        <div className="pp-card-head"><h2>Última avaliação</h2><span className="pp-muted">{fmtDate(last.assessed_on)}</span></div>
        {prev && <p className="pp-muted">Comparando com {fmtDate(prev.assessed_on)}{list.length > 2 ? ` e com a primeira (${fmtDate(first.assessed_on)})` : ""}.</p>}
        <div className="pp-measures">
          {bmi(last) != null && <div><span>IMC</span><b>{num(bmi(last))}</b></div>}
          {ASSESSMENT_FIELDS.filter(f => last[f.key] != null).map(f => {
            const v = Number(last[f.key]); const p = prev?.[f.key] != null ? Number(prev[f.key]) : null; const d = p != null ? Math.round((v - p) * 10) / 10 : null;
            const good = d == null || d === 0 || !f.better ? null : f.better === "lower" ? d < 0 : d > 0;
            return <div key={f.key}><span>{f.label}</span><b>{num(v)} <small>{f.unit}</small></b>
              {d != null && d !== 0 && <em className={good == null ? "" : good ? "up" : "down"}>{d > 0 ? <TrendingUp size={13} aria-hidden /> : <TrendingDown size={13} aria-hidden />}{d > 0 ? "+" : ""}{num(d)}</em>}</div>;
          })}
        </div>
        {last.notes && <p className="pp-ex-obs"><b>Observações:</b> {last.notes}</p>}
        {editable && <button type="button" className="pp-text-danger" onClick={() => remove(last)}><Trash2 size={15} />Excluir esta avaliação</button>}
      </section>
      {list.length > 1 && <section className="pp-card">
        <h2>Histórico</h2>
        <ul className="pp-history">{list.slice(1).map(a => <li key={a.id}><b>{fmtDate(a.assessed_on)}</b><span>{[a.weight_kg != null && `${num(a.weight_kg)} kg`, a.body_fat_pct != null && `${num(a.body_fat_pct)}% gordura`, a.waist_cm != null && `cintura ${num(a.waist_cm)} cm`].filter(Boolean).join(" · ") || "Medidas registradas"}</span>
          {editable && <button type="button" className="pp-link" onClick={() => remove(a)}>Excluir</button>}</li>)}</ul>
      </section>}
    </>}
    {adding && <AssessmentForm linkId={linkId} last={last} onClose={() => setAdding(false)} onSaved={a => { setList(l => [a, ...(l ?? [])].sort((x, y) => y.assessed_on.localeCompare(x.assessed_on))); setAdding(false); }} />}
  </div>;
}

function AssessmentForm({ linkId, last, onClose, onSaved }: { linkId: string; last?: PtAssessment; onClose: () => void; onSaved: (a: PtAssessment) => void }) {
  const [date, setDate] = useState(todayISO());
  const [v, setV] = useState<Record<string, string>>(() => { const r: Record<string, string> = {}; if (last?.height_cm) r.height_cm = String(last.height_cm).replace(".", ","); return r; });
  const [notes, setNotes] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    const row: Record<string, unknown> = { student_link_id: linkId, assessed_on: date, notes: notes.trim() || null };
    for (const f of ASSESSMENT_FIELDS) {
      const raw = (v[f.key] ?? "").trim().replace(",", ".");
      if (!raw) { row[f.key] = null; continue; }
      const n = Number(raw); if (!Number.isFinite(n) || n <= 0) { setErr(`${f.label}: valor inválido.`); return; }
      row[f.key] = f.key === "resting_hr" ? Math.round(n) : Math.round(n * 10) / 10;
    }
    if (ASSESSMENT_FIELDS.every(f => row[f.key] == null) && !row.notes) { setErr("Preencha pelo menos uma medida."); return; }
    setBusy(true);
    const sb = createClient(); const { data: { user } } = await sb.auth.getUser();
    const { data, error } = await sb.from("viva_pt_assessments").insert({ ...row, trainer_id: user?.id }).select("*").single();
    setBusy(false);
    if (error || !data) { console.error("VIVA pt assessment", error); setErr("Não consegui salvar. Confira se as medidas estão em números (ex.: 72,5)."); return; }
    onSaved(data as PtAssessment);
  }
  return <Sheet title="Nova avaliação física" onClose={onClose}>
    <form className="pp-form" onSubmit={submit}>
      <label>Data da avaliação<input type="date" value={date} max={todayISO()} onChange={e => setDate(e.target.value)} required /></label>
      <div className="pp-grid3">{ASSESSMENT_FIELDS.map(f => <label key={f.key}>{f.label} ({f.unit})<input inputMode="decimal" maxLength={6} value={v[f.key] ?? ""} onChange={e => setV({ ...v, [f.key]: e.target.value.replace(/[^\d.,]/g, "") })} placeholder={last?.[f.key] != null ? num(last[f.key] as number) : ""} /></label>)}</div>
      <label>Observações<textarea className="pp-notes sm" maxLength={1000} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Ex.: postura, mobilidade, metas para a próxima avaliação" /></label>
      <small className="pp-muted">Deixe em branco o que não mediu. O valor cinza é o da última avaliação.</small>
      {err && <p className="pp-error" role="alert">{err}</p>}
      <button className="pp-btn" disabled={busy}>{busy ? "Salvando…" : "Salvar avaliação"}</button>
    </form>
  </Sheet>;
}
