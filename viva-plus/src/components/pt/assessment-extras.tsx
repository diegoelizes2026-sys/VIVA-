"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, GitCompare, LineChart, ShieldCheck, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ASSESSMENT_FIELDS, bmi, fmtDate, num, postureLabel, todayISO, type PtAssessment } from "@/lib/personal-panel";

// ---------------------------------------------------------------- Consentimento (dados de saúde e fotos)
export type Consent = { at: string | null; by: "aluno" | "personal" | null };

export function useConsent(linkId: string, trainer: boolean) {
  const sb = useMemo(() => createClient(), []);
  const [c, setC] = useState<Consent | null>(null);
  const load = () => (trainer
    ? sb.from("viva_pt_students").select("health_consent_at,health_consent_by").eq("id", linkId).maybeSingle().then(({ data }) => setC({ at: data?.health_consent_at ?? null, by: data?.health_consent_by ?? null }))
    : sb.rpc("viva_pt_my_profile", { p_link: linkId }).then(({ data }) => { const d = data as { health_consent_at?: string | null; health_consent_by?: Consent["by"] } | null; setC({ at: d?.health_consent_at ?? null, by: d?.health_consent_by ?? null }); }));
  useEffect(() => { load(); }, [linkId]); // eslint-disable-line react-hooks/exhaustive-deps
  return { consent: c, reload: load };
}

/** Pede ou mostra a autorização do aluno para dados de saúde e fotos de evolução. */
export function ConsentCard({ linkId, trainer, consent, onChange }: { linkId: string; trainer: boolean; consent: Consent | null; onChange: () => void }) {
  const sb = useMemo(() => createClient(), []);
  const [busy, setBusy] = useState(false);
  if (!consent) return null;
  async function give(v: boolean) {
    if (!v && !confirm("Retirar a autorização? Seu personal não poderá mais enviar fotos de evolução. As fotos já enviadas continuam guardadas até ele apagar.")) return;
    setBusy(true); await sb.rpc("viva_pt_student_consent", { p_link: linkId, p_give: v }); setBusy(false); onChange();
  }
  async function record() {
    if (!confirm("Confirma que o aluno autorizou pessoalmente o registro dos dados de saúde e das fotos de evolução?")) return;
    setBusy(true); await sb.rpc("viva_pt_record_consent", { p_link: linkId }); setBusy(false); onChange();
  }
  if (consent.at) return <p className="pp-consent ok"><ShieldCheck size={16} aria-hidden />
    {trainer ? `Autorização para dados de saúde e fotos ${consent.by === "aluno" ? "dada pelo aluno no app" : "registrada por você"} em ${new Date(consent.at).toLocaleDateString("pt-BR")}.`
      : <>Você autorizou seu personal a registrar seus dados de saúde e fotos de evolução. <button type="button" className="pp-link" disabled={busy} onClick={() => give(false)}>Retirar autorização</button></>}
  </p>;
  return <section className="pp-card pp-consent-card">
    <h2><ShieldCheck size={18} aria-hidden /> Autorização para dados de saúde</h2>
    {trainer ? <>
      <p className="pp-muted">Para guardar fotos de evolução, o aluno precisa autorizar (são dados sensíveis pela LGPD). Ele autoriza no app, em Evolução. Se ele não usa o app, registre a autorização que ele deu pessoalmente.</p>
      <button type="button" className="pp-btn ghost sm" disabled={busy} onClick={record}>Registrar autorização dada pessoalmente</button>
    </> : <>
      <p className="pp-muted">Autorize seu personal a registrar suas medidas, a avaliação postural e as fotos de evolução. Só você e ele veem. Você pode retirar quando quiser.</p>
      <button type="button" className="pp-btn sm" disabled={busy} onClick={() => give(true)}>Autorizar</button>
    </>}
  </section>;
}

// ---------------------------------------------------------------- Gráfico de evolução (uma medida por vez)
const CHART_KEYS = ["weight_kg", "body_fat_pct", "waist_cm", "muscle_kg", "abdomen_cm", "hip_cm", "arm_cm", "thigh_cm"] as const;

export function EvolutionChart({ list }: { list: PtAssessment[] }) {
  const options = ASSESSMENT_FIELDS.filter(f => (CHART_KEYS as readonly string[]).includes(f.key as string) && list.filter(a => a[f.key] != null).length >= 2);
  const [key, setKey] = useState(options[0]?.key);
  const [hover, setHover] = useState<number | null>(null);
  const field = options.find(f => f.key === key) ?? options[0];
  if (!field) return null;
  const pts = list.filter(a => a[field.key] != null).slice().sort((a, b) => a.assessed_on.localeCompare(b.assessed_on)).map(a => ({ d: a.assessed_on, v: Number(a[field.key]) }));
  const W = 340, H = 170, L = 38, R = 12, T = 14, B = 26;
  const vs = pts.map(p => p.v); let lo = Math.min(...vs), hi = Math.max(...vs);
  const pad = Math.max((hi - lo) * 0.15, hi * 0.01, 0.5); lo -= pad; hi += pad;
  const t0 = Date.parse(pts[0].d), t1 = Date.parse(pts[pts.length - 1].d) || t0 + 1;
  const x = (d: string) => L + ((Date.parse(d) - t0) / Math.max(t1 - t0, 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1];
  const path = pts.map((p, i) => `${i ? "L" : "M"}${x(p.d).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const first = pts[0], last = pts[pts.length - 1]; const diff = Math.round((last.v - first.v) * 10) / 10;
  const hp = hover != null ? pts[hover] : null;
  function move(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0; pts.forEach((p, i) => { if (Math.abs(x(p.d) - px) < Math.abs(x(pts[best].d) - px)) best = i; }); setHover(best);
  }
  return <section className="pp-card">
    <div className="pp-card-head"><h2><LineChart size={18} aria-hidden /> Evolução: {field.label.toLowerCase()}</h2><span className="pp-muted">{diff > 0 ? "+" : ""}{num(diff)} {field.unit} desde {fmtDate(first.d)}</span></div>
    {options.length > 1 && <div className="pp-chips" role="group" aria-label="Medida do gráfico">{options.map(f => <button key={String(f.key)} type="button" className={f.key === field.key ? "sel" : ""} onClick={() => { setKey(f.key); setHover(null); }}>{f.label}</button>)}</div>}
    <div className="pp-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${field.label}: de ${num(first.v)} ${field.unit} em ${fmtDate(first.d)} para ${num(last.v)} ${field.unit} em ${fmtDate(last.d)}`} onPointerMove={move} onPointerLeave={() => setHover(null)} onPointerDown={move}>
        {ticks.map((t, i) => <g key={i}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 6} y={y(t) + 4} textAnchor="end" className="tick">{num(Math.round(t * 10) / 10)}</text></g>)}
        <text x={L} y={H - 6} className="tick">{fmtDate(first.d).slice(0, 5)}</text>
        <text x={W - R} y={H - 6} textAnchor="end" className="tick">{fmtDate(last.d).slice(0, 5)}</text>
        <path d={path} className="line" />
        {pts.map((p, i) => <circle key={p.d + i} cx={x(p.d)} cy={y(p.v)} r={hover === i ? 6 : 4.5} className="dot" />)}
        {hp && <line x1={x(hp.d)} x2={x(hp.d)} y1={T} y2={H - B} className="cross" />}
      </svg>
      {hp && <div className="pp-chart-tip" style={{ left: `${(x(hp.d) / W) * 100}%` }}><b>{num(hp.v)} {field.unit}</b><small>{fmtDate(hp.d)}</small></div>}
    </div>
    <details className="pp-chart-table"><summary>Ver em tabela</summary><table><thead><tr><th>Data</th><th>{field.label} ({field.unit})</th></tr></thead><tbody>{pts.map(p => <tr key={p.d}><td>{fmtDate(p.d)}</td><td>{num(p.v)}</td></tr>)}</tbody></table></details>
  </section>;
}

// ---------------------------------------------------------------- Comparar duas avaliações
export function CompareAssessments({ list }: { list: PtAssessment[] }) {
  const sorted = list.slice().sort((a, b) => a.assessed_on.localeCompare(b.assessed_on));
  const [aId, setA] = useState(sorted[0]?.id); const [bId, setB] = useState(sorted[sorted.length - 1]?.id);
  if (sorted.length < 2) return null;
  const A = sorted.find(x => x.id === aId) ?? sorted[0], Bv = sorted.find(x => x.id === bId) ?? sorted[sorted.length - 1];
  const rows = [{ key: "imc", label: "IMC", unit: "", a: bmi(A), b: bmi(Bv), better: undefined as "lower" | "higher" | undefined },
    ...ASSESSMENT_FIELDS.map(f => ({ key: String(f.key), label: f.label, unit: f.unit, a: A[f.key] != null ? Number(A[f.key]) : null, b: Bv[f.key] != null ? Number(Bv[f.key]) : null, better: f.better }))]
    .filter(r => r.a != null || r.b != null);
  const opt = (x: PtAssessment) => <option key={x.id} value={x.id}>{fmtDate(x.assessed_on)}</option>;
  return <section className="pp-card">
    <h2><GitCompare size={18} aria-hidden /> Comparar avaliações</h2>
    <div className="pp-row">
      <label className="pp-cmp-sel">De<select value={A.id} onChange={e => setA(e.target.value)}>{sorted.map(opt)}</select></label>
      <label className="pp-cmp-sel">Para<select value={Bv.id} onChange={e => setB(e.target.value)}>{sorted.map(opt)}</select></label>
    </div>
    <table className="pp-cmp"><thead><tr><th>Medida</th><th>{fmtDate(A.assessed_on).slice(0, 5)}</th><th>{fmtDate(Bv.assessed_on).slice(0, 5)}</th><th>Diferença</th></tr></thead>
      <tbody>{rows.map(r => { const d = r.a != null && r.b != null ? Math.round((r.b - r.a) * 10) / 10 : null; const good = d == null || d === 0 || !r.better ? null : r.better === "lower" ? d < 0 : d > 0;
        return <tr key={r.key}><td>{r.label}{r.unit ? <small> {r.unit}</small> : null}</td><td>{r.a != null ? num(r.a) : "—"}</td><td>{r.b != null ? num(r.b) : "—"}</td>
          <td className={good == null ? "" : good ? "good" : "bad"}>{d == null ? "—" : `${d > 0 ? "+" : ""}${num(d)}`}{good != null && <span className="pp-sr">{good ? " (melhorou)" : " (piorou)"}</span>}</td></tr>; })}</tbody></table>
    {(A.posture?.length || Bv.posture?.length) ? <p className="pp-muted">Postura em {fmtDate(Bv.assessed_on)}: {Bv.posture?.length ? Bv.posture.map(postureLabel).join(", ") : "sem desvios marcados"}.</p> : null}
  </section>;
}

// ---------------------------------------------------------------- Fotos de evolução
type Photo = { id: string; pose: "frente" | "lado" | "costas" | "outra"; path: string; taken_on: string; url?: string };
const POSES: { id: Photo["pose"]; label: string }[] = [{ id: "frente", label: "Frente" }, { id: "lado", label: "Lado" }, { id: "costas", label: "Costas" }];

async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file); const max = 1280; const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error("foto"))), "image/jpeg", 0.85));
}

export function ProgressPhotos({ linkId, trainer, consent }: { linkId: string; trainer: boolean; consent: Consent | null }) {
  const sb = useMemo(() => createClient(), []);
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [pose, setPose] = useState<Photo["pose"]>("frente");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const load = async () => {
    const { data } = await sb.from("viva_pt_progress_photos").select("id,pose,path,taken_on").eq("student_link_id", linkId).order("taken_on", { ascending: false }).limit(60);
    const list = (data ?? []) as Photo[];
    if (list.length) {
      const { data: signed } = await sb.storage.from("viva-pt-progress").createSignedUrls(list.map(p => p.path), 600);
      const m = new Map((signed ?? []).map(s => [s.path, s.signedUrl]));
      list.forEach(p => { p.url = m.get(p.path) ?? undefined; });
    }
    setPhotos(list);
  };
  useEffect(() => { load(); }, [linkId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function upload(file?: File) {
    if (!file) return; setErr("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setErr("Envie uma foto (JPG, PNG ou WebP)."); return; }
    setBusy(true);
    try {
      const { data: { user } } = await sb.auth.getUser();
      const path = `${user?.id}/${linkId}/${crypto.randomUUID()}.jpg`;
      const up = await sb.storage.from("viva-pt-progress").upload(path, await shrink(file), { contentType: "image/jpeg", upsert: false });
      if (up.error) throw up.error;
      const { error } = await sb.from("viva_pt_progress_photos").insert({ student_link_id: linkId, pose, path, taken_on: todayISO() });
      if (error) { await sb.storage.from("viva-pt-progress").remove([path]); throw error; }
      await load();
    } catch (e) { console.error("VIVA pt progress photo", e); setErr("Não consegui enviar a foto. Confira se o aluno autorizou e tente de novo."); }
    setBusy(false); if (input.current) input.current.value = "";
  }
  async function remove(p: Photo) {
    if (!confirm("Apagar esta foto?")) return;
    const { error } = await sb.from("viva_pt_progress_photos").delete().eq("id", p.id);
    if (!error) { await sb.storage.from("viva-pt-progress").remove([p.path]); setPhotos(l => (l ?? []).filter(x => x.id !== p.id)); }
  }

  if (!photos) return null;
  if (!trainer && photos.length === 0) return null;
  const byPose = (ps: Photo["pose"]) => photos.filter(p => p.pose === ps);
  const pairs = POSES.map(ps => { const l = byPose(ps.id); return { ...ps, first: l[l.length - 1], last: l[0] }; }).filter(x => x.first && x.last && x.first.id !== x.last.id);
  return <section className="pp-card">
    <div className="pp-card-head"><h2><Camera size={18} aria-hidden /> Fotos de evolução</h2><span className="pp-muted">{photos.length}</span></div>
    {trainer && (consent?.at ? <div className="pp-photo-up">
      <div className="pp-chips" role="group" aria-label="Posição da foto">{POSES.map(p => <button key={p.id} type="button" className={pose === p.id ? "sel" : ""} onClick={() => setPose(p.id)}>{p.label}</button>)}</div>
      <button type="button" className="pp-btn sm" disabled={busy} onClick={() => input.current?.click()}><Camera size={16} aria-hidden />{busy ? "Enviando…" : "Tirar ou enviar foto"}</button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={e => upload(e.target.files?.[0])} />
    </div> : <p className="pp-muted">As fotos ficam liberadas depois da autorização do aluno.</p>)}
    {err && <p className="pp-error" role="alert">{err}</p>}
    {pairs.length > 0 && <div className="pp-photo-compare">{pairs.map(p => <figure key={p.id}>
      <figcaption>{p.label}: antes e agora</figcaption>
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.first!.url} alt={`${p.label} em ${fmtDate(p.first!.taken_on)}`} /><small>{fmtDate(p.first!.taken_on)}</small></div>
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.last!.url} alt={`${p.label} em ${fmtDate(p.last!.taken_on)}`} /><small>{fmtDate(p.last!.taken_on)}</small></div>
    </figure>)}</div>}
    {photos.length > 0 ? <ul className="pp-photo-grid">{photos.map(p => <li key={p.id}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.url} alt={`${POSES.find(x => x.id === p.pose)?.label ?? "Foto"} em ${fmtDate(p.taken_on)}`} loading="lazy" />
      <small>{POSES.find(x => x.id === p.pose)?.label ?? "Outra"} · {fmtDate(p.taken_on)}</small>
      {trainer && <button type="button" className="pp-icon-btn danger" onClick={() => remove(p)} aria-label="Apagar foto"><Trash2 size={15} /></button>}
    </li>)}</ul> : trainer && consent?.at ? <p className="pp-muted">Nenhuma foto ainda. Tire frente, lado e costas sempre no mesmo lugar e com a mesma luz para comparar melhor.</p> : null}
  </section>;
}
