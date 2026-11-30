import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PrintNow from "@/components/pt/print-now";

export const metadata = { title: "Treino para imprimir" };
const rest = (s: number | null) => (!s ? "" : s >= 60 && s % 60 === 0 ? `${s / 60} min` : `${s}s`);
const br = (iso: string | null) => (iso ? new Date(iso + "T12:00:00Z").toLocaleDateString("pt-BR", { timeZone: "UTC" }) : "");

// "Baixar treino": versão para imprimir ou salvar em PDF (o navegador abre a janela de impressão sozinho).
export default async function PrintRoutine({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ rotina?: string }> }) {
  const [{ id }, { rotina }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const [{ data: student }, { data: routine }, { data: trainer }] = await Promise.all([
    supabase.from("viva_pt_students").select("name").eq("id", id).maybeSingle(),
    supabase.from("viva_pt_routines").select("*").eq("id", rotina ?? "").eq("student_link_id", id).maybeSingle(),
    supabase.auth.getUser().then(async ({ data: { user } }) => supabase.from("viva_partner_profiles").select("display_name,cref,whatsapp").eq("user_id", user?.id ?? "").maybeSingle()),
  ]);
  if (!student || !routine) notFound();
  const { data: workouts } = await supabase.from("viva_pt_workouts").select("id,name").eq("routine_id", routine.id).order("position");
  const ids = (workouts ?? []).map(w => w.id);
  const { data: exercises } = ids.length ? await supabase.from("viva_pt_exercises").select("*").in("workout_id", ids).order("position") : { data: [] };
  return <div className="pp-print">
    <PrintNow />
    <header><div><span className="pp-brand">VIVA<span>+</span></span><h1>{routine.name}</h1><p>Aluno(a): <b>{student.name}</b>{routine.starts_on ? ` · ${br(routine.starts_on)}${routine.ends_on ? " a " + br(routine.ends_on) : ""}` : ""}</p></div>
      <p className="who">{trainer?.display_name}{trainer?.cref ? <><br />CREF {trainer.cref}</> : null}</p></header>
    {(workouts ?? []).map(w => <section key={w.id}>
      <h2>{w.name}</h2>
      <table><thead><tr><th>#</th><th>Exercício</th><th>Séries</th><th>Carga</th><th>Descanso</th><th>Feito</th></tr></thead>
        <tbody>{(exercises ?? []).filter(e => e.workout_id === w.id).map((e, i) => <tr key={e.id}><td>{i + 1}</td><td><b>{e.name}</b>{e.notes ? <small>{e.notes}</small> : null}</td><td>{e.sets_reps}</td><td>{e.load}</td><td>{rest(e.rest_seconds)}</td><td className="box" /></tr>)}</tbody></table>
    </section>)}
    <footer>Treino montado por {trainer?.display_name ?? "seu personal"} na VIVA+. No app você vê os vídeos, marca os exercícios e anota a carga: vivamaiss.app.br</footer>
  </div>;
}
