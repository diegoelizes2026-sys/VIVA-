import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OFFER_COOKIE, funnelEligible } from "@/lib/funnel-offer";
import { FUNNEL_OFFER, FUNNEL_PRICE_BRL, PRO_MONTHLY_BRL } from "@/lib/life-diagnostic";
import ProOfferCheckout from "@/components/pro-offer-checkout";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeLife } from "@/lib/life-diagnostic";

export const metadata = { title: "Assine o Pro", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Tela de pagamento do funil do tráfego pago: gancho, VIVA Pro anual por R$48,90 e garantia de 7 dias.
export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/cadastro?origem=" + FUNNEL_OFFER);
  const { data: current } = await supabase.from("viva_subscriptions").select("plan_id,gateway").eq("user_id", user.id)
    .eq("status", "active").neq("plan_id", "free").neq("gateway", "trial").gt("current_period_end", new Date().toISOString()).limit(1).maybeSingle();
  if (current) redirect("/meu-dia");
  const funnel = funnelEligible((await cookies()).get(OFFER_COOKIE)?.value, user.user_metadata);
  const { data: plan } = await supabase.from("viva_plans").select("monthly_price_brl,annual_price_brl").eq("id", "pro").maybeSingle();
  // Riscado: 12 mensalidades do Pro. Sem o preço do funil, vale o anual do site.
  const monthly = Number(plan?.monthly_price_brl) > 0 ? Number(plan!.monthly_price_brl) : PRO_MONTHLY_BRL;
  const regular = Math.round(monthly * 12 * 100) / 100;
  const annual = Number(plan?.annual_price_brl) > 0 ? Number(plan!.annual_price_brl) : FUNNEL_PRICE_BRL;
  // Registra a visita à tela de pagamento (para o lembrete de quem não pagou). Só a primeira visita conta.
  try {
    const raw = user.user_metadata?.life_answers as Record<string, string> | undefined;
    const worst = raw && typeof raw === "object" && Object.keys(raw).length >= 8 ? computeLife(raw).worst : null;
    await createAdminClient().from("viva_funnel_checkouts").upsert({ user_id: user.id, offer_until: null, worst_area: worst }, { onConflict: "user_id", ignoreDuplicates: true });
  } catch (e) { console.error("VIVA funnel checkout view", e); }
  const firstName = String(user.user_metadata?.full_name || "").trim().split(" ")[0] || "";
  return <ProOfferCheckout funnel={funnel} regular={regular} annual={annual} firstName={firstName} hasAnswers={!!user.user_metadata?.life_answers} />;
}
