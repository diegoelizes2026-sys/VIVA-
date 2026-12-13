import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
export const runtime = "nodejs";

/** Personal: desconecta a conta Mercado Pago (apaga os tokens). As mensalidades e o histórico continuam. */
export async function POST() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login." }, { status: 401 });
  const { error } = await createAdminClient().from("viva_pt_mp_accounts").delete().eq("trainer_id", user.id);
  if (error) { console.error("VIVA pt mp disconnect", error); return NextResponse.json({ error: "Não consegui desconectar." }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
