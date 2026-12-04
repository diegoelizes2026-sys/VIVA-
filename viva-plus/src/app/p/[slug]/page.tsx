import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, CalendarCheck, Dumbbell, Home, Instagram, MapPin, MessageSquareText, Monitor, Smartphone, Trees, TrendingUp } from "lucide-react";
import CredentialSeal from "@/components/credential-seal";
import WhatsAppIcon from "@/components/whatsapp-icon";
import SharePage from "@/components/pt/share-page";
import { createClient } from "@/lib/supabase/server";
import { PUBLIC_SITE } from "@/lib/site";
import { modeLabel, priceLine, sessionsLine, type PtOffer } from "@/lib/pt-offers";

export const dynamic = "force-dynamic";
type Pro = { slug: string; display_name: string; cref: string | null; city: string; state: string; instagram: string | null; whatsapp: string | null; photo_url: string | null; bio: string | null; credentialed_at: string | null; gym_name: string | null; neighborhood: string | null; modes: string[] | null; home_radius_km: number | null; join_code: string | null };
const MODE: Record<string, { label: string; icon: typeof Home }> = { academia: { label: "Na academia", icon: Dumbbell }, domicilio: { label: "A domicílio", icon: Home }, online: { label: "Online", icon: Monitor }, ar_livre: { label: "Ao ar livre", icon: Trees } };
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

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return { title: "Personal não encontrado", robots: { index: false } };
  const title = `${cap(p.display_name)} · Personal trainer em ${cap(p.city)}/${p.state}`;
  const description = (p.bio?.trim() || `Treine com ${cap(p.display_name)}, personal trainer credenciado VIVA+ em ${cap(p.city)}/${p.state}. Treinos no app, frequência e acompanhamento.`).slice(0, 160);
  return { title: { absolute: title }, description, alternates: { canonical: `/p/${p.slug}` },
    openGraph: { title, description, url: `/p/${p.slug}`, type: "profile", ...(p.photo_url ? { images: [{ url: p.photo_url, width: 800, height: 800, alt: cap(p.display_name) }] } : {}) } };
}

/** Mini site do personal (página pública de divulgação): foto, CREF, onde atende, contato e "Treinar comigo". */
export default async function PersonalPage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const [p, offers] = await Promise.all([load(slug), loadOffers(slug)]);
  if (!p) notFound();
  const name = cap(p.display_name), first = name.split(" ")[0];
  const wa = p.whatsapp ? `https://wa.me/${p.whatsapp}?text=${encodeURIComponent(`Oi, ${first}! Vi seu perfil na VIVA+ e quero treinar com você.`)}` : null;
  const ig = p.instagram ? p.instagram.replace(/^@/, "") : null;
  const join = p.join_code ? `/convite-personal/${p.join_code}` : null;
  const where = [p.gym_name, p.neighborhood].filter(Boolean).join(" · ");
  const modes = (p.modes || []).filter(m => MODE[m]);
  return <main id="conteudo" className="ms">
    <header className="ms-hero">
      <div className="ms-photo">{p.photo_url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={p.photo_url} alt={name} />
        : <span aria-hidden>{name.slice(0, 1)}</span>}</div>
      <span className="ms-kicker">PERSONAL TRAINER</span>
      <h1>{name}</h1>
      <p className="ms-where"><MapPin aria-hidden />{cap(p.city)}/{p.state}{p.cref ? ` · CREF ${p.cref}` : ""}</p>
      <CredentialSeal size="lg" credentialedAt={p.credentialed_at} cref={p.cref ?? undefined} />
      <div className="ms-cta">
        {wa && <a className="ms-btn wa" href={wa} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={22} />Falar no WhatsApp</a>}
        {join ? <Link className="ms-btn main" href={join}><Smartphone aria-hidden />Treinar comigo pelo app</Link> : null}
        {ig && <a className="ms-btn ghost" href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer"><Instagram aria-hidden />@{ig}</a>}
      </div>
    </header>

    {p.bio && <section className="ms-card"><h2>Sobre mim</h2><p className="ms-bio">{p.bio}</p></section>}

    {(modes.length > 0 || where) && <section className="ms-card"><h2>Onde eu atendo</h2>
      {where && <p className="ms-place"><MapPin aria-hidden /><span><b>{where}</b><small>{cap(p.city)}/{p.state}</small></span></p>}
      {modes.length > 0 && <ul className="ms-modes">{modes.map(m => { const M = MODE[m]; const Icon = M.icon; return <li key={m}><Icon aria-hidden />{M.label}{m === "domicilio" && p.home_radius_km ? <small>até {p.home_radius_km} km</small> : null}</li>; })}</ul>}
    </section>}

    {offers.length > 0 && <section className="ms-card" id="planos"><h2>Planos</h2>
      <ul className="ms-offers">{offers.map(o => {
        const href = o.contract_url || (p.whatsapp ? `https://wa.me/${p.whatsapp}?text=${encodeURIComponent(`Oi, ${first}! Vi sua página na VIVA+ e quero o plano "${o.name}" (${priceLine(o)}).`)}` : join);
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

    <section className="ms-card"><h2>Como é o acompanhamento</h2>
      <ul className="ms-how">
        <li><span><Dumbbell aria-hidden /></span><div><b>Seu treino no celular</b><small>Séries, carga, descanso e vídeos dos exercícios, no app VIVA+.</small></div></li>
        <li><span><CalendarCheck aria-hidden /></span><div><b>Frequência acompanhada</b><small>Você marca cada treino e eu acompanho sua constância.</small></div></li>
        <li><span><MessageSquareText aria-hidden /></span><div><b>Feedback depois de cada treino</b><small>Conte como foi e eu respondo pelo app.</small></div></li>
        <li><span><TrendingUp aria-hidden /></span><div><b>Evolução de verdade</b><small>Avaliações físicas e evolução das cargas em gráfico.</small></div></li>
      </ul>
      {(join || wa) && <a className="ms-btn main block" href={join || wa!} {...(join ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{join ? "Quero treinar com " + first : "Chamar " + first + " no WhatsApp"}</a>}
    </section>

    <SharePage url={`${PUBLIC_SITE}/p/${p.slug}`} name={name} />
    <footer className="ms-foot"><Link href="/" className="ms-brand">VIVA<span>+</span></Link><p>Perfil verificado pela equipe VIVA+. É personal? <Link href="/parceiros">Crie sua página grátis</Link></p></footer>
  </main>;
}
