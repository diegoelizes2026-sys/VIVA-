import { CheckCircle2 } from "lucide-react";
import CheckoutActions, { PendingPix } from "@/app/(app)/planos/checkout-actions";
import PersonalTrialButton from "@/components/pt/trial-button";

const PERKS = [
  "Até 10 alunos ativos (precisa de mais? +10 alunos por R$ 19,90/mês)",
  "Seu nome, foto e treinos aparecem na área Saúde da VIVA do aluno",
  "Treinos com seus vídeos, série, carga e descanso",
  "Frequência, engajamento e feedback depois de cada treino",
  "Avaliações físicas com a evolução do aluno",
  "Controle das mensalidades com lembrete no WhatsApp",
  "VIVA+ Pro incluso para você organizar o seu dinheiro",
];

/** Personal aprovado sem a assinatura em dia: mostra o plano e o pagamento (Pix ou cartão). */
export default function TrainerSubscribe({ name, price, expired, canTrial = false, trialEnded = false }: { name: string; price: number; expired: boolean; canTrial?: boolean; trialEnded?: boolean }) {
  const money = price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return <div className="pp-stack">
    <section className="pp-hero">
      <span className="pp-eyebrow">PLANO PERSONAL</span>
      <h1>{trialEnded ? "Seu teste grátis terminou" : expired ? "Renove seu Painel do Personal" : `${name.split(" ")[0]}, ative seu Painel do Personal`}</h1>
      <p>{trialEnded ? "Gostou? Assine para continuar: seus alunos, treinos e mensalidades continuam guardados." : expired ? "Sua assinatura venceu. Seus alunos e treinos continuam guardados: renove para voltar a editar e cadastrar alunos." : "Venda suas aulas e seu acompanhamento online com a VIVA: seus alunos treinam pelo app e você acompanha tudo daqui."}</p>
    </section>
    <PendingPix />
    {canTrial && <section className="pp-card pp-trial-card"><span className="pp-eyebrow">TESTE GRÁTIS</span><h2>Use o Painel do Personal por 7 dias sem pagar nada</h2><p className="pp-muted">Cadastre alunos, monte treinos (inclusive com IA), acompanhe a frequência e as mensalidades. Se gostar, assine depois.</p><PersonalTrialButton /></section>}
    <section className="pp-card">
      <div className="pp-price"><b>{money}</b><span>por mês</span></div>
      <ul className="pp-perks">{PERKS.map(p => <li key={p}><CheckCircle2 size={18} aria-hidden />{p}</li>)}</ul>
      <CheckoutActions planId="personal" interval="monthly" returnTo="/personal" successHref="/personal" successLabel="Abrir meu painel" />
      <small className="pp-muted">Pix: você paga mês a mês. Cartão: renova sozinho e você cancela quando quiser. O valor das suas aulas é combinado entre você e o aluno.</small>
    </section>
  </div>;
}

/** Aviso no topo do painel quando o plano está perto de vencer. */
export function RenewBanner({ days, price, trial = false }: { days: number; price: number; trial?: boolean }) {
  const money = price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return <section className="pp-card pp-renew" role="status">
    <b>{trial ? (days <= 1 ? "Seu teste grátis termina amanhã" : `Seu teste grátis termina em ${days} dias`) : days <= 1 ? "Seu Painel do Personal vence amanhã" : `Seu Painel do Personal vence em ${days} dias`}</b>
    <span className="pp-muted">{trial ? `Gostou? Assine por ${money}/mês para seus alunos e treinos continuarem ativos.` : `Renove por ${money} para seus alunos continuarem com você na VIVA.`} Se preferir não lembrar todo mês, assine no cartão: renova sozinho.</span>
    <CheckoutActions planId="personal" interval="monthly" returnTo="/personal" successHref="/personal" successLabel="Voltar ao painel" />
  </section>;
}
