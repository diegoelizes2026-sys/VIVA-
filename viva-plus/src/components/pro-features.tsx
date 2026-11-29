import { BellRing, CalendarCheck, HeartPulse, Mic, PiggyBank, Sparkles, Tag } from "lucide-react";
import { brl, FUNNEL_PRICE_BRL, FUNNEL_REGULAR_BRL } from "@/lib/life-diagnostic";

/** O que vem no VIVA Pro: cartões com ícone, usados no resultado do diagnóstico e na tela de pagamento. */
const FEATURES = [
  { icon: CalendarCheck, title: "Seu número do dia", text: "Todo bom dia no WhatsApp: quanto você pode gastar hoje sem faltar até o salário." },
  { icon: Mic, title: "Fala que a VIVA anota", text: "Manda um áudio ou a foto do comprovante. Ela registra o gasto na hora." },
  { icon: BellRing, title: "Nenhuma conta esquecida", text: "Lembrete antes de vencer luz, cartão, aluguel e parcelas." },
  { icon: PiggyBank, title: "Plano para sair das dívidas", text: "Passo a passo para organizar, renegociar e começar a guardar." },
  { icon: Sparkles, title: "Diagnóstico completo", text: "As notas das 5 áreas da sua vida e o plano de cada uma." },
  { icon: HeartPulse, title: "Saúde junto", text: "Foto do prato com calorias, água e treinos, tudo pelo WhatsApp." },
];

export default function ProFeatures({ dark = false }: { dark?: boolean }) {
  return <div className={"pf" + (dark ? " pf-dark" : "")}>
    <h3>O que vem no VIVA Pro</h3>
    <ul>{FEATURES.map(f => <li key={f.title}><span className="pf-ic"><f.icon aria-hidden /></span><div><b>{f.title}</b><small>{f.text}</small></div></li>)}</ul>
  </div>;
}

/** Selo de preço do funil: o Pro custa R$29,90 no site; quem faz o diagnóstico assina por R$19,90, sem prazo. */
export function FunnelPrice() {
  return <div className="pf-price">
    <Tag aria-hidden />
    <div><b>Preço exclusivo de quem fez o diagnóstico</b>
      <span>VIVA Pro de <s>{brl(FUNNEL_REGULAR_BRL)}</s> por <strong>{brl(FUNNEL_PRICE_BRL)}/mês</strong></span></div>
  </div>;
}
