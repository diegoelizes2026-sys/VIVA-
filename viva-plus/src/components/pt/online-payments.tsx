"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, Copy, CreditCard, Landmark, QrCode, ShieldCheck, Unplug } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { brlCents, fmtDate, type PtPayment } from "@/lib/personal-panel";
import { Sheet } from "@/components/pt/pt-ui";

// Etapa 7 — pagamento real pelo Mercado Pago, direto na conta do personal. Nada aqui marca mensalidade como paga:
// quem confirma é o servidor, depois que o Mercado Pago avisa e o pagamento é conferido na API.

export type PtCharge = { id: string; payment_id?: string; method: "pix" | "card"; status: string; amount_cents: number; checkout_url?: string | null; pix_qr_code?: string | null; pix_qr_code_base64?: string | null; pix_expires_at?: string | null; approved_at?: string | null; created_at?: string };

const MP_MSG: Record<string, [string, boolean]> = {
  ok: ["Conta Mercado Pago conectada! Seus alunos já podem pagar pelo app.", true],
  cancelado: ["Você cancelou a conexão com o Mercado Pago.", false],
  "em-uso": ["Essa conta Mercado Pago já está ligada a outro personal.", false],
  negado: ["Só personal com cadastro aprovado pode receber pelo app.", false],
  indisponivel: ["O pagamento pelo app ainda está sendo ativado na VIVA+. Tente mais tarde.", false],
  erro: ["Não consegui conectar ao Mercado Pago. Tente de novo.", false],
};

type FeeInfo = { current_bps: number; next_bps: number | null; next_at: string | null };
const pct = (bps: number) => (bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%";
const dayBR = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" });

/** Texto da taxa da VIVA+: a de hoje e, se houver, a mudança programada. */
export function feeText(f: FeeInfo | null | undefined) {
  if (!f) return "Valem as tarifas do Mercado Pago.";
  const now = f.current_bps > 0 ? `A VIVA+ fica com ${pct(f.current_bps)} de cada mensalidade paga pelo app, além das tarifas do Mercado Pago.` : "Hoje a VIVA+ não cobra taxa; valem só as tarifas do Mercado Pago.";
  const next = f.next_at && f.next_bps != null && f.next_bps !== f.current_bps
    ? ` A partir de ${dayBR(f.next_at)}, a taxa da VIVA+ passa a ser ${pct(f.next_bps)} de cada mensalidade paga pelo app.` : "";
  return now + next + " Pagamentos marcados com “Recebi” não têm taxa.";
}

/** Versão curta, para a lista de vantagens. */
function feeShort(f: FeeInfo | null | undefined) {
  if (!f) return "Valem as tarifas do Mercado Pago";
  const next = f.next_at && f.next_bps != null && f.next_bps !== f.current_bps;
  if (next) return `Taxa da VIVA+: ${pct(f.current_bps)} até ${dayBR(f.next_at!)}; depois, ${pct(f.next_bps!)} por mensalidade paga pelo app (mais as tarifas do Mercado Pago)`;
  return f.current_bps > 0 ? `Taxa da VIVA+: ${pct(f.current_bps)} por mensalidade paga pelo app (mais as tarifas do Mercado Pago)` : "Sem taxa da VIVA+ (só as tarifas do Mercado Pago)";
}

/** Personal: conectar a conta Mercado Pago para receber as mensalidades pelo app. */
export function MpConnectCard() {
  const [st, setSt] = useState<{ configured: boolean; connected: boolean; status?: string; connected_at?: string; live_mode?: boolean; fee?: FeeInfo | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<[string, boolean] | null>(null);
  useEffect(() => {
    fetch("/api/personal/mp/status").then(r => (r.ok ? r.json() : null)).then(setSt).catch(() => setSt(null));
    const q = new URLSearchParams(window.location.search).get("mp");
    if (q && MP_MSG[q]) setNote(MP_MSG[q]);
  }, []);
  async function disconnect() {
    if (!confirm("Desconectar o Mercado Pago? Seus alunos deixam de pagar pelo app (o controle manual continua).")) return;
    setBusy(true);
    const r = await fetch("/api/personal/mp/disconnect", { method: "POST" });
    setBusy(false);
    if (r.ok) setSt(s => (s ? { ...s, connected: false, status: undefined } : s)); else alert("Não consegui desconectar. Tente de novo.");
  }
  if (!st || (!st.configured && !st.connected)) return note ? <p className={note[1] ? "pp-ok" : "pp-note"} role="status">{note[0]}</p> : null;
  return <section className="pp-card pp-mp">
    <div className="pp-card-head"><h2><Landmark size={18} aria-hidden /> Receber pelo app</h2>{st.connected ? <em className="pp-badge ok">conectado</em> : st.status === "expired" ? <em className="pp-badge warn">reconectar</em> : null}</div>
    {note && <p className={note[1] ? "pp-ok" : "pp-note"} role="status">{note[0]}</p>}
    {st.connected ? <>
      <p className="pp-muted">Seus alunos pagam a mensalidade por <b>Pix ou cartão</b> na área deles. O dinheiro cai direto na sua conta Mercado Pago e a mensalidade fica paga sozinha quando o pagamento é confirmado.</p>
      <p className="pp-mp-meta"><ShieldCheck size={16} aria-hidden /> Conectado desde {fmtDate(st.connected_at?.slice(0, 10) ?? null)}{st.live_mode === false ? " · modo de teste" : ""}. {feeText(st.fee)}</p>
      <button type="button" className="pp-text-danger" onClick={disconnect} disabled={busy}><Unplug size={16} aria-hidden />Desconectar</button>
    </> : <>
      <p className="pp-muted">{st.status === "expired" ? "A autorização do Mercado Pago expirou. Conecte de novo para seus alunos continuarem pagando pelo app." : "Conecte sua conta Mercado Pago e seus alunos pagam a mensalidade por Pix ou cartão no app. O dinheiro cai direto na sua conta e a baixa é automática."}</p>
      <ul className="pp-mp-list"><li>{feeShort(st.fee)}</li><li>Pagamento confirmado aparece na hora no seu Financeiro</li><li>Você continua podendo marcar pagamentos em dinheiro com “Recebi”</li></ul>
      <a className="pp-btn" href="/api/personal/mp/connect"><Landmark size={18} aria-hidden />Conectar Mercado Pago</a>
    </>}
  </section>;
}

/** Personal: quais mensalidades foram pagas pelo app (para mostrar o selo). */
export function useAppPaid(linkId: string) {
  const sb = useMemo(() => createClient(), []);
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    sb.from("viva_pt_charges").select("payment_id,method").eq("student_link_id", linkId).eq("status", "approved").limit(500)
      .then(({ data }) => setIds(new Set((data ?? []).map(c => c.payment_id as string))));
  }, [sb, linkId]);
  return ids;
}

/** Aluno: "Pagar" uma mensalidade (Pix no app ou cartão no checkout do Mercado Pago). */
export function PayButton({ payment, trainerName, onPaid }: { payment: PtPayment; trainerName: string; onPaid: (id: string) => void }) {
  const sb = useMemo(() => createClient(), []);
  const [open, setOpen] = useState(false);
  const [charge, setCharge] = useState<PtCharge | null>(null);
  const [busy, setBusy] = useState<"" | "pix" | "card">("");
  const [err, setErr] = useState(""); const [copied, setCopied] = useState(false); const [paid, setPaid] = useState(false);

  async function start(method: "pix" | "card") {
    setBusy(method); setErr("");
    const r = await fetch("/api/personal/charge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentId: payment.id, method }) });
    const d = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok || !d.charge) { setErr(d.error || "Não consegui iniciar o pagamento. Tente de novo."); return; }
    if (method === "card" && d.charge.checkout_url) { window.location.href = d.charge.checkout_url; return; }
    setCharge(d.charge);
  }
  // Enquanto o Pix está na tela, confere a cada 5 s se o Mercado Pago já confirmou.
  const check = useCallback(async () => {
    const { data } = await sb.from("viva_pt_payments").select("paid_on").eq("id", payment.id).maybeSingle();
    if (data?.paid_on) { setPaid(true); onPaid(payment.id); }
  }, [sb, payment.id, onPaid]);
  useEffect(() => {
    if (!open || !charge || paid) return;
    const t = setInterval(check, 5000); return () => clearInterval(t);
  }, [open, charge, paid, check]);

  async function copy() {
    if (!charge?.pix_qr_code) return;
    try { await navigator.clipboard.writeText(charge.pix_qr_code); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setErr("Não consegui copiar. Segure no código e copie manualmente."); }
  }
  return <>
    <button type="button" className="pp-btn sm" onClick={() => { setOpen(true); setErr(""); }}>Pagar</button>
    {open && <Sheet title={`Pagar ${brlCents(payment.amount_cents)}`} onClose={() => setOpen(false)}>
      <div className="pp-stack sm pp-pay-sheet">
        <p className="pp-muted">{payment.description || "Mensalidade"} · vence {fmtDate(payment.due_on)}. O pagamento vai direto para {trainerName.split(" ")[0]} pelo Mercado Pago.</p>
        {paid ? <div className="pp-pay-done"><BadgeCheck size={40} aria-hidden /><b>Pagamento confirmado!</b><span>{trainerName.split(" ")[0]} já foi avisado.</span><button type="button" className="pp-btn" onClick={() => setOpen(false)}>Fechar</button></div>
        : charge?.method === "pix" && charge.pix_qr_code ? <>
          {/* eslint-disable-next-line @next/next/no-img-element -- QR do Pix vem em base64 do Mercado Pago */}
          {charge.pix_qr_code_base64 && <img className="pp-pix-qr" src={`data:image/png;base64,${charge.pix_qr_code_base64}`} alt="QR Code do Pix" />}
          <label className="pp-pix-code"><span>Pix copia e cola</span><textarea readOnly value={charge.pix_qr_code} rows={3} onFocus={e => e.currentTarget.select()} /></label>
          <button type="button" className="pp-btn" onClick={copy}><Copy size={17} aria-hidden />{copied ? "Código copiado!" : "Copiar código Pix"}</button>
          <p className="pp-pay-wait" role="status"><span className="pp-spin" aria-hidden />Aguardando a confirmação do pagamento…{charge.pix_expires_at ? ` Válido até ${new Date(charge.pix_expires_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}.` : ""}</p>
          <button type="button" className="pp-link" onClick={check}>Já paguei, verificar agora</button>
        </> : <>
          <button type="button" className="pp-pay-opt" onClick={() => start("pix")} disabled={!!busy}><QrCode size={24} aria-hidden /><span><b>{busy === "pix" ? "Gerando Pix…" : "Pix"}</b><small>Aprovação na hora</small></span></button>
          <button type="button" className="pp-pay-opt" onClick={() => start("card")} disabled={!!busy}><CreditCard size={24} aria-hidden /><span><b>{busy === "card" ? "Abrindo…" : "Cartão de crédito"}</b><small>No ambiente seguro do Mercado Pago</small></span></button>
        </>}
        {err && <p className="pp-error" role="alert">{err}</p>}
        <p className="pp-pay-safe"><ShieldCheck size={15} aria-hidden />Pagamento processado pelo Mercado Pago. A VIVA+ não vê os dados do seu cartão.</p>
      </div>
    </Sheet>}
  </>;
}
