import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// Área do Personal: o personal edita a própria página de divulgação (/personal/CODIGO).
const Body = z.object({
  headline: z.string().trim().max(90, "O título pode ter até 90 letras.").optional().default(""),
  about: z.string().trim().max(600, "O texto “Sobre mim” pode ter até 600 letras.").optional().default(""),
  specialties: z.array(z.string().trim().max(30, "Cada especialidade pode ter até 30 letras.")).max(6, "Escolha até 6 especialidades.").optional().default([]),
  modes: z.array(z.enum(["online", "presencial", "domicilio"])).max(3).optional().default([]),
  published: z.boolean().optional().default(true),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Confira os dados." }, { status: 400 });
  const v = parsed.data;
  const { error } = await supabase.rpc("viva_partner_update_page", { p_headline: v.headline, p_about: v.about, p_specialties: v.specialties.filter(Boolean), p_modes: v.modes, p_published: v.published });
  if (error) {
    console.error("VIVA partner page", error);
    const notPartner = /not_partner/.test(error.message);
    return NextResponse.json({ error: notPartner ? "Faça seu cadastro de personal primeiro." : "Não consegui salvar sua página. Tente de novo." }, { status: notPartner ? 403 : 400 });
  }
  return NextResponse.json({ ok: true });
}
