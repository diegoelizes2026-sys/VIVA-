"use client";
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, CircleCheck, CircleAlert, UserRound, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { brlCents, fmtDate, followTime, levelLabel, todayISO, type Level, type PtPayment } from "@/lib/personal-panel";
import { PayButton } from "@/components/pt/online-payments";

type Profile = { name: string; goal: string | null; level: Level | null; weekly_days: number | null; birth_date: string | null; height_cm: number | null; start_on: string | null; created_at: string; linked_at: string | null; experimental_until: string | null; monthly_fee_cents: number | null; due_day: number | null };

/** Aluno › Meu perfil: os dados do acompanhamento (sem as anotações particulares do personal). */
export function StudentProfileCard({ linkId }: { linkId: string }) {
  const sb = useMemo(() => createClient(), []);
  const [p, setP] = useState<Profile | null | undefined>(undefined);
  useEffect(() => { sb.rpc("viva_pt_my_profile", { p_link: linkId }).then(({ data }) => setP((data as Profile | null) ?? null)); }, [sb, linkId]);
  if (!p) return null;
  const age = p.birth_date ? Math.floor((Date.now() - new Date(p.birth_date + "T12:00:00").getTime()) / (365.25 * 86400000)) : null;
  const items: [string, string][] = [
    ["Objetivo", p.goal || "—"], ["Nível", p.level ? levelLabel(p.level) : "—"],
    ["Treinos por semana", p.weekly_days ? `${p.weekly_days}x` : "—"], ["Idade", age != null ? `${age} anos` : "—"],
    ["Altura", p.height_cm ? `${(p.height_cm / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} m` : "—"],
    ["Início", p.start_on ? fmtDate(p.start_on) : fmtDate(p.created_at.slice(0, 10))],
  ];
  const exp = p.experimental_until && p.experimental_until >= todayISO();
  return <section className="pp-card">
    <h2><UserRound size={18} aria-hidden /> Meu perfil</h2>
    <p className="pp-muted">{followTime({ start_on: p.start_on, created_at: p.created_at })}{exp ? ` · período experimental até ${fmtDate(p.experimental_until)}` : ""}</p>
    <dl className="pp-profile-grid">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {p.monthly_fee_cents ? <p className="pp-muted">Plano: <b>{brlCents(p.monthly_fee_cents)}/mês</b>{p.due_day ? `, vence todo dia ${p.due_day}` : ""}.</p> : null}
  </section>;
}

/** Aluno › Pagamentos: mensalidades em aberto, vencidas e pagas (só leitura; quem registra é o personal). */
export function StudentPayments({ linkId, trainerName, whatsapp }: { linkId: string; trainerName: string; whatsapp: string | null }) {
  const sb = useMemo(() => createClient(), []);
  const [list, setList] = useState<PtPayment[] | null>(null);
  const [online, setOnline] = useState(false);
  const [back, setBack] = useState(false);
  useEffect(() => {
    sb.from("viva_pt_payments").select("*").eq("student_link_id", linkId).order("due_on", { ascending: false }).limit(36)
      .then(({ data, error }) => { if (error) console.error("VIVA pt my payments", error); setList((data ?? []) as PtPayment[]); });
    // Etapa 7: o personal conectou o Mercado Pago? Então o aluno paga pelo app.
    sb.rpc("viva_pt_accepts_online", { p_link: linkId }).then(({ data }) => setOnline(data === true));
    setBack(new URLSearchParams(window.location.search).get("pagamento") === "retorno");
  }, [sb, linkId]);
  const markPaid = (id: string) => setList(l => (l ?? []).map(x => (x.id === id ? { ...x, paid_on: todayISO() } : x)));
  if (!list || list.length === 0) return null;
  const today = todayISO();
  const late = list.filter(p => !p.paid_on && p.due_on < today);
  const open = list.filter(p => !p.paid_on && p.due_on >= today).sort((a, b) => a.due_on.localeCompare(b.due_on));
  const paid = list.filter(p => p.paid_on).slice(0, 6);
  const first = trainerName.split(" ")[0];
  return <section className="pp-card">
    <h2><Wallet size={18} aria-hidden /> Pagamentos</h2>
    {back && <p className="pp-note" role="status">Recebemos seu retorno do Mercado Pago. Assim que o pagamento for confirmado, a mensalidade aparece como paga aqui (cartão costuma levar só alguns segundos).</p>}
    {late.length > 0 && <div className="pp-pay-alert" role="note"><CircleAlert size={18} aria-hidden /><span><b>{late.length === 1 ? "1 mensalidade vencida" : `${late.length} mensalidades vencidas`}</b> · {brlCents(late.reduce((t, p) => t + p.amount_cents, 0))}</span></div>}
    {open[0] && <div className="pp-pay-next"><CalendarClock size={20} aria-hidden /><span><small>Próximo vencimento</small><b>{brlCents(open[0].amount_cents)} em {fmtDate(open[0].due_on)}</b></span></div>}
    <ul className="pp-pay-list">
      {[...late, ...open, ...paid].map(p => <li key={p.id} className={p.paid_on ? "paid" : p.due_on < today ? "late" : ""}>
        <span><b>{p.description || "Mensalidade"}</b><small>{p.paid_on ? `Pago em ${fmtDate(p.paid_on)}` : `Vence em ${fmtDate(p.due_on)}`}</small></span>
        <span className="pp-pay-val">{brlCents(p.amount_cents)}{p.paid_on ? <CircleCheck size={16} aria-label="pago" /> : online ? <PayButton payment={p} trainerName={trainerName} onPaid={markPaid} /> : null}</span>
      </li>)}
    </ul>
    {online && (late.length > 0 || open.length > 0) && <p className="pp-muted">Toque em <b>Pagar</b> para pagar por Pix ou cartão. O valor vai direto para {first} e a mensalidade fica paga sozinha quando o Mercado Pago confirmar.</p>}
    <p className="pp-muted">Para pagar ou tirar dúvidas, fale com {first}{whatsapp ? <> pelo <a className="pp-link" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Oi, ${first}! Sobre a minha mensalidade:`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></> : " pelas mensagens"}. O pagamento aparece aqui quando {first} confirmar.</p>
  </section>;
}
