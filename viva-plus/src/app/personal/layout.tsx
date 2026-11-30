import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PtShell from "@/components/pt/pt-shell";

export const metadata = { title: "Painel do Personal", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Painel do Personal: só para personal com cadastro aprovado na Rede de Personais VIVA+.
export default async function PersonalLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fpersonal");
  const { data: profile } = await supabase.from("viva_partner_profiles").select("status").eq("user_id", user.id).maybeSingle();
  if (profile?.status !== "approved") redirect("/parceiros#cadastro");
  return <PtShell tag="Personal">{children}</PtShell>;
}
