import { createClient } from "@/lib/supabase/server";
import AnamneseManager from "@/components/pt/anamnese-manager";

export const metadata = { title: "Anamnese" };
export default async function AnamnesesPage({ searchParams }: { searchParams: Promise<{ aluno?: string }> }) {
  const { aluno } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = await supabase.from("viva_partner_profiles").select("display_name").eq("user_id", user!.id).maybeSingle();
  return <AnamneseManager trainerName={data?.display_name ?? "seu personal"} initialStudent={aluno && /^[0-9a-f-]{36}$/i.test(aluno) ? aluno : undefined} />;
}
