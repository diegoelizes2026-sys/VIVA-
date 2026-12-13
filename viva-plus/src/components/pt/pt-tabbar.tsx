"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Dumbbell, Home, LayoutGrid, Users, Wallet } from "lucide-react";

export const PT_TABS = [
  { id: "inicio", label: "Início", icon: Home },
  { id: "alunos", label: "Alunos", icon: Users },
  { id: "treinos", label: "Treinos", icon: Dumbbell },
  { id: "financeiro", label: "Financeiro", icon: Wallet },
  { id: "mais", label: "Mais", icon: LayoutGrid },
] as const;
export type PtTab = (typeof PT_TABS)[number]["id"];

/** Barra de abas do Painel do Personal (fixa embaixo, como num aplicativo). */
export default function PtTabBar() {
  const path = usePathname() || "/personal";
  const aba = useSearchParams().get("aba");
  const active: PtTab = path.startsWith("/personal/aluno") ? "alunos" : /^\/personal\/(videos|anamneses|exercicios)/.test(path) ? "mais"
    : (PT_TABS.some(t => t.id === aba) ? aba : "inicio") as PtTab;
  return <nav className="pp-tabbar" aria-label="Painel do Personal">
    {PT_TABS.map(({ id, label, icon: Icon }) => <Link key={id} href={id === "inicio" ? "/personal" : `/personal?aba=${id}`} className={active === id ? "on" : ""} aria-current={active === id ? "page" : undefined} replace={path === "/personal"} scroll={false}>
      <span><Icon size={22} strokeWidth={active === id ? 2.4 : 2} aria-hidden /></span>{label}
    </Link>)}
  </nav>;
}
