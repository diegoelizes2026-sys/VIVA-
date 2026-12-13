"use client";
import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { CATEGORIES, EXERCISES, MUSCLES, type LibCategory, type LibExercise } from "@/lib/exercise-library";
import { Sheet } from "@/components/pt/pt-ui";
import { mediaFor } from "@/lib/exercise-media";
import { ExerciseThumb } from "@/components/pt/exercise-figures";

/** Biblioteca de exercícios: busca, grupo muscular, categoria e exercício próprio. Permite escolher vários de uma vez. */
export default function ExercisePicker({ onPick, onClose }: { onPick: (list: LibExercise[]) => void; onClose: () => void }) {
  const [q, setQ] = useState(""); const [muscle, setMuscle] = useState(""); const [cat, setCat] = useState<LibCategory | "">("");
  const [picked, setPicked] = useState<LibExercise[]>([]);
  const [custom, setCustom] = useState(false); const [c, setC] = useState({ name: "", muscle: "" });
  // Exercícios próprios do personal (Biblioteca › Criar exercício): entram no topo e podem ir para qualquer ficha.
  const [mine, setMine] = useState<LibExercise[]>([]);
  const [keep, setKeep] = useState(true);
  useEffect(() => {
    fetch("/api/partners/exercises").then(r => (r.ok ? r.json() : null)).then(d => setMine(((d?.list ?? []) as { name: string; muscle_group: string; category: LibCategory }[])
      .map(m => ({ name: m.name, muscle: m.muscle_group, category: m.category, sets: "3x12", rest: 60 } as LibExercise)))).catch(() => null);
  }, []);
  const isMine = (e: LibExercise) => mine.some(m => m.name === e.name);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    return [...mine, ...EXERCISES.filter(e => !mine.some(m => m.name.toLowerCase() === e.name.toLowerCase()))].filter(e => (!muscle || e.muscle === muscle) && (!cat || e.category === cat) && (!t || e.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(t)));
  }, [q, muscle, cat, mine]);
  const has = (e: LibExercise) => picked.some(p => p.name === e.name);
  const toggle = (e: LibExercise) => setPicked(l => (has(e) ? l.filter(p => p.name !== e.name) : [...l, e]));
  function addCustom() {
    const name = c.name.trim(); if (name.length < 2) return;
    const e: LibExercise = { name: name.slice(0, 80), muscle: c.muscle || "Corpo todo", category: "Musculação", sets: "3x12", rest: 60 };
    setPicked(l => [...l, e]); setC({ name: "", muscle: "" }); setCustom(false);
    if (keep) fetch("/api/partners/exercises", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: e.name, muscle_group: e.muscle, category: "Musculação" }) })
      .then(r => (r.ok ? setMine(l => [e, ...l]) : null)).catch(() => null);
  }

  return <Sheet title="Biblioteca de exercícios" onClose={onClose}>
    <div className="pp-picker">
      {custom ? <div className="pp-custom">
        <label>Nome do exercício<input autoFocus maxLength={80} value={c.name} onChange={e => setC({ ...c, name: e.target.value })} placeholder="Ex.: Agachamento com pausa" /></label>
        <label>Grupo muscular<select value={c.muscle} onChange={e => setC({ ...c, muscle: e.target.value })}><option value="">Escolha</option>{MUSCLES.map(m => <option key={m}>{m}</option>)}</select></label>
        <label className="pp-lib-check"><input type="checkbox" checked={keep} onChange={ev => setKeep(ev.target.checked)} /> Guardar na minha biblioteca para usar em outras fichas</label>
        <div className="pp-row-btns"><button type="button" className="pp-btn ghost sm" onClick={() => setCustom(false)}>Cancelar</button><button type="button" className="pp-btn sm" onClick={addCustom} disabled={c.name.trim().length < 2}>Incluir</button></div>
      </div> : <button type="button" className="pp-dashed" onClick={() => setCustom(true)}><Plus size={18} />Criar exercício</button>}
      <label className="pp-search"><Search size={18} aria-hidden /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar exercícios…" aria-label="Buscar exercícios" /></label>
      <div className="pp-filters">
        <select value={muscle} onChange={e => setMuscle(e.target.value)} aria-label="Grupo muscular"><option value="">Todos os grupos musculares</option>{MUSCLES.map(m => <option key={m}>{m}</option>)}</select>
        <select value={cat} onChange={e => setCat(e.target.value as LibCategory | "")} aria-label="Categoria"><option value="">Todas as categorias</option>{CATEGORIES.map(x => <option key={x}>{x}</option>)}</select>
      </div>
      <ul className="pp-lib">{list.map(e => <li key={e.name}><button type="button" className={has(e) ? "sel" : ""} onClick={() => toggle(e)} aria-pressed={has(e)}>
        {!isMine(e) && mediaFor(e.name) && <ExerciseThumb media={mediaFor(e.name)!} />}<span><b>{e.name}{isMine(e) && <em className="pp-badge ok pp-mine">Meu</em>}</b><small>{e.muscle} · {e.category} · {e.sets}</small></span><i>{has(e) ? <Check size={16} /> : <Plus size={16} />}</i></button></li>)}
        {!list.length && <li className="pp-muted">Nenhum exercício encontrado. Use “Criar exercício”.</li>}
      </ul>
      <div className="pp-picker-foot"><span>{picked.length ? `${picked.length} selecionado${picked.length > 1 ? "s" : ""}` : "Toque para selecionar"}</span>
        <button type="button" className="pp-btn" disabled={!picked.length} onClick={() => onPick(picked)}>Adicionar ao treino</button></div>
    </div>
  </Sheet>;
}
