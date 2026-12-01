"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, X, AlertCircle, Copy, Share2, ChevronLeft, ChevronRight, CalendarCheck } from "lucide-react";
import { WEEK_SHORT, todayISO, weekStrip, type DayState } from "@/lib/personal-panel";

/** Frequência da semana: segunda a domingo, com check (treinou), X (faltou) e ! (hoje, ainda não treinou). */
export function WeekStrip({ days }: { days: Set<string> }) {
  const strip = weekStrip(days);
  const icon = (s: DayState) => (s === "done" ? <Check size={16} strokeWidth={3} /> : s === "missed" ? <X size={15} /> : s === "today" ? <AlertCircle size={16} /> : null);
  const title = (s: DayState) => (s === "done" ? "Treinou" : s === "missed" ? "Não treinou" : s === "today" ? "Hoje: ainda não treinou" : "Ainda não chegou");
  return <ol className="pp-week" aria-label="Frequência desta semana">
    {strip.map((d, i) => <li key={d.iso} className={d.state} title={title(d.state)}><span aria-label={title(d.state)}>{icon(d.state)}</span><b>{WEEK_SHORT[i]}</b></li>)}
  </ol>;
}

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
/** Calendário do mês com os dias treinados. Com onToggle, o personal marca/desmarca presença tocando no dia. */
export function MonthCalendar({ days, onToggle }: { days: Set<string>; onToggle?: (iso: string) => void }) {
  const today = todayISO();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [y, m] = ym.split("-").map(Number);
  const first = `${ym}-01`;
  const lead = (new Date(first + "T12:00:00Z").getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`)];
  const count = cells.filter(c => c && days.has(c)).length;
  const move = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setYm(d.toISOString().slice(0, 7)); };
  return <div className="pp-cal">
    <div className="pp-cal-head"><button type="button" onClick={() => move(-1)} aria-label="Mês anterior"><ChevronLeft size={18} /></button><b>{MONTHS[m - 1]} {y}</b><button type="button" onClick={() => move(1)} disabled={ym >= today.slice(0, 7)} aria-label="Próximo mês"><ChevronRight size={18} /></button></div>
    <div className="pp-cal-grid">{["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map(d => <span key={d} className="wd">{d}</span>)}
      {cells.map((c, i) => c ? <button type="button" key={c} disabled={!onToggle || c > today} onClick={() => onToggle?.(c)} className={(days.has(c) ? "on" : "") + (c === today ? " today" : "")} aria-pressed={days.has(c)} aria-label={`Dia ${Number(c.slice(8))}${days.has(c) ? ": treinou" : ""}`}>{Number(c.slice(8))}</button> : <span key={"e" + i} />)}
    </div>
    <p className="pp-cal-foot"><CalendarCheck size={18} aria-hidden />{count ? <>Treinou <b>{count} {count === 1 ? "dia" : "dias"}</b> {ym === today.slice(0, 7) ? "este mês" : "neste mês"}</> : "Nenhum treino neste mês"}</p>
  </div>;
}

/** Botões de copiar e compartilhar um link (WhatsApp ou menu do celular). */
export function ShareLink({ url, text, whatsapp }: { url: string; text: string; whatsapp?: string | null }) {
  const [copied, setCopied] = useState(false);
  async function copy() { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* sem área de transferência */ } }
  async function share() {
    const msg = `${text}\n${url}`;
    if (whatsapp) { window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(msg)}`, "_blank", "noopener"); return; }
    if (navigator.share) { try { await navigator.share({ text: msg }); return; } catch { return; } }
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  }
  return <div className="pp-share">
    <code>{url}</code>
    <div><button type="button" className="pp-btn ghost sm" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copiado" : "Copiar"}</button>
      <button type="button" className="pp-btn sm" onClick={share}><Share2 size={16} />{whatsapp ? "Enviar no WhatsApp" : "Compartilhar"}</button></div>
  </div>;
}

/**
 * Folha (bottom sheet no celular, janela no computador). Abre por cima de tudo (fora da área que rola),
 * para o teclado do celular não esconder os botões. Com `full`, ocupa a tela inteira no celular (tela de app).
 */
export function Sheet({ title, onClose, children, full = false }: { title: string; onClose: () => void; children: React.ReactNode; full?: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.documentElement.classList.add("pp-sheet-open");
    return () => { window.removeEventListener("keydown", onKey); document.documentElement.classList.remove("pp-sheet-open"); };
  }, [onClose]);
  const layer = <div className={"pp-sheet-layer" + (full ? " full" : "")} role="dialog" aria-modal="true" aria-label={title}>
    <button type="button" className="pp-sheet-backdrop" aria-label="Fechar" onClick={onClose} />
    <section className="pp-sheet"><header><button type="button" className="pp-sheet-x" onClick={onClose} aria-label="Fechar"><X size={20} /></button><h3>{title}</h3><span className="pp-sheet-gap" /></header>{children}</section>
  </div>;
  return mounted ? createPortal(layer, document.body) : null;
}
