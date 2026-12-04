import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { removePartnerPhoto, storePartnerPhoto } from "@/lib/partner-photo";

export const runtime = "nodejs";

// Foto do personal: troca ou remove na hora (não precisa reenviar o cadastro nem passa por nova análise).
async function current() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("viva_partner_profiles").select("photo_url").eq("user_id", user.id).maybeSingle();
  return { supabase, user, profile: data };
}

export async function POST(request: Request) {
  const ctx = await current();
  if (!ctx) return NextResponse.json({ error: "Entre na sua conta para trocar a foto." }, { status: 401 });
  if (!ctx.profile) return NextResponse.json({ error: "Faça seu cadastro de personal primeiro." }, { status: 400 });
  const form = await request.formData().catch(() => null);
  const photo = form?.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return NextResponse.json({ error: "Escolha uma foto." }, { status: 400 });
  const stored = await storePartnerPhoto(ctx.user.id, photo);
  if ("error" in stored) return NextResponse.json({ error: stored.error }, { status: stored.status });
  const { error } = await ctx.supabase.rpc("viva_partner_set_photo", { p_photo_url: stored.url });
  if (error) { console.error("VIVA partner set photo", error); await removePartnerPhoto(ctx.user.id, stored.url); return NextResponse.json({ error: "Não consegui salvar a foto. Tente de novo." }, { status: 500 }); }
  await removePartnerPhoto(ctx.user.id, ctx.profile.photo_url);
  return NextResponse.json({ ok: true, photo_url: stored.url });
}

export async function DELETE() {
  const ctx = await current();
  if (!ctx) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  if (!ctx.profile) return NextResponse.json({ error: "Cadastro não encontrado." }, { status: 400 });
  const { error } = await ctx.supabase.rpc("viva_partner_set_photo", { p_photo_url: null });
  if (error) return NextResponse.json({ error: "Não consegui remover a foto. Tente de novo." }, { status: 500 });
  await removePartnerPhoto(ctx.user.id, ctx.profile.photo_url);
  return NextResponse.json({ ok: true, photo_url: null });
}
