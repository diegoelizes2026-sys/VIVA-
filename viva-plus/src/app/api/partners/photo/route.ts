import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { uploadPartnerPhoto } from "@/lib/partner-photo";

export const runtime = "nodejs";

// Área do Personal: troca ou remove a foto do perfil na hora, sem reenviar o cadastro.
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const form = await request.formData().catch(() => null);
  const photo = form?.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return NextResponse.json({ error: "Escolha uma foto." }, { status: 400 });
  const up = await uploadPartnerPhoto(user.id, photo);
  if ("error" in up) return NextResponse.json({ error: up.error }, { status: up.status });
  const { error } = await supabase.rpc("viva_partner_set_photo", { p_photo_url: up.url });
  if (error) { console.error("VIVA partner set photo", error); return NextResponse.json({ error: "Não consegui trocar a foto agora." }, { status: 400 }); }
  return NextResponse.json({ ok: true, photo_url: up.url });
}

export async function DELETE() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const { error } = await supabase.rpc("viva_partner_set_photo", { p_photo_url: null });
  if (error) { console.error("VIVA partner remove photo", error); return NextResponse.json({ error: "Não consegui remover a foto agora." }, { status: 400 }); }
  return NextResponse.json({ ok: true });
}
