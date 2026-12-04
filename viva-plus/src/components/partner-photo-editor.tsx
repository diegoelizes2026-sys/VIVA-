"use client";
import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { PHOTO_READ_ERROR, shrinkSquare } from "@/lib/image-shrink";

/** Foto do personal: escolher, ver e salvar na hora (ou remover). Usada na Área do Personal e no painel. */
export default function PartnerPhotoEditor({ photoUrl, name, onChange, tone = "light" }: { photoUrl: string | null; name: string; onChange?: (url: string | null) => void; tone?: "light" | "dark" }) {
  const [url, setUrl] = useState(photoUrl);
  const [busy, setBusy] = useState<"" | "up" | "rm">("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setMsg(null); setBusy("up");
    let small: File;
    try { small = await shrinkSquare(file); } catch { setBusy(""); setMsg({ ok: false, text: PHOTO_READ_ERROR }); return; }
    const body = new FormData(); body.append("photo", small);
    const r = await fetch("/api/partners/photo", { method: "POST", body }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy("");
    if (!r?.ok) { setMsg({ ok: false, text: j.error || "Sem conexão. Confira sua internet e tente de novo." }); return; }
    setUrl(j.photo_url); onChange?.(j.photo_url); setMsg({ ok: true, text: "Foto atualizada! Já aparece na sua página." });
  }
  async function remove() {
    if (!confirm("Remover sua foto? Perfis com foto passam mais confiança.")) return;
    setMsg(null); setBusy("rm");
    const r = await fetch("/api/partners/photo", { method: "DELETE" }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy("");
    if (!r?.ok) { setMsg({ ok: false, text: j.error || "Não consegui remover. Tente de novo." }); return; }
    setUrl(null); onChange?.(null); setMsg({ ok: true, text: "Foto removida." });
  }

  return <div className={"ppe ppe-" + tone}>
    <button type="button" className="ppe-avatar" onClick={() => input.current?.click()} disabled={!!busy} aria-label={url ? "Trocar foto" : "Colocar foto"}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt={`Foto de ${name}`} /> : <span aria-hidden>{(name || "?").slice(0, 1).toUpperCase()}</span>}
      <i aria-hidden>{busy === "up" ? <Loader2 className="ppe-spin" /> : <Camera />}</i>
    </button>
    <div className="ppe-side">
      <b>Foto de perfil</b>
      <small>Rosto bem visível, de frente e com boa luz.</small>
      <div className="ppe-btns">
        <button type="button" className="ppe-btn" onClick={() => input.current?.click()} disabled={!!busy}><Camera aria-hidden />{busy === "up" ? "Enviando…" : url ? "Trocar foto" : "Colocar foto"}</button>
        {url && <button type="button" className="ppe-btn ghost" onClick={remove} disabled={!!busy}><Trash2 aria-hidden />{busy === "rm" ? "Removendo…" : "Remover"}</button>}
      </div>
      {msg && <p className={msg.ok ? "ppe-ok" : "ppe-err"} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
    </div>
    <input ref={input} type="file" accept="image/*" className="ppe-file" tabIndex={-1} aria-hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = ""; }} />
  </div>;
}
