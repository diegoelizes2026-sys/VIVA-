import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mpConnectConfigured } from "@/lib/mp-connect";
export const runtime = "nodejs";

/** Personal: o pagamento pelo app está disponível? E a conta Mercado Pago dele está conectada? (Nunca devolve tokens.) */
export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login." }, { status: 401 });
  const { data } = await db.rpc("viva_pt_mp_my_status");
  return NextResponse.json({ configured: mpConnectConfigured(), ...(data as object ?? { connected: false }) });
}
