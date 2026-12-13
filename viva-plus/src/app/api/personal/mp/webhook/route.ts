import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MP_API, sellerAccount } from "@/lib/mp-connect";
export const runtime = "nodejs";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS: Record<string, string> = { approved: "approved", authorized: "pending", pending: "pending", in_process: "in_process", in_mediation: "in_process", rejected: "rejected", cancelled: "cancelled", refunded: "refunded", charged_back: "refunded" };

/**
 * Avisos do Mercado Pago sobre pagamentos das mensalidades (contas dos personais).
 * O corpo do aviso NÃO é confiável: só serve para saber qual pagamento consultar. A verdade vem da consulta
 * à API com o token do personal: o pagamento tem que ser dessa conta, ter a nossa referência e o valor certo.
 */
export async function POST(req: Request) {
  try {
    const u = new URL(req.url);
    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const type = String(body?.type || body?.topic || u.searchParams.get("type") || u.searchParams.get("topic") || "");
    const id = String((body?.data as { id?: unknown } | undefined)?.id || u.searchParams.get("data.id") || u.searchParams.get("id") || "");
    if (type !== "payment" || !/^\d{1,20}$/.test(id)) return NextResponse.json({ ignored: true });
    const t = u.searchParams.get("t") || "";
    const seller = await sellerAccount(UUID.test(t) ? { trainerId: t } : { mpUserId: String(body?.user_id || "") });
    if (!seller) return NextResponse.json({ ignored: "conta" });

    const r = await fetch(`${MP_API}/v1/payments/${id}`, { headers: { Authorization: `Bearer ${seller.token}` }, cache: "no-store" });
    if (r.status === 404) return NextResponse.json({ ignored: "pagamento" });
    const mp = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`consulta ${r.status}`);
    const ref = /^vivapt:([0-9a-f-]{36})$/i.exec(String(mp.external_reference || ""));
    if (!ref) return NextResponse.json({ ignored: "referencia" });

    const db = createAdminClient();
    const { data: c } = await db.from("viva_pt_charges").select("id,trainer_id,amount_cents,gateway_payment_id").eq("id", ref[1]).maybeSingle();
    if (!c) throw new Error("cobrança ainda não gravada; o Mercado Pago tenta de novo");
    if (c.trainer_id !== seller.trainer_id) return NextResponse.json({ ignored: "dono" });
    if (mp.collector_id != null && String(mp.collector_id) !== seller.mp_user_id) return NextResponse.json({ ignored: "recebedor" });
    if (c.gateway_payment_id && c.gateway_payment_id !== String(mp.id) && mp.status !== "approved") return NextResponse.json({ ignored: "outra tentativa" });
    const status = STATUS[String(mp.status)] ?? "pending";
    if (status === "approved" && (mp.currency_id !== "BRL" || Math.round(Number(mp.transaction_amount) * 100) < c.amount_cents)) {
      console.error("VIVA pt webhook: valor divergente", { charge: c.id, amount: mp.transaction_amount });
      return NextResponse.json({ ignored: "valor" });
    }
    const { error } = await db.rpc("viva_pt_charge_settle", { p_charge: c.id, p_status: status, p_gateway_id: String(mp.id), p_approved_at: mp.date_approved ?? null });
    if (error) throw error;
    return NextResponse.json({ received: true });
  } catch (e) { console.error("VIVA pt mp webhook", e); return NextResponse.json({ error: "falha" }, { status: 500 }); }
}
