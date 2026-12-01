"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Gift } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/** "Testar 7 dias grátis": libera o Painel do Personal na hora, uma vez por conta, sem cartão. */
export default function PersonalTrialButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function start() {
    setBusy(true); setErr("");
    const { data, error } = await createClient().rpc("viva_start_personal_trial");
    const r = data as { ok?: boolean; error?: string } | null;
    if (error || !r?.ok) { setBusy(false); setErr(r?.error === "trial_used" ? "Você já usou o teste grátis. Assine abaixo para continuar." : r?.error === "not_approved" ? "Seu cadastro de personal ainda está em análise." : "Não consegui liberar agora. Tente de novo."); return; }
    router.refresh();
  }
  return <div className="pp-trial">
    <button type="button" className="pp-btn big pp-trial-btn" onClick={start} disabled={busy}><Gift size={20} />{busy ? "Liberando…" : "Testar 7 dias grátis"}</button>
    <small>Sem cartão e sem cobrança automática. Depois dos 7 dias, você escolhe se quer assinar.</small>
    {err && <p className="pp-error" role="alert">{err}</p>}
  </div>;
}
