"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, ChevronDown, ChevronUp, Copy, MessageCircle, Plus, Search, Trash2, Video } from "lucide-react";
import { EQUIPMENT, GROUPS, LIBRARY, exerciseText, type Equipment, type Group } from "@/lib/exercise-library";

type Mine = { id: string; name: string; muscle_group: Group; equipment: Equipment; instructions: string | null; video_url: string | null };
type Row = { key: string; name: string; group: Group; equipment: Equipment; level?: string; muscles?: string; steps?: string[]; mistakes?: string[]; instructions?: string | null; video_url?: string | null; mineId?: string };
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Área do Personal › Exercícios: biblioteca pronta + exercícios do personal, para consultar e mandar ao aluno. */
export default function PartnerExercises() {
  const [mine, setMine] = useState<Mine[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [q, setQ] = useState(""); const [group, setGroup] = useState<Group | "">(""); const [equip, setEquip] = useState<Equipment | "">("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = () => fetch("/api/partners/exercises", { cache: "no-store" }).then(r => r.json()).then(d => { setMine(d.list || []); setUnavailable(Boolean(d.unavailable)); }).catch(() => null);
  useEffect(() => { load(); }, []);

  const rows: Row[] = useMemo(() => [
    ...mine.map(m => ({ key: `m-${m.id}`, name: m.name, group: m.muscle_group, equipment: m.equipment, instructions: m.instructions, video_url: m.video_url, mineId: m.id })),
    ...LIBRARY.map(x => ({ key: x.id, name: x.name, group: x.group, equipment: x.equipment, level: x.level, muscles: x.muscles, steps: x.steps, mistakes: x.mistakes })),
  ], [mine]);
  const shown = rows.filter(r => (!onlyMine || r.mineId) && (!group || r.group === group) && (!equip || r.equipment === equip) && (!q || norm(`${r.name} ${r.muscles ?? ""}`).includes(norm(q))));

  async function remove(id: string) {
    if (!confirm("Apagar este exercício?")) return;
    const r = await fetch(`/api/partners/exercises?id=${id}`, { method: "DELETE" }); if (r.ok) load();
  }

  return <div className="pa-stack">
    <section className="pa-panel">
      <div className="pa-panel-head"><h2>Biblioteca de exercícios</h2><span className="pa-muted">{LIBRARY.length} prontos · {mine.length} seus</span></div>
      <p className="pa-muted">Consulte a execução e os erros comuns e mande para o aluno pelo WhatsApp com um toque.</p>
      <label className="pa-search"><Search size={18} aria-hidden /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar exercício ou músculo" aria-label="Buscar exercício" /></label>
      <div className="pa-filter wrap" role="group" aria-label="Grupo muscular">
        <button type="button" className={!group ? "on" : ""} onClick={() => setGroup("")}>Todos</button>
        {GROUPS.map(g => <button type="button" key={g} className={group === g ? "on" : ""} onClick={() => setGroup(group === g ? "" : g)}>{g}</button>)}
      </div>
      <div className="pa-row2">
        <label className="pa-select">Equipamento<select value={equip} onChange={e => setEquip(e.target.value as Equipment | "")}><option value="">Todos</option>{EQUIPMENT.map(x => <option key={x}>{x}</option>)}</select></label>
        <label className="pa-check sm"><input type="checkbox" checked={onlyMine} onChange={e => setOnlyMine(e.target.checked)} /> Só os meus</label>
        {!unavailable && <button type="button" className="pa-mini" onClick={() => setAdding(!adding)}><Plus size={14} aria-hidden /> {adding ? "Fechar" : "Criar exercício"}</button>}
      </div>
      {adding && <NewExercise onSaved={() => { setAdding(false); load(); }} />}
    </section>

    {shown.length === 0 ? <p className="pa-muted">Nenhum exercício com esses filtros.</p> : <ul className="pa-exlist">{shown.map(r => {
      const isOpen = open === r.key;
      return <li key={r.key} className={`pa-ex${isOpen ? " open" : ""}`}>
        <button type="button" className="pa-ex-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.key)}>
          <span className="pa-ex-name"><b>{r.name}</b><small>{r.group} · {r.equipment}{r.level ? ` · ${r.level}` : ""}</small></span>
          {r.mineId && <span className="pa-tag">Meu</span>}
          {isOpen ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
        </button>
        {isOpen && <div className="pa-ex-body">
          {r.muscles && <p className="pa-ex-muscles"><b>Músculos:</b> {r.muscles}</p>}
          {r.steps && <><h3>Como fazer</h3><ol>{r.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></>}
          {r.instructions && <p className="pa-ex-instr">{r.instructions}</p>}
          {r.mistakes && <><h3>Erros comuns</h3><ul>{r.mistakes.map((s, i) => <li key={i}>{s}</li>)}</ul></>}
          {r.video_url && <a className="pa-ex-video" href={r.video_url} target="_blank" rel="noopener noreferrer"><Video size={15} aria-hidden /> Ver vídeo</a>}
          <div className="pa-abtns">
            <a className="pa-mini wa" href={`https://wa.me/?text=${encodeURIComponent(exerciseText(r))}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} aria-hidden /> Mandar no WhatsApp</a>
            <CopyText text={exerciseText(r)} />
            {r.mineId && <button type="button" className="pa-mini ghost" onClick={() => remove(r.mineId!)}><Trash2 size={14} aria-hidden /> Apagar</button>}
          </div>
        </div>}
      </li>;
    })}</ul>}
  </div>;
}

function CopyText({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" className="pa-mini ghost2" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 2000); } catch { /* sem permissão */ } }}>{ok ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {ok ? "Copiado" : "Copiar texto"}</button>;
}

function NewExercise({ onSaved }: { onSaved: () => void }) {
  const [f, setF] = useState({ name: "", muscle_group: "Pernas" as Group, equipment: "Peso do corpo" as Equipment, instructions: "", video_url: "" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const r = await fetch("/api/partners/exercises", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(j.error || "Não consegui salvar."); return; }
    onSaved();
  }
  return <form className="pa-form pa-newex" onSubmit={save}>
    <label>Nome do exercício<input required maxLength={80} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Ex.: Agachamento sumô com pausa" /></label>
    <div className="pa-row">
      <label>Grupo muscular<select value={f.muscle_group} onChange={e => setF({ ...f, muscle_group: e.target.value as Group })}>{GROUPS.map(g => <option key={g}>{g}</option>)}</select></label>
      <label>Equipamento<select value={f.equipment} onChange={e => setF({ ...f, equipment: e.target.value as Equipment })}>{EQUIPMENT.map(x => <option key={x}>{x}</option>)}</select></label>
    </div>
    <label>Como fazer<textarea rows={4} maxLength={800} value={f.instructions} onChange={e => setF({ ...f, instructions: e.target.value })} placeholder="Posição inicial, execução e cuidados." /></label>
    <label>Link de vídeo (opcional)<input inputMode="url" maxLength={300} value={f.video_url} onChange={e => setF({ ...f, video_url: e.target.value })} placeholder="https://youtube.com/…" /></label>
    {err && <p className="pa-error" role="alert">{err}</p>}
    <button className="pa-btn" disabled={busy}>{busy ? "Salvando…" : "Salvar exercício"}</button>
  </form>;
}
