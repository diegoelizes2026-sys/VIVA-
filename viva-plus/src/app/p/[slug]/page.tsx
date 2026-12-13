import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, BadgeCheck, Building2, CalendarCheck, Check, ChevronRight, Dumbbell, Home, Instagram, MapPin, MessageSquareText, Monitor, ShieldCheck, Smartphone, Trees, TrendingUp, Trophy, UserRound, Users } from "lucide-react";
import CredentialSeal from "@/components/credential-seal";
import WhatsAppIcon from "@/components/whatsapp-icon";
import SharePage from "@/components/pt/share-page";
import ResultsGallery, { type PublicResult } from "@/components/pt/results-gallery";
import { createClient } from "@/lib/supabase/server";
import { PUBLIC_SITE } from "@/lib/site";
import { modeLabel, priceLine, sessionsLine, type PtOffer } from "@/lib/pt-offers";

export const dynamic = "force-dynamic";
type Pro = { slug: string; display_name: string; cref: string | null; city: string; state: string; instagram: string | null; whatsapp: string | null; photo_url: string | null; bio: string | null; credentialed_at: string | null; gym_name: string | null; neighborhood: string | null; modes: string[] | null; home_radius_km: number | null; join_code: string | null; experience_years?: number | null; students_count?: number | null };
type RawResult = { id: string; title: string; description: string | null; period: string | null; before_path: string; after_path: string };
const MODE: Record<string, { label: string; icon: typeof Home }> = {
  academia: { label: "Na academia", icon: Dumbbell },
  domicilio: { label: "A domicílio", icon: Home },
  online: { label: "Online", icon: Monitor },
  ar_livre: { label: "Ao ar livre", icon: Trees },
  outros: { label: "Outros locais", icon: Building2 },
};
const MODE_ORDER = ["academia", "domicilio", "online", "ar_livre", "outros"];
const cap = (s: string) => s.replace(/(^|\s)\S/g, c => c.toUpperCase());

const load = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("viva_partner_public", { p_slug: slug.toLowerCase().slice(0, 40) });
  return (data as Pro | null) ?? null;
});

// Planos à venda (Etapa 10): só os publicados, de personal aprovado com o painel ativo.
const loadOffers = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("viva_partner_public_offers", { p_slug: slug.toLowerCase().slice(0, 40) });
  return Array.isArray(data) ? (data as PtOffer[]) : [];
});

// Resultados de alunos: só os publicados, com autorização do aluno. As fotos ficam em bucket privado; aqui viram links temporários.
const loadResults = cache(async (slug: string): Promise<PublicResult[]> => {
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("viva_partner_public_results", { p_slug: slug.toLowerCase().slice(0, 40) });
    const raw = Array.isArray(data) ? (data as RawResult[]) : [];
    if (!raw.length) return [];
    const { data: signed } = await supabase.storage.from("viva-partner-results").createSignedUrls(raw.flatMap(r => [r.before_path, r.after_path]), 60 * 60 * 6);
    const url = new Map((signed ?? []).filter(s => s.path && s.signedUrl).map(s => [s.path as string, s.signedUrl]));
    return raw.filter(r => url.has(r.before_path) && url.has(r.after_path))
      .map(r => ({ id: r.id, title: r.title, description: r.description, period: r.period, before: url.get(r.before_path)!, after: url.get(r.after_path)! }));
  } catch { return []; }
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return { title: "Personal não encontrado", robots: { index: false } };
  const title = `${cap(p.display_name)} · Personal trainer em ${cap(p.city)}/${p.state}`;
  const description = (p.bio?.trim() || `Treine com ${cap(p.display_name)}, personal trainer credenciado VIVA+ em ${cap(p.city)}/${p.state}. Treinos no app, frequência e acompanhamento.`).slice(0, 160);
  return { title: { absolute: title }, description, alternates: { canonical: `/p/${p.slug}` },
    openGraph: { title, description, url: `/p/${p.slug}`, type: "profile", ...(p.photo_url ? { images: [{ url: p.photo_url, width: 800, height: 800, alt: cap(p.display_name) }] } : {}) } };
}

/** Perfil público do personal: apresentação, contato, indicadores, onde atende, resultados de alunos, planos e "Quero treinar". */
export default async function PersonalPage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const [p, offers, results] = await Promise.all([load(slug), loadOffers(slug), loadResults(slug)]);
  if (!p) notFound();
  const name = cap(p.display_name), first = name.split(" ")[0];
  const waText = (t: string) => p.whatsapp ? `https://wa.me/${p.whatsapp}?text=${encodeURIComponent(t)}` : null;
  const wa = waText(`Oi, ${first}! Vi seu perfil na VIVA+ e quero treinar com você.`);
  const ig = p.instagram ? p.instagram.replace(/^@/, "") : null;
  const join = p.join_code ? `/convite-personal/${p.join_code}` : null;
  const where = [p.gym_name, p.neighborhood].filter(Boolean).join(" · ");
  const modes = MODE_ORDER.filter(m => (p.modes || []).includes(m));
  const exp = p.experience_years ?? 0, students = p.students_count ?? 0;
  const stats = [
    exp > 0 && { icon: Award, value: `${exp}${exp >= 60 ? "+" : ""}`, label: exp === 1 ? "ano de experiência" : "anos de experiência" },
    students > 0 && { icon: Users, value: String(students), label: students === 1 ? "aluno atendido" : "alunos atendidos" },
    results.length > 0 && { icon: TrendingUp, value: String(results.length), label: results.length === 1 ? "resultado publicado" : "resultados publicados" },
  ].filter(Boolean) as { icon: typeof Award; value: string; label: string }[];
  const mainHref = join || wa;

  return <main id="conteudo" className="ms">
    <header className="ms-hero">
      <div className="ms-topbar"><Link href="/" className="ms-logo" aria-label="VIVA+ início">VIVA<span>+</span></Link><span className="ms-tag"><UserRound aria-hidden />Perfil do Personal</span></div>
      <div className="ms-photo">{p.photo_url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={p.photo_url} alt={`Foto de ${name}`} />
        : <span aria-hidden>{name.slice(0, 1)}</span>}
        <i className="ms-photo-badge" title="Profissional verificado"><BadgeCheck aria-hidden /></i>
      </div>
      <span className="ms-kicker">Personal Trainer</span>
      <h1>{name}</h1>
      <p className="ms-where"><MapPin aria-hidden />{cap(p.city)}/{p.state}</p>
      <CredentialSeal size="lg" credentialedAt={p.credentialed_at} cref={p.cref ?? undefined} />
      {p.cref && <p className="ms-cref"><BadgeCheck aria-hidden />CREF {p.cref} · <b>verificado</b></p>}

      <div className={"ms-cta n" + [wa, join, ig].filter(Boolean).length}>
        {wa && <a className="ms-btn wa" href={wa} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={22} />Falar no WhatsApp</a>}
        {join && <Link className="ms-btn main" href={join}><Smartphone aria-hidden />Treinar comigo pelo app</Link>}
        {ig && <a className="ms-btn ig" href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer"><Instagram aria-hidden />@{ig}</a>}
      </div>
    </header>

    {stats.length > 0 && <section className={"ms-stats n" + stats.length} aria-label="Indicadores profissionais">
      {stats.map(s => { const I = s.icon; return <div key={s.label}><span><I aria-hidden /></span><b>{s.value}</b><small>{s.label}</small></div>; })}
    </section>}

    {p.bio && <section className="ms-card"><h2>Sobre mim</h2><p className="ms-bio">{p.bio}</p></section>}

    {(modes.length > 0 || where) && <section className="ms-card"><h2>Onde eu atendo</h2>
      {where && <p className="ms-place"><span className="ms-ic"><MapPin aria-hidden /></span><span><b>{where}</b><small>{cap(p.city)}/{p.state}</small></span></p>}
      {modes.length > 0 && <ul className="ms-modes">{modes.map(m => { const M = MODE[m]; const Icon = M.icon; return <li key={m}>
        <Icon aria-hidden /><span>{M.label}{m === "domicilio" && p.home_radius_km ? <small>até {p.home_radius_km} km</small> : null}</span>
      </li>; })}</ul>}
    </section>}

    <section className="ms-card"><h2>Como é o acompanhamento</h2>
      <ul className="ms-how">
        <li><span className="ms-ic"><Smartphone aria-hidden /></span><b>Seu treino no celular</b><small>Séries, cargas, descanso e vídeos dos exercícios no app VIVA+.</small></li>
        <li><span className="ms-ic"><CalendarCheck aria-hidden /></span><b>Frequência acompanhada</b><small>Você marca cada treino e eu acompanho sua constância.</small></li>
        <li><span className="ms-ic"><MessageSquareText aria-hidden /></span><b>Feedback depois de cada treino</b><small>Conte como foi e eu respondo pelo app.</small></li>
        <li><span className="ms-ic"><TrendingUp aria-hidden /></span><b>Evolução de verdade</b><small>Avaliações físicas e evolução das cargas em gráfico.</small></li>
      </ul>
    </section>

    {results.length > 0 && <section className="ms-results" id="resultados" aria-labelledby="ms-results-title">
      <div className="ms-sec-head"><span className="ms-trophy"><Trophy aria-hidden /></span><div><h2 id="ms-results-title">Resultados de Alunos <em>Antes e Depois</em></h2><p>Transformações reais com acompanhamento profissional.</p></div></div>
      <ResultsGallery items={results} />
      <small className="ms-results-note"><ShieldCheck aria-hidden />Fotos publicadas com autorização dos alunos. Resultados variam de pessoa para pessoa.</small>
    </section>}

    {offers.length > 0 && <section className="ms-card" id="planos"><h2>Planos</h2>
      <ul className="ms-offers">{offers.map(o => {
        const href = o.contract_url || waText(`Oi, ${first}! Vi sua página na VIVA+ e quero o plano "${o.name}" (${priceLine(o)}).`) || join;
        return <li key={o.id} id={`plano-${o.id}`} className={o.highlight ? "hi" : ""}>
          <div className="ms-offer-top"><span className={"ms-offer-mode m-" + o.mode}>{modeLabel(o.mode)}</span>{o.highlight && <em>Mais escolhido</em>}</div>
          <h3>{o.name}</h3>
          <p className="ms-offer-price">{priceLine(o)}</p>
          {sessionsLine(o) && <p className="ms-offer-meta">{sessionsLine(o)}</p>}
          {o.description && <p className="ms-offer-desc">{o.description}</p>}
          {o.benefits.length > 0 && <ul className="ms-offer-benefits">{o.benefits.map(b => <li key={b}><Check aria-hidden />{b}</li>)}</ul>}
          {href && <a className={"ms-btn block" + (o.highlight ? " hi-cta" : "")} href={href} {...(href.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })}>
            {o.contract_url ? "Contratar este plano" : p.whatsapp ? <><WhatsAppIcon size={20} />Quero este plano</> : "Quero este plano"}</a>}
        </li>; })}</ul>
      {offers.some(o => o.contract_url) && <small className="ms-offer-note">O pagamento pelo link é feito direto com {first}, fora da VIVA+.</small>}
    </section>}

    {mainHref && <section className="ms-final">
      <a className="ms-btn hero" href={mainHref} {...(join ? {} : { target: "_blank", rel: "noopener noreferrer" })}><Dumbbell aria-hidden /><span>Quero treinar com {first}</span><i aria-hidden><ChevronRight /></i></a>
      <small>{join ? "Você cria sua conta grátis e pede acesso. Seus treinos chegam pelo app." : `Abre uma conversa com ${first} no WhatsApp.`}</small>
    </section>}

    <SharePage url={`${PUBLIC_SITE}/p/${p.slug}`} name={name} />
    <footer className="ms-foot"><Link href="/" className="ms-brand">VIVA<span>+</span></Link><p><ShieldCheck aria-hidden />Perfil verificado pela equipe VIVA+. É personal? <Link href="/parceiros">Crie sua página grátis</Link></p></footer>
  </main>;
}
