import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import AnamneseForm from "@/components/anamnese-form";

// Link da anamnese que o personal parceiro manda ao aluno: vivamaiss.app.br/anamnese/TOKEN
export const metadata: Metadata = { title: "Anamnese", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Info = { student_name: string; extra_questions: string[] | null; status: "sent" | "answered"; partner_name: string; partner_cref: string; partner_photo: string | null };

export default async function AnamnesePage({ params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("viva_anamnese_public", { p_token: token });
  if (error) console.error("VIVA anamnese page", error);
  const info = data as Info | null;
  if (!info) notFound();
  const first = info.student_name.split(" ")[0];
  const initials = info.partner_name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();

  return <main id="conteudo" className="an-page">
    <header className="an-top"><Link href="/" className="pp-logo">VIVA<span>+</span></Link><span className="pp-tag">Anamnese</span></header>
    <section className="an-hero">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {info.partner_photo ? <img src={info.partner_photo} alt={`Foto de ${info.partner_name}`} width={72} height={72} /> : <span className="an-ini" aria-hidden>{initials}</span>}
      <div>
        <h1>Olá, {first}!</h1>
        <p><b>{info.partner_name}</b> pediu para você responder esta anamnese antes de montar seu treino. Leva uns 5 minutos.</p>
        <small><BadgeCheck size={15} aria-hidden /> CREF {info.partner_cref} · personal parceiro VIVA+</small>
      </div>
    </section>
    {info.status === "answered"
      ? <section className="an-done"><CheckCircle2 size={44} aria-hidden /><h2>Anamnese já respondida</h2><p>Suas respostas já estão com {info.partner_name}. Se precisar mudar algo, fale direto com seu personal.</p></section>
      : <AnamneseForm token={token} firstName={first} personalName={info.partner_name} extra={info.extra_questions || []} />}
    <p className="pp-foot">Este questionário não substitui avaliação médica. Em caso de dor no peito, tontura ou falta de ar, procure um médico.</p>
  </main>;
}
