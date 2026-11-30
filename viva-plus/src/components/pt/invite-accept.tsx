"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock3 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const ERRORS: Record<string, string> = {
  invalid_invite: "Este link não é válido. Peça um novo ao seu personal.",
  own_invite: "Este é o seu próprio link. Mande para o seu aluno abrir no celular dele.",
  invite_used: "Este link já foi usado por outra conta. Peça um novo ao seu personal.",
  already_linked: "Você já é aluno deste personal. Seus treinos estão na área Saúde.",
  trainer_inactive: "O cadastro deste personal está pausado. Fale com ele para liberar seu acesso.",
  student_limit: "A turma deste personal está cheia no momento. Fale com ele para liberar uma vaga.",
};

/** Aluno logado pede acesso ao personal. Os treinos só aparecem depois que o personal autoriza. */
export default function InviteAccept({ code, trainerName }: { code: string; trainerName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [pending, setPending] = useState(false); const [consent, setConsent] = useState(false);
  async function request() {
    if (!consent) { setErr("Marque a autorização para o seu personal acompanhar você."); return; }
    setBusy(true); setErr("");
    const { data, error } = await createClient().rpc("viva_pt_accept_invite", { p_code: code });
    setBusy(false);
    if (error) {
      const key = Object.keys(ERRORS).find(k => error.message.includes(k));
      if (key === "already_linked") { router.replace("/saude#personal"); return; }
      setErr(key ? ERRORS[key] : "Não consegui concluir agora. Tente de novo."); return;
    }
    if ((data as { status?: string })?.status === "approved") { router.replace("/saude#personal"); return; }
    setPending(true);
  }
  if (pending) return <InvitePending trainerName={trainerName} />;
  return <>
    <label className="pp-check pp-consent"><input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); setErr(""); }} /> <span>Autorizo {trainerName.split(" ")[0] || "o personal"} a ver os treinos que eu fizer, minha frequência, meus feedbacks, as avaliações físicas e a foto que ele registrar. Meu dinheiro, agenda e conversas com a VIVA continuam só meus. Posso sair quando quiser. <a href="/privacidade#personal" target="_blank" rel="noopener noreferrer">Saiba mais</a></span></label>
    <button type="button" className="pp-btn big" onClick={request} disabled={busy}>{busy ? "Enviando…" : "Pedir acesso ao meu personal"}</button>
    {err && <p className="pp-error" role="alert">{err}</p>}
  </>;
}

export function InvitePending({ trainerName }: { trainerName: string }) {
  return <div className="pp-stack sm">
    <p className="pp-note"><Clock3 size={16} aria-hidden /> Pedido enviado! Assim que <b>{trainerName.split(" ")[0]}</b> autorizar, você vê o seu personal e os treinos na área <b>Saúde</b> da VIVA.</p>
    <Link className="pp-btn" href="/saude">Ir para a VIVA</Link>
  </div>;
}
