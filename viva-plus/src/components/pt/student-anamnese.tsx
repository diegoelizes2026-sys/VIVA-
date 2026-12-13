"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, HeartPulse, Send } from "lucide-react";
import { parqAlerts } from "@/lib/anamnese";
import { AnswersView, type AnamneseItem } from "@/components/pt/anamnese-manager";
import type { PtStudent } from "@/lib/personal-panel";

/** Ficha do aluno › Anamnese: restrições da ficha e as anamneses que o aluno respondeu pelo celular. */
export default function StudentAnamnese({ student }: { student: PtStudent }) {
  const [list, setList] = useState<AnamneseItem[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/partners/anamneses", { cache: "no-store" }).then(r => r.json())
      .then(d => { const l = ((d.list || []) as AnamneseItem[]).filter(i => i.student_link_id === student.id); setList(l); setOpen(l.find(i => i.status === "answered")?.id ?? null); })
      .catch(() => setList([]));
  }, [student.id]);
  return <div className="pp-stack">
    <section className="pp-card">
      <h2><HeartPulse size={18} aria-hidden /> Restrições e saúde (ficha)</h2>
      {student.health_notes ? <div className="pp-health"><p>{student.health_notes}</p></div> : <p className="pp-muted">Nenhuma restrição anotada na ficha.</p>}
    </section>
    <section className="pp-card">
      <div className="pp-card-head"><h2><ClipboardList size={18} aria-hidden /> Anamnese pelo celular</h2>{!student.is_demo && <Link className="pp-btn sm" href={`/personal/anamneses?aluno=${student.id}`}><Send size={16} aria-hidden />Mandar</Link>}</div>
      {!list ? <p className="pp-muted">Carregando…</p> : list.length === 0 ? <p className="pp-muted">Nenhuma anamnese enviada para {student.name.split(" ")[0]} ainda. Ela inclui PAR-Q, histórico de saúde, hábitos e rotina, e o aluno responde pelo celular.</p> :
        <ul className="pp-an-list">{list.map(i => { const alerts = parqAlerts(i.answers); return <li key={i.id}>
          <div className="pp-an-row">
            <div><b>{new Date(i.created_at).toLocaleDateString("pt-BR")}</b><small>{i.answered_at ? `Respondida em ${new Date(i.answered_at).toLocaleDateString("pt-BR")}` : "Aguardando o aluno responder"}</small></div>
            {i.status === "answered" ? <em className={"pp-badge " + (alerts.length ? "bad" : "ok")}>{alerts.length ? "PAR-Q com “Sim”" : "Respondida"}</em> : <em className="pp-badge warn">Aguardando</em>}
          </div>
          {i.status === "answered" && <button type="button" className="pp-btn ghost sm" onClick={() => setOpen(open === i.id ? null : i.id)}>{open === i.id ? "Fechar respostas" : "Ver respostas"}</button>}
          {open === i.id && i.answers && <AnswersView item={i} />}
        </li>; })}</ul>}
    </section>
  </div>;
}
