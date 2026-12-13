import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// Área do Personal: anamneses que o personal manda para os alunos (só o próprio personal vê).
async function auth() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function GET() {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const { data, error } = await supabase.from("viva_partner_anamneses")
    .select("id,token,student_name,student_whatsapp,extra_questions,status,answers,created_at,answered_at,student_link_id")
    .eq("partner_id", user.id).order("created_at", { ascending: false }).limit(100);
  if (error) { console.error("VIVA anamneses list", error); return NextResponse.json({ list: [], unavailable: true }); }
  return NextResponse.json({ list: data ?? [] });
}

const Create = z.object({
  student_name: z.string().trim().min(2, "Digite o nome do aluno.").max(80),
  whatsapp: z.string().trim().max(20).optional().default(""),
  extra: z.array(z.string().trim().max(200, "Cada pergunta extra pode ter até 200 letras.")).max(5, "Até 5 perguntas extras.").optional().default([]),
  student_link_id: z.string().uuid().nullable().optional().default(null),
});

export async function POST(request: Request) {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const parsed = Create.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Confira os dados." }, { status: 400 });
  const v = parsed.data;
  const wa = v.whatsapp.replace(/\D/g, "");
  if (wa && (wa.length < 10 || wa.length > 13)) return NextResponse.json({ error: "WhatsApp do aluno inválido. Use DDD + número." }, { status: 400 });
  const { data, error } = await supabase.rpc("viva_anamnese_create", { p_student_name: v.student_name, p_whatsapp: wa, p_extra: v.extra.filter(Boolean), p_student_link: v.student_link_id });
  if (error) {
    console.error("VIVA anamnese create", error);
    const msg = /not_approved/.test(error.message) ? "A anamnese fica liberada quando seu cadastro de personal for aprovado."
      : /not_your_student/.test(error.message) ? "Esse aluno não está na sua lista."
      : /daily_limit/.test(error.message) ? "Você chegou ao limite de 40 anamneses por dia. Tente amanhã." : "Não consegui criar a anamnese. Tente de novo.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  return NextResponse.json(data);
}

export async function DELETE(request: Request) {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Anamnese inválida." }, { status: 400 });
  const { error } = await supabase.rpc("viva_anamnese_delete", { p_id: id });
  if (error) { console.error("VIVA anamnese delete", error); return NextResponse.json({ error: "Não consegui apagar." }, { status: 400 }); }
  return NextResponse.json({ ok: true });
}
