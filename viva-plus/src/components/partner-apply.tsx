"use client";
import { useEffect, useState, type FormEvent } from "react";
import PartnerAnamnese from "@/components/partner-anamnese";
import PartnerExercises from "@/components/partner-exercises";
import { BadgeCheck, Camera, Check, CheckCircle2, Clock3, Copy, ExternalLink, Eye, MapPin, Plus, Trash2, X } from "lucide-react";

type Mode = "online" | "presencial" | "domicilio";
type Profile = {
  display_name: string; cref: string; city: string; state: string; instagram: string | null; whatsapp: string | null; photo_url: string | null;
  bio: string | null; desired_code: string | null; status: "pending" | "approved" | "rejected"; reviewer: boolean; admin_note: string | null;
  page_headline?: string | null; page_about?: string | null; page_specialties?: string[] | null; page_modes?: Mode[] | null; page_published?: boolean | null; page_views?: number | null;
};
const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];
const MODES: { id: Mode; label: string }[] = [{ id: "online", label: "Online" }, { id: "presencial", label: "Presencial" }, { id: "domicilio", label: "Na casa do aluno" }];
const SUGGESTED = ["Emagrecimento", "Hipertrofia", "Treino funcional", "Treino em casa", "Idosos", "Gestantes", "Corrida", "Reabilitação"];

async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d"); if (!ctx) { bitmap.close(); return file; }
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 512, 512); bitmap.close();
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error("foto"))), "image/jpeg", 0.85));
  return new File([blob], "foto.jpg", { type: "image/jpeg" });
}
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();

/** Área do Personal (pessoa logada): cadastro, foto, dados e página de divulgação. */
export default function PartnerApply() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [tab, setTab] = useState<"pagina" | "anamnese" | "exercicios" | "dados">("pagina");
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);

  const load = () => fetch("/api/partners/apply", { cache: "no-store" }).then(r => r.json()).then(d => {
    setProfile((d.profile as Profile | null) ?? null); setCode(d.code ?? null);
  }).catch(() => null).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  if (loading) return <p className="pa-muted">Carregando…</p>;
  if (!profile) return <DataForm profile={null} onSaved={load} />;

  const pageUrl = code && origin ? `${origin}/personal/${code}` : "";
  const invite = code && origin ? `${origin}/cadastro?convite=${code}` : "";
  return <div className="pa-area">
    <StatusCard profile={profile} pageUrl={pageUrl} invite={invite} onPhoto={load} />
    <div className="pa-tabs" role="tablist" aria-label="Área do personal">
      {([["pagina", "Minha página"], ["anamnese", "Anamnese"], ["exercicios", "Exercícios"], ["dados", "Meus dados"]] as const).map(([id, label]) =>
        <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}</button>)}
    </div>
    {tab === "pagina" && <PageEditor profile={profile} pageUrl={pageUrl} onSaved={load} />}
    {tab === "anamnese" && <PartnerAnamnese approved={profile.status === "approved"} personalName={profile.display_name} />}
    {tab === "exercicios" && <PartnerExercises />}
    {tab === "dados" && <DataForm profile={profile} onSaved={() => { load(); setTab("pagina"); }} />}
  </div>;
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 2000); } catch { /* sem permissão */ } }}>{ok ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {ok ? "Copiado" : label}</button>;
}

/** Topo: situação do cadastro, foto (trocar/remover na hora) e links. */
function StatusCard({ profile, pageUrl, invite, onPhoto }: { profile: Profile; pageUrl: string; invite: string; onPhoto: () => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function change(file: File | null) {
    if (!file) return; setErr(""); setBusy(true);
    try {
      const body = new FormData(); body.append("photo", await shrink(file));
      const r = await fetch("/api/partners/photo", { method: "POST", body }); const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error || "Não consegui trocar a foto."); else onPhoto();
    } catch { setErr("Não consegui ler essa foto. Tente outra."); }
    setBusy(false);
  }
  async function remove() {
    if (!confirm("Remover sua foto de perfil?")) return; setErr(""); setBusy(true);
    const r = await fetch("/api/partners/photo", { method: "DELETE" }); const j = await r.json().catch(() => ({}));
    if (!r.ok) setErr(j.error || "Não consegui remover a foto."); else onPhoto();
    setBusy(false);
  }
  const approved = profile.status === "approved";
  return <section className="pa-status">
    <div className="pa-me">
      <div className="pa-me-photo">
        <label className="pa-avatar" aria-label="Trocar foto de perfil">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {profile.photo_url ? <img src={profile.photo_url} alt="Sua foto" /> : <span className="pa-ini">{initials(profile.display_name)}</span>}
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => { change(e.target.files?.[0] ?? null); e.target.value = ""; }} />
        </label>
        <div className="pa-photo-btns">
          <label className="pa-mini">{busy ? "Enviando…" : <><Camera size={14} aria-hidden /> {profile.photo_url ? "Trocar foto" : "Colocar foto"}</>}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => { change(e.target.files?.[0] ?? null); e.target.value = ""; }} /></label>
          {profile.photo_url && <button type="button" className="pa-mini ghost" disabled={busy} onClick={remove}><Trash2 size={14} aria-hidden /> Remover</button>}
        </div>
      </div>
      <div className="pa-me-info">
        <b>{profile.display_name}</b>
        <small><BadgeCheck size={14} aria-hidden /> CREF {profile.cref}</small>
        <small><MapPin size={14} aria-hidden /> {profile.city}/{profile.state}</small>
        {approved ? <span className="pa-badge ok"><CheckCircle2 size={14} aria-hidden /> Parceiro aprovado</span>
          : profile.status === "pending" ? <span className="pa-badge"><Clock3 size={14} aria-hidden /> Em análise</span>
          : <span className="pa-badge no">Não aprovado</span>}
      </div>
    </div>
    {err && <p className="pa-error" role="alert">{err}</p>}
    {approved ? <>
      <p>Seu perfil aparece para os usuários de <b>{profile.city}/{profile.state}</b>{profile.reviewer ? " e você é o responsável pela revisão dos treinos do app" : ""}.</p>
      {pageUrl && <div className="pa-link"><span>{pageUrl}</span><CopyButton text={pageUrl} label="Copiar" /><a href={pageUrl} target="_blank" rel="noopener noreferrer" aria-label="Abrir minha página"><ExternalLink size={16} aria-hidden /></a></div>}
      {pageUrl && <div className="pa-share">
        <a className="pa-wa" href={`https://wa.me/?text=${encodeURIComponent(`Conheça meu trabalho como personal e organize seu dinheiro com a VIVA+: ${pageUrl}`)}`} target="_blank" rel="noopener noreferrer">Divulgar no WhatsApp</a>
        {typeof profile.page_views === "number" && <span className="pa-views"><Eye size={15} aria-hidden /> {profile.page_views} {profile.page_views === 1 ? "visita" : "visitas"} na página</span>}
      </div>}
      {invite && <p className="pa-muted">Link direto de convite: <span className="pa-code">{invite}</span></p>}
      <p className="pa-muted">Você ganha <b>R$ 10 por assinante do Pro</b> pelo seu link, sem limite, e <b>R$ 50 de bônus a cada 10 assinantes</b>. Acompanhe e saque em <a href="/indique">Indique e ganhe</a>.</p>
    </> : profile.status === "pending" ? <p>Vamos conferir seu CREF e aprovar em até 2 dias úteis. Enquanto isso, já pode montar sua página de divulgação: ela entra no ar quando o cadastro for aprovado.</p>
      : <p>{profile.admin_note || "Confira os dados (principalmente o CREF) em “Meus dados” e envie de novo."}</p>}
  </section>;
}

/** Editor da página pública /personal/CODIGO, com prévia ao vivo. */
function PageEditor({ profile, pageUrl, onSaved }: { profile: Profile; pageUrl: string; onSaved: () => void }) {
  const [headline, setHeadline] = useState(profile.page_headline || "");
  const [about, setAbout] = useState(profile.page_about || "");
  const [specs, setSpecs] = useState<string[]>(profile.page_specialties || []);
  const [modes, setModes] = useState<Mode[]>(profile.page_modes || []);
  const [published, setPublished] = useState(profile.page_published !== false);
  const [newSpec, setNewSpec] = useState("");
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const unsupported = profile.page_published === undefined;

  const addSpec = (s: string) => { const v = s.trim().slice(0, 30); if (!v || specs.length >= 6 || specs.some(x => x.toLowerCase() === v.toLowerCase())) return; setSpecs([...specs, v]); setNewSpec(""); };
  const toggleMode = (m: Mode) => setModes(modes.includes(m) ? modes.filter(x => x !== m) : [...modes, m]);

  async function save(e: FormEvent) {
    e.preventDefault(); setErr(""); setMsg(""); setBusy(true);
    const r = await fetch("/api/partners/page", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ headline, about, specialties: specs, modes, published }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(j.error || "Não consegui salvar."); return; }
    setMsg(profile.status === "approved" ? (published ? "Página salva e no ar!" : "Página salva. Ela está escondida.") : "Página salva. Entra no ar quando o cadastro for aprovado.");
    onSaved();
  }

  if (unsupported) return <p className="pa-muted">A página de divulgação estará disponível em instantes. Tente de novo mais tarde.</p>;
  return <div className="pa-editor">
    <form className="pa-form" onSubmit={save}>
      <label>Título da página<input maxLength={90} value={headline} onChange={e => setHeadline(e.target.value)} placeholder="Ex.: Emagreça treinando 3x por semana, sem sair de casa" /><small className="pa-count">{headline.length}/90</small></label>
      <label>Sobre mim<textarea maxLength={600} rows={5} value={about} onChange={e => setAbout(e.target.value)} placeholder="Conte sua formação, sua experiência e como é seu acompanhamento." /><small className="pa-count">{about.length}/600</small></label>
      <fieldset className="pa-fs">
        <legend>Especialidades <small>(até 6)</small></legend>
        {specs.length > 0 && <ul className="pa-chips">{specs.map(s => <li key={s}>{s}<button type="button" aria-label={`Remover ${s}`} onClick={() => setSpecs(specs.filter(x => x !== s))}><X size={13} aria-hidden /></button></li>)}</ul>}
        {specs.length < 6 && <div className="pa-add">
          <input value={newSpec} maxLength={30} onChange={e => setNewSpec(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addSpec(newSpec); } }} placeholder="Digite e toque em Adicionar" aria-label="Nova especialidade" />
          <button type="button" className="pa-mini" onClick={() => addSpec(newSpec)}><Plus size={14} aria-hidden /> Adicionar</button>
        </div>}
        {specs.length < 6 && <div className="pa-sugg">{SUGGESTED.filter(s => !specs.some(x => x.toLowerCase() === s.toLowerCase())).map(s => <button type="button" key={s} onClick={() => addSpec(s)}>+ {s}</button>)}</div>}
      </fieldset>
      <fieldset className="pa-fs">
        <legend>Como você atende</legend>
        <div className="pa-modes">{MODES.map(m => <label key={m.id} className={modes.includes(m.id) ? "on" : ""}><input type="checkbox" checked={modes.includes(m.id)} onChange={() => toggleMode(m.id)} /> {m.label}</label>)}</div>
      </fieldset>
      <label className="pa-check"><input type="checkbox" checked={published} onChange={e => setPublished(e.target.checked)} /> Deixar minha página no ar (desmarque para escondê-la)</label>
      <p className="pa-muted">Nome, foto, CREF, cidade, Instagram e WhatsApp vêm de “Meus dados”.</p>
      {err && <p className="pa-error" role="alert">{err}</p>}
      {msg && <p className="pa-ok" role="status">{msg}</p>}
      <div className="pa-cta"><button className="pa-btn" disabled={busy}>{busy ? "Salvando…" : "Salvar página"}</button>{pageUrl && profile.status === "approved" && <a className="pa-ghost" href={pageUrl} target="_blank" rel="noopener noreferrer">Ver minha página</a>}</div>
    </form>

    <aside className="pa-preview" aria-label="Prévia da página">
      <span className="pa-preview-tag">PRÉVIA</span>
      <div className="pa-pv-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {profile.photo_url ? <img src={profile.photo_url} alt="" /> : <span className="pa-ini">{initials(profile.display_name)}</span>}
        <b>{profile.display_name}</b>
        <small>CREF {profile.cref} · {profile.city}/{profile.state}</small>
        {(headline || profile.bio) && <p>{headline || profile.bio}</p>}
        {modes.length > 0 && <div className="pa-pv-modes">{MODES.filter(m => modes.includes(m.id)).map(m => <span key={m.id}>{m.label}</span>)}</div>}
        {profile.whatsapp && <span className="pa-pv-wa">Falar no WhatsApp</span>}
      </div>
      {about && <div className="pa-pv-sec"><b>Sobre mim</b><p>{about}</p></div>}
      {specs.length > 0 && <div className="pa-pv-sec"><b>Especialidades</b><div className="pa-pv-chips">{specs.map(s => <span key={s}>{s}</span>)}</div></div>}
      <div className="pa-pv-viva">Convite VIVA+: 7 dias de Pro grátis</div>
    </aside>
  </div>;
}

/** Cadastro inicial e edição dos dados (nome, CREF, cidade, contatos, foto). */
function DataForm({ profile, onSaved }: { profile: Profile | null; onSaved: () => void }) {
  const [f, setF] = useState({
    display_name: profile?.display_name || "", cref: profile?.cref || "", city: profile?.city || "", state: profile?.state || "CE",
    instagram: profile?.instagram ? "@" + profile.instagram : "", whatsapp: profile?.whatsapp ? profile.whatsapp.replace(/^55/, "") : "",
    bio: profile?.bio || "", desired_code: profile?.desired_code || "",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(profile?.photo_url || null);
  const [consent, setConsent] = useState(Boolean(profile));
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  async function pick(file: File | null) {
    if (!file) return;
    try { const small = await shrink(file); setPhoto(small); setPreview(URL.createObjectURL(small)); } catch { setErr("Não consegui ler essa foto. Tente outra."); }
  }
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    if (!consent) { setErr("Marque a autorização para mostrarmos seus dados no app."); return; }
    setBusy(true);
    const body = new FormData();
    Object.entries(f).forEach(([k, v]) => body.append(k, v));
    body.append("consent", "true");
    if (photo) body.append("photo", photo);
    const r = await fetch("/api/partners/apply", { method: "POST", body });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(j.error || "Não consegui enviar."); return; }
    setPhoto(null); onSaved();
  }
  const reanalysis = profile?.status === "approved" && (f.cref.trim().toUpperCase() !== profile.cref || f.city.trim().toLowerCase() !== profile.city.toLowerCase() || f.state !== profile.state);

  return <form className="pa-form" onSubmit={submit}>
    {!profile && <div className="pa-photo">
      <label className="pa-avatar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview ? <img src={preview} alt="Sua foto" /> : <Camera aria-hidden />}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => pick(e.target.files?.[0] ?? null)} />
      </label>
      <span>Foto de perfil<small>Rosto bem visível. Aparece no app para os alunos.</small></span>
    </div>}
    <label>Nome profissional<input required maxLength={80} value={f.display_name} onChange={e => setF({ ...f, display_name: e.target.value })} placeholder="Ex.: João Silva Personal" /></label>
    <label>CREF<input required maxLength={30} value={f.cref} onChange={e => setF({ ...f, cref: e.target.value.toUpperCase() })} placeholder="Ex.: 012345-G/CE" /></label>
    <div className="pa-row">
      <label>Cidade<input required maxLength={80} value={f.city} onChange={e => setF({ ...f, city: e.target.value })} placeholder="Ex.: Aquiraz" /></label>
      <label className="pa-uf">UF<select value={f.state} onChange={e => setF({ ...f, state: e.target.value })}>{UFS.map(u => <option key={u}>{u}</option>)}</select></label>
    </div>
    {reanalysis && <p className="pa-warn">Mudar CREF ou cidade manda seu cadastro para nova análise (até 2 dias úteis). Nesse tempo seu perfil e sua página saem do ar.</p>}
    <div className="pa-row">
      <label>Instagram<input maxLength={31} value={f.instagram} onChange={e => setF({ ...f, instagram: e.target.value })} placeholder="@seuperfil" /></label>
      <label>WhatsApp<input inputMode="tel" maxLength={20} value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} placeholder="(85) 99999-0000" /></label>
    </div>
    <label>Frase curta sobre seu trabalho<input maxLength={160} value={f.bio} onChange={e => setF({ ...f, bio: e.target.value })} placeholder="Ex.: Treino em casa e emagrecimento, online e presencial" /></label>
    {!profile && <label>Código do seu link (opcional)<input maxLength={12} value={f.desired_code} onChange={e => setF({ ...f, desired_code: e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase() })} placeholder="Ex.: JOAO10" /></label>}
    <label className="pa-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> Autorizo a VIVA+ a mostrar no app e na minha página de divulgação meu nome, foto, CREF, cidade, Instagram e WhatsApp. Posso pedir para sair a qualquer momento.</label>
    {err && <p className="pa-error" role="alert">{err}</p>}
    <button className="pa-btn" disabled={busy}>{busy ? "Enviando…" : profile ? "Salvar alterações" : "Quero ser parceiro"}</button>
  </form>;
}
