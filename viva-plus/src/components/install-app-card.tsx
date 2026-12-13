"use client";
import { useEffect, useState } from "react";
import { Check, Copy, Download, MoreHorizontal, Share, Smartphone } from "lucide-react";
import { detectPlatform, inAppBrowser, isStandalone, type Platform } from "@/lib/pwa";
import { PUBLIC_SITE } from "@/lib/site";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/**
 * Cartão "Instale o app VIVA+": no Android abre a instalação na hora; no iPhone mostra os 3 passos do Safari.
 * Dentro do Instagram/Facebook (onde não dá para instalar) ensina a abrir no navegador e copia o link.
 * Some quando a pessoa já está usando o app instalado.
 */
export default function InstallAppCard({ path = "/meu-dia", title = "Instale o app VIVA+ no seu celular" }: { path?: string; title?: string }) {
  const [state, setState] = useState<{ platform: Platform; inApp: ReturnType<typeof inAppBrowser>; standalone: boolean } | null>(null);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setState({ platform: detectPlatform(), inApp: inAppBrowser(), standalone: isStandalone() });
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPromptEvent); };
    const onInstalled = () => { setDone(true); try { localStorage.setItem("viva-install-done", "1"); } catch { /* sem storage */ } };
    window.addEventListener("beforeinstallprompt", onPrompt); window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (!state || state.standalone || state.platform === "other") return null;
  const url = PUBLIC_SITE + path;
  async function copy() { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt("Copie o link:", url); } }
  async function install() { if (!prompt) return; await prompt.prompt(); const c = await prompt.userChoice; if (c.outcome === "accepted") setDone(true); setPrompt(null); }
  const browser = state.platform === "ios" ? "Safari" : "Chrome";

  return <section className="dq-card ia-card" aria-labelledby="ia-title">
    <div className="ia-head"><span className="ia-icon" aria-hidden>V<b>+</b></span><div><h2 id="ia-title">{done ? "App instalado!" : title}</h2><p>{done ? "Abra a VIVA+ pelo ícone na tela inicial." : "Abre com um toque, em tela cheia, e recebe os avisos da VIVA como um aplicativo."}</p></div></div>
    {done ? null : state.inApp ? <>
      <p className="ia-warn"><Smartphone aria-hidden /><span>Você está no navegador do {state.inApp === "instagram" ? "Instagram" : state.inApp === "facebook" ? "Facebook" : "aplicativo"}, que não instala apps. Abra no <b>{browser}</b>:</span></p>
      <ol className="ia-steps">
        <li><em>1</em><span>Toque em <b><MoreHorizontal aria-hidden className="ia-inline" /></b> no canto {state.platform === "ios" ? "de baixo ou de cima" : "de cima"} da tela</span></li>
        <li><em>2</em><span>Escolha <b>{state.platform === "ios" ? "Abrir no navegador externo" : "Abrir no Chrome"}</b></span></li>
        <li><em>3</em><span>Entre com seu e-mail e senha e instale por lá</span></li>
      </ol>
      <button type="button" className="dq-btn ghost" onClick={copy}>{copied ? <><Check aria-hidden />Link copiado! Cole no {browser}</> : <><Copy aria-hidden />Copiar o link do app</>}</button>
    </> : state.platform === "android" && prompt ? <button type="button" className="dq-btn" onClick={install}><Download aria-hidden />Instalar o app VIVA+</button>
      : state.platform === "ios" ? <ol className="ia-steps">
        <li><em>1</em><span>Toque em <b><Share aria-hidden className="ia-inline" /> Compartilhar</b> na barra do Safari</span></li>
        <li><em>2</em><span>Toque em <b>Adicionar à Tela de Início</b></span></li>
        <li><em>3</em><span>Toque em <b>Adicionar</b>. Pronto: o ícone da VIVA+ aparece no seu celular</span></li>
      </ol> : <ol className="ia-steps">
        <li><em>1</em><span>Toque no menu <b>⋮</b> do Chrome</span></li>
        <li><em>2</em><span>Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b></span></li>
        <li><em>3</em><span>Confirme em <b>Instalar</b></span></li>
      </ol>}
  </section>;
}
