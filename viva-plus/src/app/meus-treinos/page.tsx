import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PtShell from "@/components/pt/pt-shell";
import StudentWorkouts from "@/components/pt/student-workouts";

export const metadata = { title: "Meus treinos", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Aluno: treinos montados pelo personal dele.
export default async function MyWorkoutsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fmeus-treinos");
  return <PtShell tag="Treinos"><StudentWorkouts /></PtShell>;
}
