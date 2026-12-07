import { createAdminClient } from "@/lib/supabase/admin";
import { notifyWhatsappPlanActive } from "@/lib/whatsapp";
import { emailOnce } from "@/lib/email";
import { welcomeEmail } from "@/lib/email-messages";

/** Teste grátis do Pro desligado: agora a venda é o Pro anual. Quem já está no teste termina normalmente. */
export const PRO_TRIAL_ENABLED = false;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { rpc: (fn: string, args?: Record<string, unknown>) => any };

/**
 * Presente de boas-vindas: quem nunca teve plano (nem teste) ganha 7 dias do Pro na hora,
 * sem precisar procurar o botão. Uma vez por conta (regra no banco: viva_start_pro_trial).
 * Devolve true só na vez em que o teste começou. Nunca lança erro.
 */
export async function ensureWelcomeTrial(supabase: Db, userId: string) {
  if (!PRO_TRIAL_ENABLED) return false;
  try {
    const { data: status } = await supabase.rpc("viva_trial_status");
    if (!(status as { eligible?: boolean } | null)?.eligible) return false;
    const { error } = await supabase.rpc("viva_start_pro_trial");
    if (error) return false;
    await supabase.rpc("viva_get_ai_quota").then(() => null, () => null);
    const admin = createAdminClient();
    await notifyWhatsappPlanActive(admin, userId);
    await emailOnce(admin, userId, "welcome:" + userId, "activation", welcomeEmail);
    return true;
  } catch (e) {
    console.error("VIVA welcome trial", e);
    return false;
  }
}
