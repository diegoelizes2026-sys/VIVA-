"use client";
import { useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";

/** Campo com um link em destaque e botão COPIAR. */
export default function CopyLink({ link, label = "COPIAR" }: { link: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(link); }
    catch {
      const t = document.createElement("textarea"); t.value = link; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); } finally { t.remove(); }
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  return <div className="pl-copy">
    <Link2 aria-hidden />
    <span translate="no">{link.replace(/^https?:\/\//, "")}</span>
    <button type="button" onClick={copy} aria-label={copied ? "Link copiado" : "Copiar link"}>
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? "COPIADO" : label}
    </button>
    <span className="sr-only" role="status">{copied ? "Link copiado" : ""}</span>
  </div>;
}
