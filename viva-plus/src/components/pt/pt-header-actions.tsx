"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, ChevronRight, LayoutGrid, LogOut, Menu, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Sheet } from "@/components/pt/pt-ui";

/** Menu do cabeçalho do Painel do Personal: as mesmas saídas de antes (voltar ao app, Mais, cadastro). */
export function PtMenu({ back }: { back: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="pp-top-icon" onClick={() => setOpen(true)} aria-label="Abrir menu"><Menu size={22} /></button>
    {open && <Sheet title="Menu" onClose={() => setOpen(false)}>
      <nav className="pp-more pp-menu" aria-label="Menu do painel">
        <Link href="/personal?aba=mais" onClick={() => setOpen(false)}><span className="pp-gi t-violet"><LayoutGrid size={22} aria-hidden /></span><span><b>Mais opções do painel</b><small>Vídeos, anamnese, biblioteca, links e plano</small></span><ChevronRight size={18} aria-hidden /></Link>
        <Link href="/parceiros" onClick={() => setOpen(false)}><span className="pp-gi t-blue"><UserRound size={22} aria-hidden /></span><span><b>Meu cadastro de personal</b><small>Foto, CREF, cidade e contatos</small></span><ChevronRight size={18} aria-hidden /></Link>
        <Link href={back} onClick={() => setOpen(false)}><span className="pp-gi t-green"><LogOut size={22} aria-hidden /></span><span><b>Voltar para a VIVA</b><small>Sair do painel e ir para o app</small></span><ChevronRight size={18} aria-hidden /></Link>
      </nav>
    </Sheet>}
  </>;
}

/** Sino: mostra um ponto quando há feedback, check-in semanal ou mensagem de aluno sem resposta e leva até os feedbacks no Início. */
export function PtBell() {
  const sb = useMemo(() => createClient(), []);
  const [count, setCount] = useState(0);
  useEffect(() => {
    Promise.all([
      sb.from("viva_pt_checkins").select("id", { count: "exact", head: true }).not("feedback_at", "is", null).is("replied_at", null),
      sb.rpc("viva_pt_unread"),
      sb.from("viva_pt_weekly_checkins").select("id", { count: "exact", head: true }).is("replied_at", null).gte("week_start", new Date(Date.now() - 28 * 864e5).toISOString().slice(0, 10)),
    ]).then(([f, u, w]) => setCount((f.count ?? 0) + (w.count ?? 0) + (Array.isArray(u.data) ? (u.data as { unread: number }[]).reduce((t, x) => t + Number(x.unread), 0) : 0)));
  }, [sb]);
  return <Link href="/personal#pp-avisos" className="pp-top-icon" aria-label={count ? `${count} ${count > 1 ? "avisos novos" : "aviso novo"}: feedbacks, check-ins e mensagens` : "Avisos"}>
    <Bell size={21} />{count > 0 && <i className="pp-dot" aria-hidden />}
  </Link>;
}
