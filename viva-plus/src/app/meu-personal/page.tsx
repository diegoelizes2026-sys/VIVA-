import { redirect } from "next/navigation";
import PtShell from "@/components/pt/pt-shell";
import StudentWorkouts, { type StudentSection } from "@/components/pt/student-workouts";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Meu Personal", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
const SECTIONS: StudentSection[] = ["treino", "frequencia", "avaliacoes", "feedbacks", "personal"];

// Área do aluno com o personal físico, como aplicativo: Treino, Frequência, Evolução, Feedbacks e Personal (abas embaixo).
export default async function Page({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { aba } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fmeu-personal");
  const { data: trainers } = await supabase.rpc("viva_pt_my_trainers");
  if (!Array.isArray(trainers) || !trainers.length) redirect("/saude");
  const section = (SECTIONS.includes(aba as StudentSection) ? aba : "treino") as StudentSection;
  return <PtShell tag="Meu Personal" nav="student" back="/saude"><StudentWorkouts section={section} /></PtShell>;
}
