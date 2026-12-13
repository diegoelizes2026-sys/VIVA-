"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, X } from "lucide-react";

const KEY = "viva-pt-pro-nudge-hidden";

/** Aluno de personal no plano grátis: o treino com o personal é grátis; o Pro libera o resto da VIVA sem limite. */
export default function ProNudge({ price, credits }: { price: number; credits: number }) {
  const [hidden, setHidden] = useState(true);
  // Fechado pelo aluno: volta a aparecer depois de 7 dias.
  useEffect(() => { try { const until = Number(localStorage.getItem(KEY) || 0); setHidden(until > Date.now()); } catch { setHidden(false); } }, []);
  if (hidden) return null;
  const close = () => { try { localStorage.setItem(KEY, String(Date.now() + 7 * 86400000)); } catch { /* sem armazenamento */ } setHidden(true); };
  const money = price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return <section className="pp-card pp-pro-nudge" aria-label="VIVA+ Pro">
    <button type="button" className="pp-pro-close" onClick={close} aria-label="Fechar"><X size={16} /></button>
    <span className="pp-eyebrow"><Sparkles size={13} aria-hidden /> VIVA+ PRO</span>
    <b>Seu treino com o personal é grátis na VIVA</b>
    <p>Quer ir além? Com o Pro você tem {credits} créditos de IA por mês para conversar com a VIVA, manda áudio e foto de comprovante, usa o Radar de Preços e organiza o dinheiro sem planilha.</p>
    <Link className="pp-btn sm" href="/planos">Conhecer o Pro · {money}/mês</Link>
  </section>;
}
