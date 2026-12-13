import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PtTabBar from "@/components/pt/pt-tabbar";
import StudentTabBar from "@/components/pt/student-tabbar";
import { PtBell, PtMenu } from "@/components/pt/pt-header-actions";

/**
 * Moldura de app do Painel do Personal: barra de cima fixa, conteúdo que rola por dentro
 * e (no painel) barra de abas embaixo, como um aplicativo.
 */
export default function PtShell({ tag, children, nav = false, back = "/meu-dia", photo, name }: { tag: string; children: React.ReactNode; nav?: boolean | "student"; back?: string; photo?: string | null; name?: string }) {
  const trainer = nav === true;
  const initials = (name ?? "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  return <div className={"pp-app" + (nav ? " has-nav" : "") + (trainer ? " lux" : "")}>
    <header className="pp-top">
      {trainer ? <PtMenu back={back} /> : <Link href={back} className="pp-top-back" aria-label="Voltar"><ArrowLeft size={18} /></Link>}
      <span className="pp-brand">VIVA<span>+</span> <em>{tag}</em></span>
      {trainer ? <span className="pp-top-right">
        <PtBell />
        <Link href="/parceiros" className="pp-top-avatar" aria-label="Meu cadastro de personal">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={photo} alt="" width={34} height={34} /> : <span>{initials || "P"}</span>}
        </Link>
      </span> : <span className="pp-top-gap" />}
    </header>
    <main id="conteudo" className="pp-main">{children}</main>
    {nav && <Suspense fallback={null}>{nav === "student" ? <StudentTabBar /> : <PtTabBar />}</Suspense>}
  </div>;
}
