import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES, MUSCLES } from "@/lib/exercise-library";

// Área do Personal: exercícios próprios do personal (somam com a biblioteca pronta do app).
async function auth() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function GET() {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const { data, error } = await supabase.from("viva_partner_exercises").select("id,name,muscle_group,category,instructions,video_url,created_at")
    .eq("partner_id", user.id).order("created_at", { ascending: false }).limit(300);
  if (error) { console.error("VIVA exercises list", error); return NextResponse.json({ list: [], unavailable: true }); }
  return NextResponse.json({ list: data ?? [] });
}

const Create = z.object({
  name: z.string().trim().min(2, "Digite o nome do exercício.").max(80),
  muscle_group: z.enum(MUSCLES, { errorMap: () => ({ message: "Escolha o músculo." }) }),
  category: z.enum(CATEGORIES as [string, ...string[]], { errorMap: () => ({ message: "Escolha a categoria." }) }),
  instructions: z.string().trim().max(800, "As instruções podem ter até 800 letras.").optional().default(""),
  video_url: z.string().trim().max(300).optional().default("").refine(v => !v || /^https:\/\/\S+$/.test(v), "O link do vídeo precisa começar com https://"),
});

export async function POST(request: Request) {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const parsed = Create.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Confira os dados." }, { status: 400 });
  const v = parsed.data;
  const { data, error } = await supabase.from("viva_partner_exercises")
    .insert({ partner_id: user.id, name: v.name, muscle_group: v.muscle_group, category: v.category, instructions: v.instructions || null, video_url: v.video_url || null })
    .select("id,name,muscle_group,category,instructions,video_url,created_at").single();
  if (error) { console.error("VIVA exercise create", error); return NextResponse.json({ error: "Não consegui salvar o exercício. Confira se você chegou ao limite de 300." }, { status: 400 }); }
  return NextResponse.json({ ok: true, exercise: data });
}

export async function DELETE(request: Request) {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Exercício inválido." }, { status: 400 });
  const { error } = await supabase.from("viva_partner_exercises").delete().eq("id", id).eq("partner_id", user.id);
  if (error) { console.error("VIVA exercise delete", error); return NextResponse.json({ error: "Não consegui apagar." }, { status: 400 }); }
  return NextResponse.json({ ok: true });
}
