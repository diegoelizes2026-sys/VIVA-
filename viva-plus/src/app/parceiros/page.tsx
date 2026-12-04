import Link from "next/link";
import {
  ArrowRight, BadgeCheck, Banknote, CalendarCheck, ClipboardList, Dumbbell, Gift, Home, MapPin, MapPinned,
  Monitor, Radar, Sparkles, Trees, Users, UserRoundPlus, ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import PartnerApply from "@/components/partner-apply";
import CopyLink from "@/components/copy-link";
import { PUBLIC_SITE } from "@/lib/site";

export const metadata = {
  title: "Seja Personal Parceiro",
  description: "Personal trainer: ganhe alunos e uma renda extra com a VIVA+. Apareça para pessoas da sua cidade, organize treinos e avaliações e ganhe por cada assinante pelo seu link.",
  alternates: { canonical: "/parceiros" },
};
export const dynamic = "force-dynamic";

// Rede de Personais VIVA+: página pública de convite + cadastro (para quem está logado).
export default async function ParceirosPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: plan }, { data: mine }] = await Promise.all([
    supabase.from("viva_plans").select("monthly_price_brl").eq("id", "personal").maybeSingle(),
    user ? supabase.from("viva_partner_profiles").select("status").eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const price = Number(plan?.monthly_price_brl ?? 28.9).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const signup = user ? "#cadastro" : "/cadastro?next=%2Fparceiros";
  const ctaLabel = mine ? "VER MEU CADASTRO" : "QUERO ME CADASTRAR NA VIVA+";
  const pageLink = `${PUBLIC_SITE}/parceiros`;

  const perks = [
    { icon: Users, t: "Mais alunos", d: "Apareça no Radar de Personais para pessoas da sua cidade, com seu WhatsApp e Instagram." },
    { icon: Banknote, t: "Renda extra", d: "Ganhe R$ 10 no Pix por assinante do Pro pelo seu link, sem limite por mês." },
    { icon: ClipboardList, t: "Gestão completa", d: `Alunos, treinos com seus vídeos, avaliações, feedbacks e mensalidades no Painel do Personal (${price}/mês).` },
    { icon: Gift, t: "Bônus por indicações", d: "Mais R$ 50 de bônus a cada 10 assinantes pelo seu link." },
    { icon: BadgeCheck, t: "Selo profissional", d: "Seu CREF é conferido pela VIVA+ e aparece com o selo no seu perfil. Mais credibilidade para quem te procura." },
    { icon: Sparkles, t: "VIVA+ Pro incluso", d: "No plano do painel você também usa a VIVA+ Pro completa, com ferramentas avançadas para gerenciar seu trabalho." },
  ];
  const steps = [
    { icon: UserRoundPlus, t: "Acesse o link de cadastro", d: "Crie sua conta grátis na VIVA+ em 1 minuto." },
    { icon: ClipboardList, t: "Preencha seus dados profissionais", d: "Nome, CREF, cidade, foto, contatos e onde você atende." },
    { icon: Radar, t: "Aguarde a validação e apareça no Radar", d: "Conferimos seu CREF em até 2 dias úteis. Aprovado, você aparece no Radar de Personais." },
  ];
  const places = [
    { icon: Dumbbell, t: "Na academia", d: "Escolha a academia onde você dá aula." },
    { icon: Home, t: "A domicílio", d: "Defina até quantos km você vai até o aluno." },
    { icon: Monitor, t: "Online", d: "Atenda alunos de qualquer cidade." },
    { icon: Trees, t: "Ao ar livre", d: "Praças, parques e orla." },
    { icon: MapPinned, t: "Outro local", d: "Estúdio, condomínio ou espaço próprio." },
  ];

  return <main id="conteudo" className="pa-page pl">
    <header className="pl-top">
      <Link href="/" className="pl-logo" aria-label="VIVA+ Personal, página inicial">VIVA<span>+</span><small>PERSONAL</small></Link>
      <nav>
        {!user && <Link href="/login?next=%2Fparceiros" className="pl-top-link">Entrar</Link>}
        <Link href={signup} className="pl-top-cta">{mine ? "Meu cadastro" : "Cadastrar"}</Link>
      </nav>
    </header>

    <section className="pl-hero">
      <div className="pl-hero-text">
        <span className="pl-eyebrow"><ShieldCheck aria-hidden /> REDE DE PERSONAIS VIVA+</span>
        <h1>Personal Trainer: ganhe alunos e uma <em>renda extra</em> com a VIVA+.</h1>
        <p>A VIVA+ conecta você a novos alunos da sua cidade e ajuda a organizar seus treinos, avaliações e feedbacks em um só lugar.</p>
        <div className="pl-hero-cta">
          <Link href={signup} className="pl-btn">{ctaLabel} <ArrowRight aria-hidden /></Link>
          {!user && <Link href="/login?next=%2Fparceiros" className="pl-ghost">Já tenho conta</Link>}
        </div>
        <ul className="pl-trust">
          <li><BadgeCheck aria-hidden /> CREF conferido</li>
          <li><Banknote aria-hidden /> R$ 10 por assinante</li>
          <li><CalendarCheck aria-hidden /> Sem contrato longo</li>
        </ul>
      </div>
      <div className="pl-hero-media" aria-hidden>
        <img className="pl-ph a" src="/rede-personal/personal-mulher.webp" alt="" width={540} height={756} fetchPriority="high" />
        <img className="pl-ph b" src="/rede-personal/personal-homem.webp" alt="" width={540} height={756} fetchPriority="high" />
        <div className="pl-float f1"><MapPin /> <span><b>Radar de Personais</b>Alunos da sua cidade</span></div>
        <div className="pl-float f2"><BadgeCheck /> <span><b>Selo profissional</b>CREF verificado</span></div>
      </div>
    </section>

    <section className="pl-sec">
      <div className="pl-head"><span className="pl-kicker">BENEFÍCIOS</span><h2>Por que ser Personal Parceiro</h2></div>
      <div className="pl-perks">{perks.map(p => { const I = p.icon; return <article key={p.t}><i><I aria-hidden /></i><h3>{p.t}</h3><p>{p.d}</p></article>; })}</div>
    </section>

    <section className="pl-sec pl-soft">
      <div className="pl-head"><span className="pl-kicker">COMO FUNCIONA</span><h2>Três passos para começar</h2></div>
      <ol className="pl-steps">{steps.map((s, i) => { const I = s.icon; return <li key={s.t}><span className="pl-num">{i + 1}</span><I aria-hidden className="pl-step-ic" /><h3>{s.t}</h3><p>{s.d}</p></li>; })}</ol>
      <p className="pl-note">Para usar o Painel do Personal (alunos, treinos, avaliações e mensalidades), assine o plano de {price}/mês. Cancele quando quiser.</p>
    </section>

    <section className="pl-sec">
      <div className="pl-linkcard">
        <div>
          <span className="pl-kicker">LINK DE CADASTRO</span>
          <h2>Acesse ou compartilhe o link</h2>
          <p>Mande para outros personais que querem entrar na rede. Depois de aprovado, você recebe o <b>seu link de convite</b> para alunos e ganha por cada assinante.</p>
        </div>
        <CopyLink link={pageLink} />
      </div>
    </section>

    <section className="pl-sec">
      <div className="pl-head"><span className="pl-kicker">LOCALIZAÇÃO</span><h2>Onde você atende?</h2><p>Depois do cadastro, você marca onde e como atende. É isso que coloca você no <b>Radar de Personais</b> para os alunos mais próximos.</p></div>
      <div className="pl-places">{places.map(p => { const I = p.icon; return <div key={p.t}><i><I aria-hidden /></i><b>{p.t}</b><span>{p.d}</span></div>; })}</div>
    </section>

    <section className="pl-sec" id="cadastro">
      {user ? <div className="pa-card pl-form-card">
        <h2>Seu cadastro de parceiro</h2>
        <PartnerApply />
      </div> : <div className="pl-final">
        <h2>Pronto para ganhar alunos e renda extra?</h2>
        <p>Crie sua conta grátis, preencha seus dados e comece a aparecer no Radar de Personais.</p>
        <Link href={signup} className="pl-btn pl-btn-xl">QUERO ME CADASTRAR NA VIVA+ <ArrowRight aria-hidden /></Link>
        <Link href="/login?next=%2Fparceiros" className="pl-final-link">Já tenho conta: entrar</Link>
      </div>}
    </section>

    <p className="pa-foot pl-foot">Os treinos da VIVA são sugestões gerais e não substituem o acompanhamento individual de um profissional. É exigido CREF ativo. <Link href="/termos">Termos de Uso</Link></p>
  </main>;
}
