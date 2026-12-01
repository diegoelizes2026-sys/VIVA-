import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PtShell from "@/components/pt/pt-shell";
import TrainerSubscribe, { RenewBanner } from "@/components/pt/trainer-subscribe";

export const metadata = { title: "Painel do Personal", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Painel do Personal: personal com cadastro aprovado e assinatura mensal do plano Personal em dia.
export default async function PersonalLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fpersonal");
  const { data: profile } = await supabase.from("viva_partner_profiles").select("status,display_name").eq("user_id", user.id).maybeSingle();
  if (profile?.status !== "approved") redirect("/parceiros#cadastro");
  const [{ data: active }, { data: plan }, { data: lastSub }, { count: pastSubs }] = await Promise.all([
    supabase.rpc("viva_is_trainer"),
    supabase.from("viva_plans").select("monthly_price_brl").eq("id", "personal").maybeSingle(),
    supabase.from("viva_subscriptions").select("status,current_period_end,payment_method,gateway").eq("user_id", user.id).eq("plan_id", "personal").order("current_period_end", { ascending: false }).limit(1).maybeSingle(),
    // Teste grátis: só para quem nunca teve o Plano Personal (pagamento iniciado e não concluído não conta).
    supabase.from("viva_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("plan_id", "personal").neq("status", "pending"),
  ]);
  if (!active) return <PtShell tag="Personal"><TrainerSubscribe name={profile.display_name} price={Number(plan?.monthly_price_brl ?? 28.9)} expired={Boolean(lastSub && lastSub.status !== "pending")} canTrial={!pastSubs} trialEnded={lastSub?.gateway === "trial"} /></PtShell>;
  // Plano vencendo em até 5 dias (Pix ou presente; cartão renova sozinho): aviso com botão de renovar.
  const end = lastSub?.current_period_end ? new Date(lastSub.current_period_end).getTime() : 0;
  const daysLeft = Math.ceil((end - Date.now()) / 86400000);
  const renew = end > Date.now() && daysLeft <= 5 && !(lastSub?.payment_method === "card" && lastSub?.gateway !== "gift");
  return <PtShell tag="Personal" nav>{renew && <RenewBanner days={daysLeft} price={Number(plan?.monthly_price_brl ?? 28.9)} trial={lastSub?.gateway === "trial"} />}{children}</PtShell>;
}
