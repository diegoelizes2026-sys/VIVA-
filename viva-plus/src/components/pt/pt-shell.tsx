import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** Moldura simples do Painel do Personal e da área de treinos do aluno (fora do menu financeiro). */
export default function PtShell({ tag, children }: { tag: string; children: React.ReactNode }) {
  return <div className="pp-app">
    <header className="pp-top">
      <Link href="/meu-dia" className="pp-top-back" aria-label="Voltar ao app"><ArrowLeft size={18} /></Link>
      <span className="pp-brand">VIVA<span>+</span> <em>{tag}</em></span>
      <span className="pp-top-gap" />
    </header>
    <main id="conteudo" className="pp-main">{children}</main>
  </div>;
}
