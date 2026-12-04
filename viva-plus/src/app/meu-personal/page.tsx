import { redirect } from "next/navigation";
import PtShell from "@/components/pt/pt-shell";
import StudentWorkouts, { type StudentSection } from "@/components/pt/student-workouts";
import { createClient } from "@/lib/supabase/server";
import ConnectTrainer from "@/components/pt/connect-trainer";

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
  // Ainda sem personal: a mesma área mostra como se conectar (código/link) ou encontrar um perto.
  if (!Array.isArray(trainers) || !trainers.length) {
    const [{ data: requests }, { data: partner }] = await Promise.all([supabase.rpc("viva_pt_my_requests"), supabase.from("viva_partner_profiles").select("status").eq("user_id", user.id).maybeSingle()]);
    return <PtShell tag="Meu Personal" back="/saude"><ConnectTrainer waiting={(Array.isArray(requests) ? requests : []) as { trainer_name: string; whatsapp: string | null }[]} isTrainer={partner?.status === "approved"} /></PtShell>;
  }
  const section = (SECTIONS.includes(aba as StudentSection) ? aba : "treino") as StudentSection;
  return <PtShell tag="Meu Personal" nav="student" back="/saude"><StudentWorkouts section={section} /></PtShell>;
}
