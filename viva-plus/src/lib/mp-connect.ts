// Somente servidor (rotas de API): não importar em componentes "use client".
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { PUBLIC_SITE } from "@/lib/site";

// Etapa 7 — cada personal conecta a própria conta Mercado Pago (OAuth) e recebe as mensalidades direto nela.
// Tudo aqui roda só no servidor: tokens nunca vão para o navegador.

export const MP_API = (process.env.MERCADOPAGO_API_BASE || "https://api.mercadopago.com").replace(/\/+$/, "");
export const MP_AUTH = (process.env.MERCADOPAGO_AUTH_BASE || "https://auth.mercadopago.com").replace(/\/+$/, "");
export const MP_REDIRECT = `${PUBLIC_SITE}/api/personal/mp/callback`;
export const MP_WEBHOOK = `${PUBLIC_SITE}/api/personal/mp/webhook`;

export function mpConnectConfigured() {
  return Boolean(process.env.MERCADOPAGO_CLIENT_ID && process.env.MERCADOPAGO_CLIENT_SECRET && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

// Criptografia dos tokens (AES-256-GCM). A chave vem do segredo do app no Mercado Pago, que só existe no servidor.
function key() {
  const secret = process.env.MERCADOPAGO_TOKEN_KEY || process.env.MERCADOPAGO_CLIENT_SECRET;
  if (!secret) throw new Error("Mercado Pago não configurado.");
  return createHash("sha256").update("viva-pt-mp:" + secret).digest();
}
export function seal(text: string) {
  const iv = randomBytes(12); const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map(b => b.toString("base64url")).join(".");
}
export function unseal(blob: string) {
  const [iv, tag, enc] = blob.split(".").map(x => Buffer.from(x, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

type TokenResponse = { access_token?: string; refresh_token?: string; public_key?: string; user_id?: number | string; expires_in?: number; live_mode?: boolean };

export async function mpOAuth(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(`${MP_API}/oauth/token`, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ client_id: process.env.MERCADOPAGO_CLIENT_ID, client_secret: process.env.MERCADOPAGO_CLIENT_SECRET, ...body }) });
  const data = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok || !data.access_token || !data.user_id) throw new Error(`Mercado Pago OAuth ${res.status}`);
  return data;
}

export async function saveAccount(trainerId: string, t: TokenResponse) {
  const db = createAdminClient();
  const { error } = await db.from("viva_pt_mp_accounts").upsert({
    trainer_id: trainerId, mp_user_id: String(t.user_id), token_enc: seal(t.access_token!), refresh_enc: t.refresh_token ? seal(t.refresh_token) : null,
    public_key: t.public_key ?? null, expires_at: t.expires_in ? new Date(Date.now() + t.expires_in * 1000).toISOString() : null,
    live_mode: t.live_mode !== false, status: "active", connected_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }, { onConflict: "trainer_id" });
  if (error) throw error;
}

export type SellerAccount = { trainer_id: string; mp_user_id: string; token: string };

/** Token do personal, renovado automaticamente quando falta menos de 7 dias para expirar. */
export async function sellerAccount(by: { trainerId?: string; mpUserId?: string }): Promise<SellerAccount | null> {
  const db = createAdminClient();
  let q = db.from("viva_pt_mp_accounts").select("trainer_id,mp_user_id,token_enc,refresh_enc,expires_at,status").eq("status", "active");
  if (by.trainerId) q = q.eq("trainer_id", by.trainerId); else if (by.mpUserId) q = q.eq("mp_user_id", by.mpUserId); else return null;
  const { data: a, error } = await q.maybeSingle();
  if (error) throw error;
  if (!a) return null;
  const soon = a.expires_at && Date.parse(a.expires_at) < Date.now() + 7 * 864e5;
  if (soon && a.refresh_enc) {
    try {
      const t = await mpOAuth({ grant_type: "refresh_token", refresh_token: unseal(a.refresh_enc) });
      await saveAccount(a.trainer_id, t);
      return { trainer_id: a.trainer_id, mp_user_id: String(t.user_id), token: t.access_token! };
    } catch (e) {
      console.error("VIVA pt mp refresh", e);
      if (a.expires_at && Date.parse(a.expires_at) < Date.now()) {
        await db.from("viva_pt_mp_accounts").update({ status: "expired", updated_at: new Date().toISOString() }).eq("trainer_id", a.trainer_id);
        return null;
      }
    }
  }
  return { trainer_id: a.trainer_id, mp_user_id: a.mp_user_id, token: unseal(a.token_enc) };
}
