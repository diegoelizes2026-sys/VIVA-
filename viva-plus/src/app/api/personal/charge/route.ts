import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MP_API, MP_WEBHOOK, mpConnectConfigured, sellerAccount } from "@/lib/mp-connect";
import { PUBLIC_SITE } from "@/lib/site";
export const runtime = "nodejs";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const err = (m: string, s: number) => NextResponse.json({ error: m }, { status: s });

/**
 * Aluno: gera o pagamento de uma mensalidade (Pix no app ou cartão no checkout do Mercado Pago),
 * criado com o token do personal, ou seja, o dinheiro cai direto na conta dele. A taxa da VIVA+ (se houver) é
 * descontada pelo próprio Mercado Pago (application_fee / marketplace_fee) e cai na conta da VIVA+. Nada é marcado como pago aqui:
 * a confirmação vem só do webhook, depois de consultar o pagamento no Mercado Pago.
 */
export async function POST(req: Request) {
  try {
    if (!mpConnectConfigured()) return err("Pagamento pelo app indisponível no momento.", 503);
    const db = await createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user?.email) return err("Faça login para pagar.", 401);
    const body = await req.json().catch(() => ({}));
    const paymentId = String(body.paymentId || ""), method = body.method === "card" ? "card" : body.method === "pix" ? "pix" : "";
    if (!UUID.test(paymentId) || !method) return err("Dados inválidos.", 400);

    const admin = createAdminClient();
    const { data: p } = await admin.from("viva_pt_payments").select("id,trainer_id,student_link_id,description,amount_cents,due_on,paid_on").eq("id", paymentId).maybeSingle();
    if (!p) return err("Mensalidade não encontrada.", 404);
    // Só o próprio aluno (vínculo ativo) paga a mensalidade dele: trocar o id na requisição não adianta.
    const { data: mine } = await db.rpc("viva_pt_is_my_link", { p_link: p.student_link_id });
    if (mine !== true) return err("Mensalidade não encontrada.", 404);
    if (p.paid_on) return err("Esta mensalidade já está paga.", 409);

    const { data: tries } = await admin.from("viva_pt_charges").select("id,method,status,amount_cents,fee_cents,checkout_url,pix_qr_code,pix_qr_code_base64,pix_expires_at,created_at").eq("payment_id", p.id).order("created_at", { ascending: false }).limit(20);
    if ((tries ?? []).some(c => c.status === "approved" || c.status === "in_process")) return err("Já existe um pagamento em análise para esta mensalidade.", 409);
    // Taxa da VIVA+ válida agora (em centésimos de %: 300 = 3%).
    const { data: bps, error: feeErr } = await admin.rpc("viva_pt_fee_bps_at", { p_at: new Date().toISOString() });
    if (feeErr || typeof bps !== "number") { console.error("VIVA pt fee", feeErr); return err("Não consegui iniciar o pagamento.", 500); }
    const feeCents = Math.min(p.amount_cents - 1, Math.round((p.amount_cents * bps) / 10000));
    // Reaproveita o Pix (ou link de cartão) ainda válido, do mesmo valor: quem sai para abrir o banco e volta encontra o mesmo código.
    const reuse = (tries ?? []).find(c => c.status === "pending" && c.method === method && c.amount_cents === p.amount_cents && (c.fee_cents ?? 0) === feeCents
      && (method === "pix" ? c.pix_expires_at && Date.parse(c.pix_expires_at) > Date.now() + 5 * 60e3 : Date.parse(c.created_at) > Date.now() - 48 * 3600e3));
    if (reuse) { const { fee_cents: _fee, ...pub } = reuse; void _fee; return NextResponse.json({ charge: pub, reused: true }); }
    if ((tries ?? []).filter(c => Date.parse(c.created_at) > Date.now() - 3600e3).length >= 6) return err("Muitas tentativas. Aguarde alguns minutos.", 429);

    const seller = await sellerAccount({ trainerId: p.trainer_id });
    if (!seller) return err("Seu personal ainda não ativou o pagamento pelo app.", 409);
    const { data: trainer } = await admin.from("viva_partner_profiles").select("display_name").eq("user_id", p.trainer_id).maybeSingle();
    const title = `${p.description || "Mensalidade"} · ${trainer?.display_name || "Personal"}`.slice(0, 120);
    const amount = p.amount_cents / 100;

    const { data: charge, error: insErr } = await admin.from("viva_pt_charges").insert({ payment_id: p.id, trainer_id: p.trainer_id, student_link_id: p.student_link_id, method, amount_cents: p.amount_cents, fee_cents: feeCents }).select("id").single();
    if (insErr || !charge) { console.error("VIVA pt charge insert", insErr); return err("Não consegui iniciar o pagamento.", 500); }
    const ref = `vivapt:${charge.id}`;
    const notify = `${MP_WEBHOOK}?t=${p.trainer_id}`;
    const headers = { Authorization: `Bearer ${seller.token}`, "Content-Type": "application/json", "X-Idempotency-Key": ref };

    if (method === "pix") {
      const r = await fetch(`${MP_API}/v1/payments`, { method: "POST", headers, cache: "no-store", body: JSON.stringify({
        transaction_amount: amount, description: title, payment_method_id: "pix", payer: { email: user.email }, external_reference: ref, notification_url: notify,
        ...(feeCents > 0 ? { application_fee: feeCents / 100 } : {}),
        date_of_expiration: new Date(Date.now() + 24 * 3600e3).toISOString().replace("Z", "-00:00"),
      }) });
      const mp = await r.json().catch(() => ({}));
      const tx = mp?.point_of_interaction?.transaction_data;
      if (!r.ok || !mp?.id || !tx?.qr_code) { console.error("VIVA pt pix", r.status, mp?.message); await admin.from("viva_pt_charges").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("id", charge.id); return err("Não consegui gerar o Pix agora. Tente de novo.", 502); }
      const row = { gateway_payment_id: String(mp.id), pix_qr_code: tx.qr_code, pix_qr_code_base64: tx.qr_code_base64 ?? null, pix_expires_at: mp.date_of_expiration ?? new Date(Date.now() + 24 * 3600e3).toISOString(), updated_at: new Date().toISOString() };
      await admin.from("viva_pt_charges").update(row).eq("id", charge.id);
      return NextResponse.json({ charge: { id: charge.id, method, status: "pending", amount_cents: p.amount_cents, ...row } });
    }

    const back = `${PUBLIC_SITE}/meu-personal?aba=personal&pagamento=retorno`;
    const r = await fetch(`${MP_API}/checkout/preferences`, { method: "POST", headers, cache: "no-store", body: JSON.stringify({
      items: [{ id: p.id, title, quantity: 1, currency_id: "BRL", unit_price: amount }], payer: { email: user.email }, external_reference: ref, notification_url: notify,
      back_urls: { success: back, pending: back, failure: back }, auto_return: "approved", statement_descriptor: "VIVA PERSONAL",
      ...(feeCents > 0 ? { marketplace_fee: feeCents / 100 } : {}),
      payment_methods: { excluded_payment_types: [{ id: "ticket" }, { id: "atm" }] },
      expires: true, expiration_date_to: new Date(Date.now() + 48 * 3600e3).toISOString().replace("Z", "-00:00"),
    }) });
    const pref = await r.json().catch(() => ({}));
    if (!r.ok || !pref?.init_point) { console.error("VIVA pt preference", r.status, pref?.message); await admin.from("viva_pt_charges").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("id", charge.id); return err("Não consegui abrir o pagamento com cartão agora.", 502); }
    await admin.from("viva_pt_charges").update({ checkout_url: pref.init_point, updated_at: new Date().toISOString() }).eq("id", charge.id);
    return NextResponse.json({ charge: { id: charge.id, method, status: "pending", amount_cents: p.amount_cents, checkout_url: pref.init_point } });
  } catch (e) { console.error("VIVA pt charge", e); return err("Não consegui iniciar o pagamento.", 500); }
}
