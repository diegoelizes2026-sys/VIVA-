"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, BadgeCheck, Camera, ChevronRight, Globe, Images, Pencil, Share2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ShareLink } from "@/components/pt/pt-ui";
import { PUBLIC_SITE } from "@/lib/site";
import PartnerPhotoEditor from "@/components/partner-photo-editor";

type Page = { slug: string | null; status: string; photo_url: string | null; bio: string | null; display_name: string; experience_years?: number | null };

/** "Minha página": o mini site do personal para divulgar (link, compartilhar, ver, trocar foto/texto e o endereço). */
export function MyPublicPage({ compact = false }: { compact?: boolean }) {
  const [page, setPage] = useState<Page | null>(null);
  const [editing, setEditing] = useState(false);
  const [slug, setSlug] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [exp, setExp] = useState(""); const [expEditing, setExpEditing] = useState(false);
  useEffect(() => { createClient().rpc("viva_partner_my_page").then(({ data }) => { if (data) { const d = data as Page; setPage(d); setSlug(d.slug ?? ""); setExp(d.experience_years != null ? String(d.experience_years) : ""); } }); }, []);
  if (!page?.slug || page.status !== "approved") return null;
  const url = `${PUBLIC_SITE}/p/${page.slug}`;
  if (compact) return <Link href="/personal?aba=mais" className="pp-card pp-page-row"><span className="pp-gi t-violet"><Globe size={22} aria-hidden /></span><span><b>Minha página de divulgação</b><small>vivamaiss.app.br/p/{page.slug}</small></span><ChevronRight size={18} aria-hidden /></Link>;

  async function save() {
    setBusy(true); setMsg("");
    const { data, error } = await createClient().rpc("viva_partner_set_slug", { p_slug: slug });
    setBusy(false);
    const r = data as { ok?: boolean; slug?: string; error?: string } | null;
    if (error || !r?.ok) { setMsg(r?.error === "taken" ? "Esse endereço já está em uso. Tente outro." : r?.error === "too_short" ? "Use pelo menos 3 letras." : "Não consegui salvar. Tente de novo."); return; }
    setPage(p => p && { ...p, slug: r.slug! }); setSlug(r.slug!); setEditing(false); setMsg("Endereço atualizado!");
  }

  async function saveExp() {
    const n = exp.trim() === "" ? null : Number(exp);
    if (n != null && (!Number.isInteger(n) || n < 0 || n > 60)) { setMsg("Informe os anos de experiência (0 a 60)."); return; }
    setBusy(true); setMsg("");
    const { data, error } = await createClient().rpc("viva_partner_set_experience", { p_years: n });
    setBusy(false);
    if (error || !(data as { ok?: boolean } | null)?.ok) { setMsg("Não consegui salvar. Tente de novo."); return; }
    setPage(p => p && { ...p, experience_years: n }); setExpEditing(false); setMsg("Experiência atualizada!");
  }

  return <section className="pp-mypage" aria-labelledby="pp-mypage-title">
    <div className="pp-mypage-hero">
      <div className="pp-mypage-top">
        <span className="pp-mypage-ic"><Share2 size={20} aria-hidden /></span>
        <div><h2 id="pp-mypage-title">Minha página de divulgação</h2><p>Seu mini site para divulgar e receber alunos</p></div>
      </div>
      <div className="pp-mypage-preview">
        <span className="pp-mypage-photo">{page.photo_url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={page.photo_url} alt="" />
          : <Camera size={22} aria-hidden />}</span>
        <span className="pp-mypage-who"><b>{page.display_name}</b><small><BadgeCheck size={14} aria-hidden />Personal Trainer · VIVA+</small></span>
      </div>
      <p className="pp-mypage-desc">Foto, CREF, onde você atende, WhatsApp, Instagram e o botão “Treinar comigo”. Coloque na bio do Instagram e mande para quem quer treinar.</p>
      <ShareLink url={url} text={`Conheça meu trabalho como personal trainer. Treinos, acompanhamento e frequência pelo app VIVA+:`} />
      <div className="pp-mypage-actions">
        <a className="pp-btn" href={`/p/${page.slug}`} target="_blank" rel="noopener noreferrer"><Globe size={18} />Ver minha página</a>
        <Link className="pp-btn" href="/parceiros#cadastro"><Pencil size={18} />Editar meus dados</Link>
      </div>
    </div>
    <div className="pp-mypage-body">
      <PartnerPhotoEditor photoUrl={page.photo_url} name={page.display_name} onChange={u => setPage(p => p && { ...p, photo_url: u })} />
      {!page.photo_url && <p className="pp-note"><Camera size={15} aria-hidden /> Sua página ainda está sem foto. Perfis com foto passam mais confiança e recebem mais contatos.</p>}
      {!page.bio && <p className="pp-note">Escreva um texto “Sobre mim” (experiência, especialidades e resultados). Ele aparece na sua página.</p>}
      {editing ? <div className="pp-mypage-slug">
        <label className="pp-search"><span className="pp-slug-pre">vivamaiss.app.br/p/</span><input value={slug} maxLength={40} onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} aria-label="Endereço da sua página" /></label>
        <div className="pp-row-btns"><button type="button" className="pp-btn ghost sm" onClick={() => { setEditing(false); setSlug(page.slug!); setMsg(""); }}>Cancelar</button><button type="button" className="pp-btn sm" onClick={save} disabled={busy}>{busy ? "Salvando…" : "Salvar endereço"}</button></div>
      </div> : <button type="button" className="pp-mypage-slugbtn" onClick={() => setEditing(true)}><span className="pp-gi t-violet"><Pencil size={17} aria-hidden /></span><span><b>Mudar o endereço da página</b><small>vivamaiss.app.br/p/{page.slug}</small></span><ChevronRight size={18} aria-hidden /></button>}
      {expEditing ? <div className="pp-mypage-slug">
        <label className="pp-search"><span className="pp-slug-pre">Anos de experiência</span><input inputMode="numeric" maxLength={2} value={exp} onChange={e => setExp(e.target.value.replace(/\D/g, ""))} aria-label="Anos de experiência" placeholder="Ex.: 5" /></label>
        <div className="pp-row-btns"><button type="button" className="pp-btn ghost sm" onClick={() => { setExpEditing(false); setExp(page.experience_years != null ? String(page.experience_years) : ""); setMsg(""); }}>Cancelar</button><button type="button" className="pp-btn sm" onClick={saveExp} disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button></div>
      </div> : <button type="button" className="pp-mypage-slugbtn" onClick={() => setExpEditing(true)}><span className="pp-gi t-violet"><Award size={17} aria-hidden /></span><span><b>Anos de experiência</b><small>{page.experience_years != null ? `${page.experience_years} ${page.experience_years === 1 ? "ano" : "anos"} · aparece na sua página` : "Informe para aparecer na sua página"}</small></span><ChevronRight size={18} aria-hidden /></button>}
      <Link href="/personal/resultados" className="pp-mypage-slugbtn"><span className="pp-gi t-violet"><Images size={17} aria-hidden /></span><span><b>Resultados de alunos</b><small>Antes e depois na sua página</small></span><ChevronRight size={18} aria-hidden /></Link>
      {msg && <p className={msg.endsWith("!") ? "pp-ok" : "pp-error"} role="status">{msg}</p>}
    </div>
  </section>;
}
