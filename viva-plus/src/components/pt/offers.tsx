"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Globe, Pencil, Plus, Star, Tag, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Sheet } from "@/components/pt/pt-ui";
import { BILLINGS, MODES, OFFER_TEMPLATES, modeLabel, priceLine, sessionsLine, type PtOffer } from "@/lib/pt-offers";

// Etapa 10 — "Planos e preços": o personal cadastra o que vende; os publicados aparecem na página /p/<nome> com o botão de contratar.

type Form = Omit<PtOffer, "id"> & { id?: string; price: string };
const empty = (): Form => ({ name: "", mode: "presencial", description: "", price_cents: 0, price: "", billing: "mensal", sessions_per_week: null, session_min: null, benefits: [], contract_url: null, highlight: false, published: true });
const toCents = (s: string) => { const n = Number(s.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "")); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };

export function TrainerOffers() {
  const sb = useMemo(() => createClient(), []);
  const [list, setList] = useState<PtOffer[] | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    sb.from("viva_pt_offers").select("*").order("position").order("created_at").then(({ data }) => setList((data ?? []) as PtOffer[]));
    sb.rpc("viva_partner_my_page").then(({ data }) => { const d = data as { slug?: string; status?: string } | null; if (d?.slug && d.status === "approved") setSlug(d.slug); });
  }, [sb]);

  async function patch(o: PtOffer, v: Partial<PtOffer>) {
    setErr("");
    const { error } = await sb.from("viva_pt_offers").update({ ...v, updated_at: new Date().toISOString() }).eq("id", o.id);
    if (error) { setErr("Não consegui salvar. Tente de novo."); return; }
    setList(l => (l ?? []).map(x => (x.id === o.id ? { ...x, ...v } : v.highlight ? { ...x, highlight: false } : x)));
  }
  async function remove(o: PtOffer) {
    if (!confirm(`Excluir o plano "${o.name}"? Ele sai da sua página.`)) return;
    const { error } = await sb.from("viva_pt_offers").delete().eq("id", o.id);
    if (error) { setErr("Não consegui excluir. Tente de novo."); return; }
    setList(l => (l ?? []).filter(x => x.id !== o.id));
  }
  async function move(i: number, d: -1 | 1) {
    const l = [...(list ?? [])]; const j = i + d; if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]]; const next = l.map((x, k) => ({ ...x, position: k })); setList(next);
    await Promise.all([next[i], next[j]].map(x => sb.from("viva_pt_offers").update({ position: x.position }).eq("id", x.id)));
  }
  function saved(o: PtOffer) {
    setForm(null);
    setList(l => { const has = (l ?? []).some(x => x.id === o.id); const base = (l ?? []).map(x => (o.highlight && x.id !== o.id ? { ...x, highlight: false } : x)); return has ? base.map(x => (x.id === o.id ? o : x)) : [...base, o]; });
  }

  return <div className="pp-stack">
    <div className="pp-page-head"><h1>Planos e preços</h1><button type="button" className="pp-btn sm" onClick={() => setForm(empty())} disabled={(list?.length ?? 0) >= 12}><Plus size={17} aria-hidden />Novo plano</button></div>
    <p className="pp-muted">Cadastre o que você vende. Os planos visíveis aparecem na sua página de divulgação com o botão “Quero este plano”, que abre o seu WhatsApp ou o seu link de pagamento.</p>
    {slug && <a className="pp-card pp-page-row" href={`/p/${slug}#planos`} target="_blank" rel="noopener noreferrer"><span className="pp-gi t-violet"><Globe size={22} aria-hidden /></span><span><b>Ver como aparece na minha página</b><small>vivamaiss.app.br/p/{slug}</small></span></a>}
    {err && <p className="pp-error" role="alert">{err}</p>}
    {!list ? <p className="pp-muted">Carregando…</p> : !list.length ? <section className="pp-card pp-stack sm">
      <div className="pp-empty sm"><Tag size={26} aria-hidden /><b>Nenhum plano ainda</b><span>Comece por um modelo e ajuste o preço e os textos.</span></div>
      <div className="pp-offer-templates">{OFFER_TEMPLATES.map(t => <button type="button" key={t.name} onClick={() => setForm({ ...t, price: "", published: true })}><b>{t.name}</b><small>{modeLabel(t.mode)} · {BILLINGS.find(b => b.id === t.billing)?.label}</small></button>)}</div>
    </section> : <ul className="pp-offers">{list.map((o, i) => <li key={o.id} className={"pp-offer" + (o.published ? "" : " off")}>
      <div className="pp-offer-top"><span className={"pp-offer-mode m-" + o.mode}>{modeLabel(o.mode)}</span>{o.highlight && <em className="pp-badge ok"><Star size={11} aria-hidden /> destaque</em>}{!o.published && <em className="pp-badge none">oculto</em>}</div>
      <b className="pp-offer-name">{o.name}</b>
      <span className="pp-offer-price">{priceLine(o)}</span>
      {sessionsLine(o) && <small className="pp-muted">{sessionsLine(o)}</small>}
      {o.benefits.length > 0 && <ul className="pp-offer-benefits">{o.benefits.map(b => <li key={b}><Check size={14} aria-hidden />{b}</li>)}</ul>}
      <small className="pp-muted">{o.contract_url ? "Contratação pelo seu link de pagamento" : "Contratação pelo seu WhatsApp"}</small>
      <div className="pp-offer-actions">
        <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir"><ArrowUp size={16} /></button>
        <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Descer"><ArrowDown size={16} /></button>
        <button type="button" onClick={() => patch(o, { published: !o.published })} aria-label={o.published ? "Ocultar da página" : "Mostrar na página"} title={o.published ? "Ocultar da página" : "Mostrar na página"}>{o.published ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        <button type="button" onClick={() => setForm({ ...o, price: (o.price_cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 }) })} aria-label="Editar plano"><Pencil size={16} /></button>
        <button type="button" className="danger" onClick={() => remove(o)} aria-label="Excluir plano"><Trash2 size={16} /></button>
      </div>
    </li>)}</ul>}
    {form && <OfferForm form={form} position={list?.length ?? 0} onClose={() => setForm(null)} onSaved={saved} />}
  </div>;
}

function OfferForm({ form: initial, position, onClose, onSaved }: { form: Form; position: number; onClose: () => void; onSaved: (o: PtOffer) => void }) {
  const sb = useMemo(() => createClient(), []);
  const [f, setF] = useState<Form>({ ...initial, benefits: initial.benefits.length ? initial.benefits : [""] });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const set = (v: Partial<Form>) => setF(p => ({ ...p, ...v }));

  async function save() {
    const price_cents = toCents(f.price || "0");
    if (f.name.trim().length < 2) return setErr("Dê um nome ao plano.");
    if (!Number.isFinite(price_cents) || price_cents <= 0 || price_cents > 10000000) return setErr("Informe o valor do plano.");
    const url = (f.contract_url ?? "").trim();
    if (url && !/^https:\/\/[^\s<>"]{4,300}$/.test(url)) return setErr("O link de pagamento precisa começar com https://");
    setBusy(true); setErr("");
    const row = { name: f.name.trim().slice(0, 60), mode: f.mode, description: f.description?.trim().slice(0, 500) || null, price_cents, billing: f.billing,
      sessions_per_week: f.sessions_per_week, session_min: f.session_min, benefits: f.benefits.map(b => b.trim().slice(0, 80)).filter(Boolean).slice(0, 8),
      contract_url: url || null, published: f.published ?? true, highlight: f.highlight };
    const q = f.id ? sb.from("viva_pt_offers").update({ ...row, updated_at: new Date().toISOString() }).eq("id", f.id) : sb.from("viva_pt_offers").insert({ ...row, position });
    const { data, error } = await q.select("*").single();
    setBusy(false);
    if (error || !data) { setErr(error?.message?.includes("offers_limit") ? "Você já tem 12 planos. Exclua um para criar outro." : "Não consegui salvar. Tente de novo."); return; }
    onSaved(data as PtOffer);
  }

  return <Sheet title={f.id ? "Editar plano" : "Novo plano"} onClose={onClose}>
    <div className="pp-form">
      <label>Nome do plano<input maxLength={60} value={f.name} onChange={e => set({ name: e.target.value })} placeholder="Ex.: Personal presencial 3x" /></label>
      <label>Tipo<div className="pp-chips">{MODES.map(m => <button type="button" key={m.id} className={f.mode === m.id ? "sel" : ""} onClick={() => set({ mode: m.id })}>{m.label}</button>)}</div></label>
      <div className="pp-row2">
        <label>Valor (R$)<input inputMode="decimal" maxLength={12} value={f.price} onChange={e => set({ price: e.target.value.replace(/[^\d.,]/g, "") })} placeholder="350,00" /></label>
        <label>Cobrança<select value={f.billing} onChange={e => set({ billing: e.target.value as Form["billing"] })}>{BILLINGS.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}</select></label>
      </div>
      <div className="pp-row2">
        <label>Aulas por semana<select value={f.sessions_per_week ?? ""} onChange={e => set({ sessions_per_week: e.target.value ? Number(e.target.value) : null })}><option value="">Não se aplica</option>{[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n}x</option>)}</select></label>
        <label>Duração da aula<select value={f.session_min ?? ""} onChange={e => set({ session_min: e.target.value ? Number(e.target.value) : null })}><option value="">Não se aplica</option>{[30, 45, 50, 60, 75, 90].map(n => <option key={n} value={n}>{n} min</option>)}</select></label>
      </div>
      <label>Descrição do serviço<textarea rows={3} maxLength={500} value={f.description ?? ""} onChange={e => set({ description: e.target.value })} placeholder="Como funciona, para quem é, o que a pessoa recebe." /></label>
      <fieldset className="pp-fieldset"><legend>Benefícios (até 8)</legend>
        {f.benefits.map((b, i) => <div className="pp-inline" key={i}><input maxLength={80} value={b} onChange={e => set({ benefits: f.benefits.map((x, k) => (k === i ? e.target.value : x)) })} placeholder="Ex.: Avaliação física todo mês" aria-label={`Benefício ${i + 1}`} />
          <button type="button" className="pp-icon-btn" onClick={() => set({ benefits: f.benefits.filter((_, k) => k !== i) })} aria-label="Tirar benefício"><X size={16} /></button></div>)}
        {f.benefits.length < 8 && <button type="button" className="pp-link" onClick={() => set({ benefits: [...f.benefits, ""] })}><Plus size={15} />Adicionar benefício</button>}
      </fieldset>
      <label>Link de pagamento (opcional)<input type="url" inputMode="url" maxLength={300} value={f.contract_url ?? ""} onChange={e => set({ contract_url: e.target.value })} placeholder="https://… (Mercado Pago, PagSeguro…)" /></label>
      <small className="pp-form-note">Sem link, o botão “Quero este plano” abre o seu WhatsApp com o nome do plano na mensagem.</small>
      <label className="pp-check"><input type="checkbox" checked={f.highlight} onChange={e => set({ highlight: e.target.checked })} />Destacar como “mais escolhido”</label>
      <label className="pp-check"><input type="checkbox" checked={f.published ?? true} onChange={e => set({ published: e.target.checked })} />Mostrar na minha página</label>
      {err && <p className="pp-error" role="alert">{err}</p>}
      <button type="button" className="pp-btn" onClick={save} disabled={busy}>{busy ? "Salvando…" : "Salvar plano"}</button>
    </div>
  </Sheet>;
}
