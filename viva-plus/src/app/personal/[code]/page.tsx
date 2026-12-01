import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BadgeCheck, Instagram, MapPin, MessageCircle, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

// Página pública de divulgação do personal parceiro: vivamaiss.app.br/personal/CODIGO
type PublicPartner = {
  display_name: string; cref: string; city: string; state: string; instagram: string | null; whatsapp: string | null;
  photo_url: string | null; bio: string | null; reviewer: boolean; headline: string | null; about: string | null;
  specialties: string[] | null; modes: string[] | null; code: string;
};

const MODE_LABEL: Record<string, string> = { online: "Online", presencial: "Presencial", domicilio: "Na sua casa" };
const cleanCode = (c: string) => decodeURIComponent(c).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);

const load = cache(async (code: string): Promise<PublicPartner | null> => {
  if (!/^[A-Z0-9]{4,12}$/.test(code)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("viva_partner_public_page", { p_code: code });
  if (error) { console.error("VIVA partner public page", error); return null; }
  return (data as PublicPartner | null) ?? null;
});

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const p = await load(cleanCode((await params).code));
  if (!p) return { title: "Personal parceiro", robots: { index: false } };
  const description = p.headline || p.bio || `Personal trainer em ${p.city}/${p.state}. CREF ${p.cref}.`;
  return {
    title: `${p.display_name} · Personal parceiro`,
    description,
    alternates: { canonical: `/personal/${p.code}` },
    openGraph: { title: `${p.display_name} · Personal parceiro VIVA+`, description, images: p.photo_url ? [{ url: p.photo_url, width: 512, height: 512 }] : undefined },
  };
}

export const dynamic = "force-dynamic";

export default async function PersonalPage({ params }: { params: Promise<{ code: string }> }) {
  const code = cleanCode((await params).code);
  const p = await load(code);
  if (!p) notFound();
  // Conta a visita (não bloqueia a página se falhar).
  try { const supabase = await createClient(); await supabase.rpc("viva_partner_page_view", { p_code: code }); } catch { /* sem contagem */ }

  const first = p.display_name.split(" ")[0];
  const wa = p.whatsapp ? `https://wa.me/${p.whatsapp}?text=${encodeURIComponent(`Oi, ${first}! Vi sua página na VIVA+ e quero saber sobre acompanhamento de treino.`)}` : null;
  const initials = p.display_name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  const specialties = (p.specialties || []).filter(Boolean);
  const modes = (p.modes || []).filter(m => MODE_LABEL[m]);

  return <main id="conteudo" className="pp-page">
    <header className="pp-top"><Link href="/" className="pp-logo">VIVA<span>+</span></Link><span className="pp-tag">Personal parceiro</span></header>

    <section className="pp-hero">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.photo_url ? <img className="pp-photo" src={p.photo_url} alt={`Foto de ${p.display_name}`} width={148} height={148} /> : <span className="pp-photo pp-ini" aria-hidden>{initials}</span>}
      <div className="pp-id">
        <h1>{p.display_name}</h1>
        <p className="pp-cref"><BadgeCheck size={18} aria-hidden /> CREF {p.cref} · verificado pela VIVA+</p>
        <p className="pp-city"><MapPin size={16} aria-hidden /> {p.city}/{p.state}</p>
      </div>
      {(p.headline || p.bio) && <p className="pp-headline">{p.headline || p.bio}</p>}
      {modes.length > 0 && <ul className="pp-modes" aria-label="Como atendo">{modes.map(m => <li key={m}>{MODE_LABEL[m]}</li>)}</ul>}
      <div className="pp-cta">
        {wa && <a className="pp-wa" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={20} aria-hidden /> Falar no WhatsApp</a>}
        {p.instagram && <a className="pp-ig" href={`https://instagram.com/${p.instagram}`} target="_blank" rel="noopener noreferrer"><Instagram size={20} aria-hidden /> @{p.instagram}</a>}
      </div>
    </section>

    {(p.about || specialties.length > 0) && <section className="pp-card">
      {p.about && <><h2>Sobre mim</h2><p className="pp-about">{p.about}</p></>}
      {specialties.length > 0 && <><h2>Especialidades</h2><ul className="pp-chips">{specialties.map(s => <li key={s}>{s}</li>)}</ul></>}
    </section>}

    {p.reviewer && <p className="pp-seal"><BadgeCheck size={20} aria-hidden /> Responsável pela revisão dos treinos do app VIVA+.</p>}

    <section className="pp-viva">
      <span className="pp-eyebrow"><Sparkles size={14} aria-hidden /> CONVITE DE {first.toUpperCase()}</span>
      <h2>Treino em dia e <em>dinheiro sobrando</em> no fim do mês</h2>
      <p>A VIVA+ diz quanto você pode gastar por dia e anota seus gastos pelo WhatsApp. Entrando pelo convite de {first}, você começa grátis e ganha 7 dias de Pro, sem cartão.</p>
      <Link className="pp-join" href={`/cadastro?convite=${p.code}`}>Entrar com o convite de {first}</Link>
    </section>

    <p className="pp-foot">Os treinos sugeridos pelo app VIVA+ são gerais e não substituem o acompanhamento individual de um profissional de Educação Física. <Link href="/parceiros">É personal? Seja parceiro</Link></p>
  </main>;
}
