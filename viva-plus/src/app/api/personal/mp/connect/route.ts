import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MP_AUTH, MP_REDIRECT, mpConnectConfigured } from "@/lib/mp-connect";
export const runtime = "nodejs";
const back = (req: Request, r: string) => NextResponse.redirect(new URL(`/personal?aba=financeiro&mp=${r}`, req.url));

/** Personal: abre o login do Mercado Pago para autorizar o VIVA+ a criar cobranças na conta dele. */
export async function GET(req: Request) {
  if (!mpConnectConfigured()) return back(req, "indisponivel");
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login?next=/personal?aba=financeiro", req.url));
  const { data: trainer } = await db.rpc("viva_is_trainer");
  if (trainer !== true) return back(req, "negado");
  const state = randomBytes(32).toString("base64url");
  const admin = createAdminClient();
  await admin.from("viva_pt_mp_oauth_states").delete().lt("created_at", new Date(Date.now() - 3600e3).toISOString());
  const { error } = await admin.from("viva_pt_mp_oauth_states").insert({ state, trainer_id: user.id });
  if (error) { console.error("VIVA pt mp state", error); return back(req, "erro"); }
  const url = new URL(`${MP_AUTH}/authorization`);
  url.search = new URLSearchParams({ client_id: process.env.MERCADOPAGO_CLIENT_ID!, response_type: "code", platform_id: "mp", state, redirect_uri: MP_REDIRECT }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set("viva_mp_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/personal/mp", maxAge: 900 });
  return res;
}
