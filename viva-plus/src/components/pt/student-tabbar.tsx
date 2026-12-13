"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarCheck, Dumbbell, LineChart, MessageSquareText, UserRound } from "lucide-react";
import type { StudentSection } from "@/components/pt/student-workouts";

export const STUDENT_TABS: { id: StudentSection; label: string; icon: typeof Dumbbell }[] = [
  { id: "treino", label: "Treino", icon: Dumbbell },
  { id: "frequencia", label: "Frequência", icon: CalendarCheck },
  { id: "avaliacoes", label: "Evolução", icon: LineChart },
  { id: "feedbacks", label: "Feedbacks", icon: MessageSquareText },
  { id: "personal", label: "Personal", icon: UserRound },
];

/** Abas da área "Meu Personal" do aluno (fixas embaixo, como num aplicativo). */
export default function StudentTabBar() {
  const aba = useSearchParams().get("aba");
  const active = STUDENT_TABS.some(t => t.id === aba) ? aba : "treino";
  return <nav className="pp-tabbar" aria-label="Meu Personal">
    {STUDENT_TABS.map(({ id, label, icon: Icon }) => <Link key={id} href={id === "treino" ? "/meu-personal" : `/meu-personal?aba=${id}`} replace scroll={false} className={active === id ? "on" : ""} aria-current={active === id ? "page" : undefined}>
      <span><Icon size={22} strokeWidth={active === id ? 2.4 : 2} aria-hidden /></span>{label}
    </Link>)}
  </nav>;
}
