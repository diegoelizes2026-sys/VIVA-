import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PtTabBar from "@/components/pt/pt-tabbar";
import StudentTabBar from "@/components/pt/student-tabbar";

/**
 * Moldura de app do Painel do Personal: barra de cima fixa, conteúdo que rola por dentro
 * e (no painel) barra de abas embaixo, como um aplicativo.
 */
export default function PtShell({ tag, children, nav = false, back = "/meu-dia" }: { tag: string; children: React.ReactNode; nav?: boolean | "student"; back?: string }) {
  return <div className={"pp-app" + (nav ? " has-nav" : "")}>
    <header className="pp-top">
      <Link href={back} className="pp-top-back" aria-label="Voltar"><ArrowLeft size={18} /></Link>
      <span className="pp-brand">VIVA<span>+</span> <em>{tag}</em></span>
      <span className="pp-top-gap" />
    </header>
    <main id="conteudo" className="pp-main">{children}</main>
    {nav && <Suspense fallback={null}>{nav === "student" ? <StudentTabBar /> : <PtTabBar />}</Suspense>}
  </div>;
}
