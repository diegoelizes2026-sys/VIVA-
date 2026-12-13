import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cleanAnswers } from "@/lib/anamnese";

// Link público da anamnese: o aluno responde uma vez, com consentimento para dados de saúde.
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(token)) return NextResponse.json({ error: "Link inválido." }, { status: 404 });
  const body = await request.json().catch(() => null) as { answers?: unknown; consent?: unknown } | null;
  if (!body || body.consent !== true) return NextResponse.json({ error: "Marque a autorização para enviar seus dados de saúde ao personal." }, { status: 400 });
  const supabase = await createClient();
  const { data: info, error: infoErr } = await supabase.rpc("viva_anamnese_public", { p_token: token });
  if (infoErr || !info) return NextResponse.json({ error: "Este link não existe mais." }, { status: 404 });
  const meta = info as { status: string; extra_questions: string[] | null };
  if (meta.status !== "sent") return NextResponse.json({ error: "Esta anamnese já foi respondida." }, { status: 409 });
  const cleaned = cleanAnswers(body.answers, (meta.extra_questions || []).length);
  if (!cleaned.ok) return NextResponse.json({ error: cleaned.error }, { status: 400 });
  const { error } = await supabase.rpc("viva_anamnese_submit", { p_token: token, p_answers: cleaned.answers });
  if (error) {
    console.error("VIVA anamnese submit", error);
    return NextResponse.json({ error: /not_open/.test(error.message) ? "Esta anamnese já foi respondida." : "Não consegui enviar. Tente de novo." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
