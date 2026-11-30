import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// "Liberar Painel do Personal": presente de N dias, sem pagamento, com alunos extras além dos 10 do plano.
const Body = z.object({ user_id: z.string().uuid(), days: z.coerce.number().int().min(1).max(366), extra_students: z.coerce.number().int().min(0).max(10000) });

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { data: isAdmin } = await supabase.rpc("viva_is_admin");
  if (!isAdmin) return NextResponse.json({ error: "Acesso restrito." }, { status: 403 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Confira os dias e a quantidade de alunos." }, { status: 400 });
  const { data, error } = await supabase.rpc("viva_admin_grant_personal", { p_user_id: parsed.data.user_id, p_days: parsed.data.days, p_extra_students: parsed.data.extra_students });
  if (error) {
    console.error("VIVA admin grant personal", error);
    const msg = /no_partner_profile/.test(error.message) ? "Essa pessoa ainda não fez o cadastro de personal. Peça para ela preencher em /parceiros (nome, CREF e cidade) e tente de novo." : "Não foi possível liberar o painel.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  return NextResponse.json(data);
}
