import Link from "next/link";
import { BadgeCheck, MapPin, Banknote, Gift, Users, Sparkles, Dumbbell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import PartnerApply from "@/components/partner-apply";

export const metadata = {
  title: "Seja Personal Parceiro",
  description: "Personal trainer: venda suas aulas e seu acompanhamento online pela VIVA+. Seus alunos te encontram na área Saúde, com seus treinos, vídeos e avaliações.",
  alternates: { canonical: "/parceiros" },
};
export const dynamic = "force-dynamic";

// Rede de Personais VIVA+: página pública de convite + cadastro (para quem está logado).
export default async function ParceirosPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: plan } = await supabase.from("viva_plans").select("monthly_price_brl").eq("id", "personal").maybeSingle();
  const price = Number(plan?.monthly_price_brl ?? 49.9).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const perks = [
    { icon: Dumbbell, t: "Painel do Personal", d: `Venda suas aulas e seu acompanhamento online: alunos, treinos com seus vídeos, avaliações, feedback e mensalidades. ${price}/mês.` },
    { icon: MapPin, t: "Alunos da sua cidade", d: "Seu perfil aparece na área de Saúde da VIVA para quem mora perto de você, com WhatsApp e Instagram." },
    { icon: Banknote, t: "R$ 10 por assinante", d: "Cada aluno ou seguidor que assinar o Pro pelo seu link rende R$ 10 no Pix, sem limite por mês." },
    { icon: Gift, t: "R$ 50 de bônus", d: "A cada 10 assinantes pelo seu link, mais R$ 50 caem para você." },
    { icon: Sparkles, t: "VIVA+ Pro incluso", d: "No plano do painel você também usa a VIVA completa para organizar o seu dinheiro." },
    { icon: BadgeCheck, t: "Selo de profissional", d: "Seu CREF aparece junto do seu nome. Mais confiança para quem te procura." },
    { icon: Users, t: "Seu aluno vê você na VIVA", d: "Pelo seu link, o aluno entra na VIVA e encontra você, com foto e treinos, na área Saúde. Sem contrato longo: cancele quando quiser." },
  ];
  return <main id="conteudo" className="pa-page">
    <header className="pa-top"><Link href="/" className="pa-logo">VIVA<span>+</span></Link>{!user && <Link href="/login?next=%2Fparceiros" className="pa-top-link">Entrar</Link>}</header>
    <section className="pa-hero">
      <span className="pa-eyebrow">REDE DE PERSONAIS VIVA+</span>
      <h1>Personal trainer: ganhe alunos e uma renda extra com a VIVA+</h1>
      <p>A VIVA+ ajuda as pessoas a organizar o dinheiro e cuidar da saúde. Na área de treinos, mostramos <b>personais parceiros da cidade</b> de cada usuário.</p>
    </section>
    <section className="pa-perks">{perks.map(p => { const I = p.icon; return <div key={p.t}><I aria-hidden /><b>{p.t}</b><span>{p.d}</span></div>; })}</section>
    <section className="pa-card" id="cadastro">
      <h2>{user ? "Seu cadastro de parceiro" : "Como entrar na rede"}</h2>
      {user ? <PartnerApply /> : <>
        <ol className="pa-steps"><li>Crie sua conta grátis na VIVA+ (1 minuto).</li><li>Preencha seus dados: nome, CREF, cidade, foto e contatos.</li><li>A gente confere seu CREF e aprova em até 2 dias úteis.</li><li>Assine o Painel do Personal ({price}/mês) e mande o link para os seus alunos.</li></ol>
        <div className="pa-cta"><Link className="pa-btn" href="/cadastro?next=%2Fparceiros">Criar conta e me cadastrar</Link><Link className="pa-ghost" href="/login?next=%2Fparceiros">Já tenho conta</Link></div>
      </>}
    </section>
    <p className="pa-foot">Os treinos da VIVA são sugestões gerais e não substituem o acompanhamento individual de um profissional. É exigido CREF ativo. <Link href="/termos">Termos de Uso</Link></p>
  </main>;
}
