import { createClient } from "@/lib/supabase/server";
import TrainerDashboard from "@/components/pt/trainer-dashboard";

export default async function PersonalPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { aba } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = await supabase.from("viva_partner_profiles").select("display_name").eq("user_id", user!.id).maybeSingle();
  return <TrainerDashboard trainerName={data?.display_name ?? "Personal"} tab={aba} />;
}
