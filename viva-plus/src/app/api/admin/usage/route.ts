import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Painel de uso (somente admin): ativos, retenção e telas/ações mais usadas.
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login." }, { status: 401 });
  const { data: isAdmin } = await supabase.rpc("viva_is_admin");
  if (!isAdmin) return NextResponse.json({ error: "Acesso restrito ao administrador VIVA+." }, { status: 403 });
  const { data, error } = await supabase.rpc("viva_admin_usage");
  if (error) {
    console.error("VIVA admin usage", error);
    const missing = error.code === "PGRST202" || error.code === "42883";
    return NextResponse.json({ error: missing ? "O painel de uso precisa da migração 0023 no banco." : "Não foi possível carregar o uso." }, { status: missing ? 503 : 500 });
  }
  const activation = await activationStats().catch(e => { console.error("VIVA admin activation", e); return null; });
  return NextResponse.json({ ...(data as object), activation });
}

// Ativação: dos cadastros dos últimos 30 dias, quantos ligaram o WhatsApp e quantos anotaram o 1º gasto (e por onde).
async function activationStats() {
  const admin = createAdminClient();
  const since = Date.now() - 30 * 86400000;
  const ids: string[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if (Date.parse(u.created_at) >= since) ids.push(u.id);
    if (data.users.length < 1000) break;
  }
  if (!ids.length) return { signups: 0, linked: 0, expense: 0, whatsappExpense: 0 };
  const linked = new Set<string>(); const expense = new Set<string>(); const viaWa = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const [{ data: links, error: le }, { data: txs, error: te }] = await Promise.all([
      admin.from("viva_whatsapp_links").select("user_id,linked_at").in("user_id", chunk).not("linked_at", "is", null),
      admin.from("viva_transactions").select("user_id,source").in("user_id", chunk).eq("kind", "expense").limit(20000),
    ]);
    if (le) throw le; if (te) throw te;
    for (const l of links ?? []) linked.add(String(l.user_id));
    for (const t of txs ?? []) { expense.add(String(t.user_id)); if (t.source === "viva") viaWa.add(String(t.user_id)); }
  }
  return { signups: ids.length, linked: linked.size, expense: expense.size, whatsappExpense: viaWa.size };
}
