import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MP_REDIRECT, mpConnectConfigured, mpOAuth, saveAccount } from "@/lib/mp-connect";
export const runtime = "nodejs";
const back = (req: Request, r: string) => { const res = NextResponse.redirect(new URL(`/personal?aba=financeiro&mp=${r}`, req.url)); res.cookies.delete({ name: "viva_mp_state", path: "/api/personal/mp" }); return res; };

/** Retorno do login no Mercado Pago: confere o estado (mesmo personal, mesmo navegador, até 15 min) e guarda os tokens criptografados. */
export async function GET(req: Request) {
  if (!mpConnectConfigured()) return back(req, "indisponivel");
  const q = new URL(req.url).searchParams;
  const code = q.get("code") || "", state = q.get("state") || "";
  if (!code || !state) return back(req, q.get("error") ? "cancelado" : "erro");
  const cookieState = (await cookies()).get("viva_mp_state")?.value;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || !cookieState || cookieState !== state) return back(req, "erro");
  const admin = createAdminClient();
  const { data: row } = await admin.from("viva_pt_mp_oauth_states").delete().eq("state", state).select("trainer_id,created_at").maybeSingle();
  if (!row || row.trainer_id !== user.id || Date.parse(row.created_at) < Date.now() - 15 * 60e3) return back(req, "erro");
  try {
    const t = await mpOAuth({ grant_type: "authorization_code", code, redirect_uri: MP_REDIRECT });
    // Uma conta Mercado Pago só pode estar ligada a um personal.
    const { data: other } = await admin.from("viva_pt_mp_accounts").select("trainer_id").eq("mp_user_id", String(t.user_id)).neq("trainer_id", user.id).maybeSingle();
    if (other) return back(req, "em-uso");
    await saveAccount(user.id, t);
  } catch (e) { console.error("VIVA pt mp callback", e); return back(req, "erro"); }
  return back(req, "ok");
}
