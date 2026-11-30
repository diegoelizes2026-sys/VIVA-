"use client";
import { useEffect } from "react";
import { Printer } from "lucide-react";

/** Abre a janela de imprimir/salvar em PDF ao carregar, com botão para abrir de novo. */
export default function PrintNow() {
  useEffect(() => { const t = setTimeout(() => window.print(), 600); return () => clearTimeout(t); }, []);
  return <button type="button" className="pp-btn pp-print-btn" onClick={() => window.print()}><Printer size={18} />Imprimir ou salvar em PDF</button>;
}
