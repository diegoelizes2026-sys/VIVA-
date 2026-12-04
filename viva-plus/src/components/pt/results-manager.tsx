"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Camera, Eye, EyeOff, Globe, ImagePlus, Pencil, Plus, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Sheet } from "@/components/pt/pt-ui";
import { shrinkPortrait } from "@/lib/image-shrink";

// "Resultados de alunos": o personal cadastra antes e depois (com autorização do aluno) e escolhe o que aparece na página /p/<nome>.

const BUCKET = "viva-partner-results";
const MAX = 20;
type Result = { id: string; title: string; description: string | null; period: string | null; before_path: string; after_path: string; student_consent: boolean; published: boolean; position: number; created_at: string };
type Urls = Record<string, string>;

export function ResultsManager() {
  const sb = useMemo(() => createClient(), []);
  const [list, setList] = useState<Result[] | null>(null);
  const [urls, setUrls] = useState<Urls>({});
  const [slug, setSlug] = useState<string | null>(null);
  const [form, setForm] = useState<Result | "new" | null>(null);
  const [err, setErr] = useState("");

  async function sign(paths: string[]) {
    const need = paths.filter(p => !urls[p]); if (!need.length) return;
    const { data } = await sb.storage.from(BUCKET).createSignedUrls(need, 3600);
    if (data) setUrls(u => { const n = { ...u }; data.forEach(d => { if (d.path && d.signedUrl) n[d.path] = d.signedUrl; }); return n; });
  }

  useEffect(() => {
    sb.from("viva_partner_results").select("*").order("position").order("created_at").then(({ data }) => {
      const l = (data ?? []) as Result[]; setList(l); sign(l.flatMap(r => [r.before_path, r.after_path]));
    });
    sb.rpc("viva_partner_my_page").then(({ data }) => { const d = data as { slug?: string; status?: string } | null; if (d?.slug && d.status === "approved") setSlug(d.slug); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sb]);

  async function patch(r: Result, v: Partial<Result>) {
    setErr("");
    const { error } = await sb.from("viva_partner_results").update({ ...v, updated_at: new Date().toISOString() }).eq("id", r.id);
    if (error) { setErr("Não consegui salvar. Tente de novo."); return; }
    setList(l => (l ?? []).map(x => (x.id === r.id ? { ...x, ...v } : x)));
  }
  async function remove(r: Result) {
    if (!confirm(`Excluir "${r.title}"? As fotos são apagadas e saem da sua página.`)) return;
    const { error } = await sb.from("viva_partner_results").delete().eq("id", r.id);
    if (error) { setErr("Não consegui excluir. Tente de novo."); return; }
    await sb.storage.from(BUCKET).remove([r.before_path, r.after_path]);
    setList(l => (l ?? []).filter(x => x.id !== r.id));
  }
  async function move(i: number, d: -1 | 1) {
    const l = [...(list ?? [])]; const j = i + d; if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]]; const next = l.map((x, k) => ({ ...x, position: k })); setList(next);
    await Promise.all([next[i], next[j]].map(x => sb.from("viva_partner_results").update({ position: x.position }).eq("id", x.id)));
  }
  function saved(r: Result, newUrls: Urls) {
    setForm(null); setUrls(u => ({ ...u, ...newUrls }));
    setList(l => { const has = (l ?? []).some(x => x.id === r.id); return has ? (l ?? []).map(x => (x.id === r.id ? r : x)) : [...(l ?? []), r]; });
  }

  const count = list?.length ?? 0;
  return <div className="pp-stack">
    <div className="pp-page-head"><h1>Resultados de alunos</h1><button type="button" className="pp-btn sm" onClick={() => setForm("new")} disabled={count >= MAX}><Plus size={17} aria-hidden />Novo resultado</button></div>
    <p className="pp-muted">Mostre transformações reais na sua página: foto de antes e de depois, com título e uma descrição curta. Só publique com a autorização do aluno.</p>
    {slug && <a className="pp-card pp-page-row" href={`/p/${slug}#resultados`} target="_blank" rel="noopener noreferrer"><span className="pp-gi t-violet"><Globe size={22} aria-hidden /></span><span><b>Ver como aparece na minha página</b><small>vivamaiss.app.br/p/{slug}</small></span></a>}
    {err && <p className="pp-error" role="alert">{err}</p>}
    {!list ? <p className="pp-muted">Carregando…</p> : !list.length ? <section className="pp-card">
      <div className="pp-empty sm"><Sparkles size={26} aria-hidden /><b>Nenhum resultado ainda</b><span>Cadastre o antes e depois de um aluno que autorizou a publicação. Perfis com resultados reais passam mais confiança.</span></div>
      <button type="button" className="pp-btn" onClick={() => setForm("new")}><Plus size={17} aria-hidden />Cadastrar o primeiro</button>
    </section> : <ul className="pp-results">{list.map((r, i) => <li key={r.id} className={"pp-result" + (r.published ? "" : " off")}>
      <div className="pp-result-pics">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <figure>{urls[r.before_path] ? <img src={urls[r.before_path]} alt={`Antes: ${r.title}`} /> : <span />}<figcaption>Antes</figcaption></figure>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <figure>{urls[r.after_path] ? <img src={urls[r.after_path]} alt={`Depois: ${r.title}`} /> : <span />}<figcaption className="after">Depois</figcaption></figure>
      </div>
      <div className="pp-result-info">
        <div className="pp-offer-top">{r.period && <span className="pp-offer-mode">{r.period}</span>}{r.published ? <em className="pp-badge ok">publicado</em> : <em className="pp-badge none">oculto</em>}</div>
        <b className="pp-offer-name">{r.title}</b>
        {r.description && <small className="pp-muted">{r.description}</small>}
        <small className="pp-result-consent"><ShieldCheck size={13} aria-hidden />Autorização do aluno registrada</small>
      </div>
      <div className="pp-offer-actions">
        <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir"><ArrowUp size={16} /></button>
        <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Descer"><ArrowDown size={16} /></button>
        <button type="button" onClick={() => patch(r, { published: !r.published })} aria-label={r.published ? "Ocultar da página" : "Publicar na página"} title={r.published ? "Ocultar da página" : "Publicar na página"}>{r.published ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        <button type="button" onClick={() => setForm(r)} aria-label="Editar resultado"><Pencil size={16} /></button>
        <button type="button" className="danger" onClick={() => remove(r)} aria-label="Excluir resultado"><Trash2 size={16} /></button>
      </div>
    </li>)}</ul>}
    {count >= MAX && <p className="pp-muted">Você chegou ao limite de {MAX} resultados. Exclua um para cadastrar outro.</p>}
    {form && <ResultForm initial={form === "new" ? null : form} position={count} urls={urls} onClose={() => setForm(null)} onSaved={saved} />}
  </div>;
}

function PhotoPick({ label, url, onPick }: { label: string; url: string | null; onPick: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return <button type="button" className={"pp-result-pick" + (url ? " has" : "")} onClick={() => ref.current?.click()}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {url ? <img src={url} alt="" /> : <span><ImagePlus size={26} aria-hidden /></span>}
    <b>{label}</b><small>{url ? <><Camera size={13} aria-hidden /> Trocar foto</> : "Enviar foto"}</small>
    <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
  </button>;
}

function ResultForm({ initial, position, urls, onClose, onSaved }: { initial: Result | null; position: number; urls: Urls; onClose: () => void; onSaved: (r: Result, urls: Urls) => void }) {
  const sb = useMemo(() => createClient(), []);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [period, setPeriod] = useState(initial?.period ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [published, setPublished] = useState(initial?.published ?? true);
  const [consent, setConsent] = useState(initial?.student_consent ?? false);
  const [before, setBefore] = useState<File | null>(null); const [after, setAfter] = useState<File | null>(null);
  const [prev, setPrev] = useState<{ before: string | null; after: string | null }>({ before: initial ? urls[initial.before_path] ?? null : null, after: initial ? urls[initial.after_path] ?? null : null });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  async function pick(kind: "before" | "after", f: File) {
    setErr("");
    if (f.size > 20 * 1024 * 1024) return setErr("Foto muito grande. Use uma de até 20 MB.");
    try {
      const small = await shrinkPortrait(f);
      if (kind === "before") setBefore(small); else setAfter(small);
      setPrev(p => ({ ...p, [kind]: URL.createObjectURL(small) }));
    } catch { setErr("Não consegui ler essa foto. Tente outra (JPG ou PNG)."); }
  }

  async function upload(f: File, uid: string) {
    const path = `${uid}/${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from(BUCKET).upload(path, f, { contentType: "image/jpeg", upsert: false });
    if (error) throw error;
    return path;
  }

  async function save() {
    if (title.trim().length < 2) return setErr("Dê um título ao resultado. Ex.: “Ana · −12 kg”.");
    if (!initial && (!before || !after)) return setErr("Envie a foto de antes e a de depois.");
    if (!consent) return setErr("Confirme que o aluno autorizou a publicação das fotos.");
    setBusy(true); setErr("");
    const { data: { user } } = await sb.auth.getUser();
    if (!user) { setBusy(false); return setErr("Sua sessão expirou. Entre de novo."); }
    const uploaded: string[] = [];
    try {
      const before_path = before ? await upload(before, user.id) : initial!.before_path; if (before) uploaded.push(before_path);
      const after_path = after ? await upload(after, user.id) : initial!.after_path; if (after) uploaded.push(after_path);
      const row = { title: title.trim().slice(0, 60), period: period.trim().slice(0, 30) || null, description: description.trim().slice(0, 280) || null,
        before_path, after_path, student_consent: true, published };
      const q = initial
        ? sb.from("viva_partner_results").update({ ...row, consent_at: initial.student_consent ? undefined : new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", initial.id)
        : sb.from("viva_partner_results").insert({ ...row, position });
      const { data, error } = await q.select("*").single();
      if (error || !data) throw error ?? new Error("save");
      // Fotos trocadas: apaga as antigas.
      const old = initial ? [before ? initial.before_path : null, after ? initial.after_path : null].filter(Boolean) as string[] : [];
      if (old.length) await sb.storage.from(BUCKET).remove(old);
      const n: Urls = {};
      if (before && prev.before) n[before_path] = prev.before;
      if (after && prev.after) n[after_path] = prev.after;
      onSaved(data as Result, n);
    } catch (e) {
      if (uploaded.length) await sb.storage.from(BUCKET).remove(uploaded);
      const m = (e as { message?: string } | null)?.message ?? "";
      setErr(m.includes("results_limit") ? `Você já tem ${MAX} resultados. Exclua um para cadastrar outro.` : "Não consegui salvar. Confira sua internet e tente de novo.");
    } finally { setBusy(false); }
  }

  return <Sheet title={initial ? "Editar resultado" : "Novo resultado"} onClose={onClose}>
    <div className="pp-form">
      <div className="pp-result-picks">
        <PhotoPick label="Antes" url={prev.before} onPick={f => pick("before", f)} />
        <PhotoPick label="Depois" url={prev.after} onPick={f => pick("after", f)} />
      </div>
      <small className="pp-form-note">As fotos são recortadas no formato retrato (3:4) para ficarem padronizadas na página. Prefira a mesma pose e o mesmo enquadramento.</small>
      <label>Título<input maxLength={60} value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex.: Ana · −12 kg" /></label>
      <label>Tempo de acompanhamento (opcional)<input maxLength={30} value={period} onChange={e => setPeriod(e.target.value)} placeholder="Ex.: 4 meses" /></label>
      <label>Descrição do resultado (opcional)<textarea rows={3} maxLength={280} value={description} onChange={e => setDescription(e.target.value)} placeholder="O objetivo, o que foi feito e o resultado alcançado." /></label>
      <label className="pp-check pp-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />Tenho a autorização do aluno para publicar estas fotos na minha página</label>
      <label className="pp-check"><input type="checkbox" checked={published} onChange={e => setPublished(e.target.checked)} />Mostrar na minha página</label>
      <small className="pp-form-note">Publique só resultados reais. Se o aluno pedir, oculte ou exclua o resultado a qualquer momento.</small>
      {err && <p className="pp-error" role="alert">{err}</p>}
      <button type="button" className="pp-btn" onClick={save} disabled={busy}>{busy ? "Salvando…" : initial ? "Salvar alterações" : "Salvar resultado"}</button>
    </div>
  </Sheet>;
}
