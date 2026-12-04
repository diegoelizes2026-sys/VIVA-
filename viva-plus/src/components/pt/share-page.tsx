"use client";
import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

/** Compartilhar a página do personal (menu do celular ou copiar o link). */
export default function SharePage({ url, name }: { url: string; name: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const text = `Conheça ${name}, personal trainer na VIVA+:`;
    if (navigator.share) { try { await navigator.share({ title: name, text, url }); return; } catch { return; } }
    copy();
  }
  async function copy() { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* sem área de transferência */ } }
  return <div className="ms-share"><button type="button" onClick={share}><Share2 aria-hidden />Compartilhar perfil</button><button type="button" onClick={copy}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? "Link copiado" : "Copiar link"}</button></div>;
}
