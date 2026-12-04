"use client";
import { useState } from "react";
import { BookOpen, ChevronUp } from "lucide-react";
import { GUIDES } from "@/lib/exercise-guide";
import { mediaFor } from "@/lib/exercise-media";
import { ExerciseFigures } from "@/components/pt/exercise-figures";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const GUIDE_BY_NAME = new Map(Object.entries(GUIDES).map(([k, v]) => [norm(k), v]));

/** Aluno: "Como fazer" do exercício (ilustração + passo a passo + erros comuns), quando a biblioteca tem. */
export function ExerciseHowTo({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const media = mediaFor(name);
  const guide = GUIDE_BY_NAME.get(norm(name));
  if (!media && !guide) return null;
  return <>
    <button type="button" className="pp-btn ghost sm" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? <ChevronUp size={16} aria-hidden /> : <BookOpen size={16} aria-hidden />}{open ? "Fechar" : "Como fazer"}
    </button>
    {open && <div className="pp-howto">
      {media && <ExerciseFigures media={media} name={name} />}
      {guide && <>
        <h4>Como fazer</h4><ol>{guide.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        <h4>Evite</h4><ul>{guide.mistakes.map((s, i) => <li key={i}>{s}</li>)}</ul>
      </>}
    </div>}
  </>;
}
