import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PtShell from "@/components/pt/pt-shell";
import TrainerSubscribe from "@/components/pt/trainer-subscribe";

export const metadata = { title: "Painel do Personal", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Painel do Personal: personal com cadastro aprovado e assinatura mensal do plano Personal em dia.
export default async function PersonalLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fpersonal");
  const { data: profile } = await supabase.from("viva_partner_profiles").select("status,display_name").eq("user_id", user.id).maybeSingle();
  if (profile?.status !== "approved") redirect("/parceiros#cadastro");
  const [{ data: active }, { data: plan }, { data: lastSub }] = await Promise.all([
    supabase.rpc("viva_is_trainer"),
    supabase.from("viva_plans").select("monthly_price_brl").eq("id", "personal").maybeSingle(),
    supabase.from("viva_subscriptions").select("status,current_period_end").eq("user_id", user.id).eq("plan_id", "personal").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!active) return <PtShell tag="Personal"><TrainerSubscribe name={profile.display_name} price={Number(plan?.monthly_price_brl ?? 49.9)} expired={Boolean(lastSub && lastSub.status !== "pending")} /></PtShell>;
  return <PtShell tag="Personal">{children}</PtShell>;
}
