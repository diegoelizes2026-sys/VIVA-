"use client";
import { useEffect } from "react";
import { isStandalone } from "@/lib/pwa";

/** No app instalado, a página de vendas não aparece: quem abre pelo ícone vai para a entrada do app. */
export default function StandaloneRedirect({ to = "/login?next=/meu-dia" }: { to?: string }) {
  useEffect(() => { try { if (isStandalone()) window.location.replace(to); } catch { /* navegador antigo */ } }, [to]);
  return null;
}
