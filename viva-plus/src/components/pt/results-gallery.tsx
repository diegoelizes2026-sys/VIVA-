"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";

export type PublicResult = { id: string; title: string; description: string | null; period: string | null; before: string; after: string };

/** Galeria "Resultados de Alunos": carrossel horizontal (arrastar no celular), indicadores e foto ampliada ao tocar. */
export default function ResultsGallery({ items }: { items: PublicResult[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState<Pos | null>(null);

  useEffect(() => {
    const el = track.current; if (!el) return;
    const onScroll = () => {
      const slides = Array.from(el.children) as HTMLElement[];
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0, dist = Infinity;
      slides.forEach((s, i) => { const d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid); if (d < dist) { dist = d; best = i; } });
      setActive(best);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const go = useCallback((i: number) => {
    const el = track.current; const s = el?.children[i] as HTMLElement | undefined; if (!el || !s) return;
    el.scrollTo({ left: s.offsetLeft - (el.clientWidth - s.offsetWidth) / 2, behavior: "smooth" });
  }, []);

  const closeZoom = useCallback(() => setZoom(null), []);
  const many = items.length > 1;
  return <div className="ms-res">
    <ul className={"ms-res-track" + (many ? "" : " one")} ref={track} aria-label="Transformações de alunos">
      {items.map((r, i) => <li key={r.id} className="ms-res-slide" aria-roledescription="slide" aria-label={`${i + 1} de ${items.length}: ${r.title}`}>
        <div className="ms-res-pics">
          {(["before", "after"] as const).map(side => <button type="button" key={side} className="ms-res-pic" onClick={() => setZoom({ i, side })} aria-label={`Ampliar foto de ${side === "before" ? "antes" : "depois"}: ${r.title}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r[side]} alt={`${side === "before" ? "Antes" : "Depois"}: ${r.title}`} loading={i < 2 ? "eager" : "lazy"} decoding="async" />
            <span className={"ms-res-tag " + side}>{side === "before" ? "Antes" : "Depois"}</span>
            {side === "after" && <span className="ms-res-zoom" aria-hidden><Maximize2 /></span>}
          </button>)}
          <span className="ms-res-mid" aria-hidden><ChevronRight /></span>
        </div>
        <div className="ms-res-info">
          <div className="ms-res-head"><b>{r.title}</b>{r.period && <em>{r.period}</em>}</div>
          {r.description && <p>{r.description}</p>}
        </div>
      </li>)}
    </ul>
    {many && <div className="ms-res-nav">
      <button type="button" className="ms-res-arrow" onClick={() => go(Math.max(0, active - 1))} disabled={active === 0} aria-label="Resultado anterior"><ChevronLeft /></button>
      <div className="ms-res-dots" role="tablist" aria-label="Escolher resultado">{items.map((r, i) => <button type="button" key={r.id} role="tab" aria-selected={i === active} aria-label={`Resultado ${i + 1}`} className={i === active ? "on" : ""} onClick={() => go(i)} />)}</div>
      <button type="button" className="ms-res-arrow" onClick={() => go(Math.min(items.length - 1, active + 1))} disabled={active === items.length - 1} aria-label="Próximo resultado"><ChevronRight /></button>
    </div>}
    {zoom && <Lightbox items={items} start={zoom} onClose={closeZoom} />}
  </div>;
}

type Pos = { i: number; side: "before" | "after" };
// Avança/volta pela sequência antes → depois → próximo antes...
function step(p: Pos, dir: 1 | -1, total: number): Pos {
  if (dir > 0) return p.side === "before" ? { ...p, side: "after" } : p.i < total - 1 ? { i: p.i + 1, side: "before" } : p;
  return p.side === "after" ? { ...p, side: "before" } : p.i > 0 ? { i: p.i - 1, side: "after" } : p;
}

function Lightbox({ items, start, onClose }: { items: PublicResult[]; start: Pos; onClose: () => void }) {
  const [pos, setPos] = useState<Pos>(start);
  const { i, side } = pos;
  const close = useRef<HTMLButtonElement>(null);
  const touch = useRef<number | null>(null);
  const r = items[i];
  const setSide = (s: Pos["side"]) => setPos(p => ({ ...p, side: s }));

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    close.current?.focus();
    document.documentElement.classList.add("ms-lock");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setPos(p => step(p, 1, items.length));
      if (e.key === "ArrowLeft") setPos(p => step(p, -1, items.length));
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.documentElement.classList.remove("ms-lock"); prevFocus?.focus(); };
  }, [items.length, onClose]);

  function swipe(dx: number) { if (Math.abs(dx) >= 40) setPos(p => step(p, dx < 0 ? 1 : -1, items.length)); }

  return createPortal(<div className="ms-lb" role="dialog" aria-modal="true" aria-label={`Foto ampliada: ${r.title}`}>
    <button type="button" className="ms-lb-backdrop" aria-label="Fechar" onClick={onClose} tabIndex={-1} />
    <div className="ms-lb-box">
      <header><div><b>{r.title}</b>{r.period && <small>{r.period}</small>}</div><button type="button" ref={close} className="ms-lb-x" onClick={onClose} aria-label="Fechar"><X /></button></header>
      <div className="ms-lb-img" onTouchStart={e => { touch.current = e.touches[0].clientX; }} onTouchEnd={e => { if (touch.current != null) swipe(e.changedTouches[0].clientX - touch.current); touch.current = null; }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={r.id + side} src={r[side]} alt={`${side === "before" ? "Antes" : "Depois"}: ${r.title}`} />
        <span className={"ms-res-tag " + side}>{side === "before" ? "Antes" : "Depois"}</span>
      </div>
      <div className="ms-lb-toggle" role="group" aria-label="Antes ou depois">
        <button type="button" className={side === "before" ? "on" : ""} aria-pressed={side === "before"} onClick={() => setSide("before")}>Antes</button>
        <button type="button" className={side === "after" ? "on" : ""} aria-pressed={side === "after"} onClick={() => setSide("after")}>Depois</button>
      </div>
      {items.length > 1 && <p className="ms-lb-count">{i + 1} de {items.length}</p>}
    </div>
  </div>, document.body);
}
