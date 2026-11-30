"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const ERRORS: Record<string, string> = {
  invalid_invite: "Este link não é válido. Peça um novo ao seu personal.",
  own_invite: "Este é o link de um aluno seu. Mande para ele abrir no celular dele.",
  invite_used: "Este link já foi usado por outra conta. Peça um novo ao seu personal.",
  already_linked: "Você já está com este personal. Seus treinos estão na área Saúde.",
  trainer_inactive: "O cadastro deste personal está pausado. Fale com ele para liberar seu acesso.",
};

/** Aluno logado aceita o convite e vai para os treinos. */
export default function InviteAccept({ code }: { code: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function accept() {
    setBusy(true); setErr("");
    const { error } = await createClient().rpc("viva_pt_accept_invite", { p_code: code });
    if (error) {
      const key = Object.keys(ERRORS).find(k => error.message.includes(k));
      setBusy(false);
      if (key === "already_linked") { router.replace("/saude#personal"); return; }
      setErr(key ? ERRORS[key] : "Não consegui concluir agora. Tente de novo."); return;
    }
    router.replace("/saude#personal");
  }
  return <>
    <button type="button" className="pp-btn big" onClick={accept} disabled={busy}>{busy ? "Entrando…" : "Ver meus treinos"}</button>
    {err && <p className="pp-error" role="alert">{err}</p>}
  </>;
}
