import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PtTabBar from "@/components/pt/pt-tabbar";

/**
 * Moldura de app do Painel do Personal: barra de cima fixa, conteúdo que rola por dentro
 * e (no painel) barra de abas embaixo, como um aplicativo.
 */
export default function PtShell({ tag, children, nav = false }: { tag: string; children: React.ReactNode; nav?: boolean }) {
  return <div className={"pp-app" + (nav ? " has-nav" : "")}>
    <header className="pp-top">
      <Link href="/meu-dia" className="pp-top-back" aria-label="Voltar ao app"><ArrowLeft size={18} /></Link>
      <span className="pp-brand">VIVA<span>+</span> <em>{tag}</em></span>
      <span className="pp-top-gap" />
    </header>
    <main id="conteudo" className="pp-main">{children}</main>
    {nav && <Suspense fallback={null}><PtTabBar /></Suspense>}
  </div>;
}
