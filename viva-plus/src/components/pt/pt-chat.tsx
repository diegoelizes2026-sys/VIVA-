"use client";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { MessageCircle, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Msg = { id: string; sender: "trainer" | "student"; body: string; created_at: string; read_at: string | null };
const time = (iso: string) => {
  const d = new Date(iso), today = new Date();
  const same = d.toDateString() === today.toDateString();
  return same ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

/**
 * Conversa entre o personal e o aluno (um vínculo). O banco confere quem está escrevendo:
 * o personal só escreve nos alunos dele e o aluno só no próprio vínculo.
 */
export default function PtChat({ linkId, as, otherName }: { linkId: string; as: "trainer" | "student"; otherName: string }) {
  const sb = useMemo(() => createClient(), []);
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const load = () => sb.from("viva_pt_messages").select("id,sender,body,created_at,read_at").eq("student_link_id", linkId).order("created_at", { ascending: false }).limit(200)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) { console.error("VIVA pt chat", error); setMsgs(m => m ?? []); return; }
        const list = ((data ?? []) as Msg[]).reverse();
        setMsgs(prev => (prev && prev.length === list.length && prev.at(-1)?.id === list.at(-1)?.id ? prev : list));
        if (list.some(m => m.sender !== as && !m.read_at)) sb.rpc("viva_pt_mark_read", { p_link: linkId }).then(() => null);
      });
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 15000);
    return () => { alive = false; clearInterval(t); };
  }, [sb, linkId, as]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [msgs?.length]);

  async function send(e: FormEvent) {
    e.preventDefault(); const body = text.trim(); if (!body || busy) return;
    setBusy(true); setErr("");
    const { data, error } = await sb.from("viva_pt_messages").insert({ student_link_id: linkId, sender: as, body: body.slice(0, 1000) }).select("id,sender,body,created_at,read_at").single();
    setBusy(false);
    if (error || !data) { console.error("VIVA pt chat send", error); setErr("Não consegui enviar. Confira a internet e tente de novo."); return; }
    setMsgs(l => [...(l ?? []), data as Msg]); setText("");
  }

  return <section className="pp-card pp-chat">
    <h2><MessageCircle size={18} aria-hidden /> Mensagens</h2>
    <div className="pp-chat-list" aria-live="polite">
      {!msgs ? <p className="pp-muted">Carregando…</p> : msgs.length === 0 ? <p className="pp-muted pp-chat-empty">Nenhuma mensagem ainda. {as === "student" ? `Tire dúvidas sobre o treino com ${otherName.split(" ")[0]} por aqui.` : `Mande um recado para ${otherName.split(" ")[0]}: ele recebe um aviso no celular.`}</p>
        : msgs.map(m => <div key={m.id} className={"pp-bubble " + (m.sender === as ? "me" : "them")}>
          <p>{m.body}</p><small>{time(m.created_at)}{m.sender === as && m.read_at ? " · lida" : ""}</small>
        </div>)}
      <div ref={end} />
    </div>
    <form className="pp-chat-form" onSubmit={send}>
      <textarea rows={1} maxLength={1000} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) { e.preventDefault(); send(e); } }} placeholder={`Mensagem para ${otherName.split(" ")[0]}`} aria-label="Escreva sua mensagem" />
      <button type="submit" className="pp-btn" disabled={busy || !text.trim()} aria-label="Enviar"><Send size={18} /></button>
    </form>
    {err && <p className="pp-error" role="alert">{err}</p>}
  </section>;
}
