// Etapa 10 — planos que o personal vende (usado no painel e na página pública). Sem dados privados aqui.
export type OfferMode = "presencial" | "online" | "hibrido";
export type Billing = "mensal" | "trimestral" | "semestral" | "anual" | "unico";
export type PtOffer = { id: string; name: string; mode: OfferMode; description: string | null; price_cents: number; billing: Billing; sessions_per_week: number | null; session_min: number | null; benefits: string[]; contract_url: string | null; published?: boolean; highlight: boolean; position?: number };

export const MODES: { id: OfferMode; label: string }[] = [{ id: "presencial", label: "Presencial" }, { id: "online", label: "Online" }, { id: "hibrido", label: "Híbrido" }];
export const BILLINGS: { id: Billing; label: string; per: string }[] = [
  { id: "mensal", label: "Mensal", per: "/mês" }, { id: "trimestral", label: "Trimestral", per: "/trimestre" }, { id: "semestral", label: "Semestral", per: "/semestre" },
  { id: "anual", label: "Anual", per: "/ano" }, { id: "unico", label: "Pagamento único", per: "" },
];
export const modeLabel = (m: OfferMode) => MODES.find(x => x.id === m)?.label ?? m;
export const perLabel = (b: Billing) => BILLINGS.find(x => x.id === b)?.per ?? "";
const MONTHS: Record<Billing, number> = { mensal: 1, trimestral: 3, semestral: 6, anual: 12, unico: 0 };

export function brl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).replace(/ /g, " ");
}
/** "R$ 350/mês" ou "R$ 900/trimestre (R$ 300/mês)". */
export function priceLine(o: Pick<PtOffer, "price_cents" | "billing">) {
  if (o.price_cents === 0) return "Grátis";
  const m = MONTHS[o.billing];
  return `${brl(o.price_cents)}${perLabel(o.billing)}${m > 1 ? ` (${brl(Math.round(o.price_cents / m))}/mês)` : ""}`;
}
export function sessionsLine(o: Pick<PtOffer, "sessions_per_week" | "session_min">) {
  return [o.sessions_per_week ? `${o.sessions_per_week}x por semana` : "", o.session_min ? `${o.session_min} min por aula` : ""].filter(Boolean).join(" · ");
}

/** Modelos para começar rápido (o personal ajusta preço e textos). */
export const OFFER_TEMPLATES: Omit<PtOffer, "id">[] = [
  { name: "Personal presencial", mode: "presencial", description: "Aulas individuais com acompanhamento de perto, correção de execução e ajustes a cada semana.", price_cents: 0, billing: "mensal", sessions_per_week: 3, session_min: 60, benefits: ["Treino montado para você no app", "Avaliação física periódica", "Ajustes de carga e exercícios", "Suporte pelo chat"], contract_url: null, highlight: true },
  { name: "Consultoria online", mode: "online", description: "Treino personalizado no app para você fazer onde estiver, com feedback e ajustes pelo chat.", price_cents: 0, billing: "mensal", sessions_per_week: null, session_min: null, benefits: ["Treino com vídeos no app", "Check-in semanal", "Revisão da ficha a cada 4 semanas", "Suporte pelo chat"], contract_url: null, highlight: false },
  { name: "Plano trimestral presencial", mode: "presencial", description: "Três meses de acompanhamento com desconto para quem quer resultado com constância.", price_cents: 0, billing: "trimestral", sessions_per_week: 2, session_min: 60, benefits: ["Valor menor por mês", "Avaliação no início e no fim", "Treino no app"], contract_url: null, highlight: false },
];
