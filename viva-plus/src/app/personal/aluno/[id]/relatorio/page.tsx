import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PrintNow from "@/components/pt/print-now";
import { ASSESSMENT_FIELDS, bmi, fmtDate, followTime, num, postureLabel, type PtAssessment, type PtStudent } from "@/lib/personal-panel";
import { parqAlerts, type Answers } from "@/lib/anamnese";

export const metadata = { title: "Relatório de avaliação", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Relatório individual de avaliação física (imprimir ou salvar em PDF). Só o personal dono abre: as regras do banco
// (RLS) devolvem vazio para qualquer outra pessoa, então o link não serve para quem não é o personal do aluno.
export default async function AssessmentReport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: s }, { data: list }, { data: trainer }, { data: an }, { data: photos }] = await Promise.all([
    supabase.from("viva_pt_students").select("*").eq("id", id).eq("trainer_id", user?.id ?? "").maybeSingle(),
    supabase.from("viva_pt_assessments").select("*").eq("student_link_id", id).order("assessed_on", { ascending: true }),
    supabase.from("viva_partner_profiles").select("display_name,cref").eq("user_id", user?.id ?? "").maybeSingle(),
    supabase.from("viva_partner_anamneses").select("answers,answered_at").eq("student_link_id", id).eq("status", "answered").order("answered_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("viva_pt_progress_photos").select("pose,path,taken_on").eq("student_link_id", id).order("taken_on", { ascending: true }),
  ]);
  if (!s) notFound();
  const student = s as PtStudent; const all = ((list ?? []) as PtAssessment[]).slice().sort((a, b) => a.assessed_on.localeCompare(b.assessed_on));
  const first = all[0], last = all[all.length - 1];
  const alerts = parqAlerts((an?.answers ?? null) as Answers | null);
  const pics = (photos ?? []).slice().sort((a, b) => a.taken_on.localeCompare(b.taken_on));
  const poses = ["frente", "lado", "costas"].map(p => { const l = pics.filter(x => x.pose === p); return { pose: p, a: l[0], b: l[l.length - 1] }; }).filter(x => x.a);
  const paths = poses.flatMap(p => [p.a!.path, p.b!.path]);
  const { data: signed } = paths.length ? await supabase.storage.from("viva-pt-progress").createSignedUrls(paths, 900) : { data: [] };
  const url = (p: string) => (signed ?? []).find(x => x.path === p)?.signedUrl;
  const age = student.birth_date ? Math.floor((Date.now() - new Date(student.birth_date + "T12:00:00").getTime()) / (365.25 * 86400000)) : null;

  return <div className="pp-print pp-report">
    <PrintNow />
    <header><div><span className="pp-brand">VIVA<span>+</span></span><h1>Relatório de avaliação física</h1>
      <p>Aluno(a): <b>{student.name}</b>{age != null ? ` · ${age} anos` : ""}{student.goal ? ` · Objetivo: ${student.goal}` : ""}</p>
      <p>{followTime(student)}{last ? ` · última avaliação em ${fmtDate(last.assessed_on)}` : ""}</p></div>
      <p className="who">{trainer?.display_name}{trainer?.cref ? <><br />CREF {trainer.cref}</> : null}<br />Emitido em {new Date().toLocaleDateString("pt-BR")}</p></header>

    {!last ? <p>Nenhuma avaliação registrada.</p> : <section>
      <h2>Medidas{first && first.id !== last.id ? ` (${fmtDate(first.assessed_on)} → ${fmtDate(last.assessed_on)})` : ""}</h2>
      <table><thead><tr><th>Medida</th>{first && first.id !== last.id && <th>Primeira</th>}<th>Atual</th>{first && first.id !== last.id && <th>Diferença</th>}</tr></thead>
        <tbody>{[{ label: "IMC", unit: "", a: first ? bmi(first) : null, b: bmi(last) }, ...ASSESSMENT_FIELDS.map(f => ({ label: f.label, unit: f.unit, a: first?.[f.key] != null ? Number(first[f.key]) : null, b: last[f.key] != null ? Number(last[f.key]) : null }))]
          .filter(r => r.b != null || r.a != null).map(r => <tr key={r.label}><td>{r.label}{r.unit ? ` (${r.unit})` : ""}</td>
            {first && first.id !== last.id && <td>{r.a != null ? num(r.a) : "—"}</td>}<td><b>{r.b != null ? num(r.b) : "—"}</b></td>
            {first && first.id !== last.id && <td>{r.a != null && r.b != null ? `${r.b - r.a > 0 ? "+" : ""}${num(Math.round((r.b - r.a) * 10) / 10)}` : "—"}</td>}</tr>)}</tbody></table>
    </section>}

    {last && (last.posture?.length || last.posture_notes) ? <section><h2>Avaliação postural ({fmtDate(last.assessed_on)})</h2>
      <p>{last.posture?.length ? last.posture.map(postureLabel).join(", ") : "Sem desvios marcados."}</p>{last.posture_notes && <p>{last.posture_notes}</p>}</section> : null}

    <section><h2>Saúde</h2>
      {alerts.length ? <p><b>PAR-Q com “Sim” ({an?.answered_at ? new Date(an.answered_at).toLocaleDateString("pt-BR") : ""}):</b> {alerts.map(a => a.label).join(" ")} <b>Recomendada liberação médica.</b></p>
        : an ? <p>PAR-Q sem restrições ({new Date(an.answered_at!).toLocaleDateString("pt-BR")}).</p> : <p>Anamnese pelo celular ainda não respondida.</p>}
      {student.health_notes && <p><b>Restrições anotadas:</b> {student.health_notes}</p>}
    </section>

    {poses.length > 0 && <section className="pp-report-photos"><h2>Fotos de evolução</h2>
      {poses.map(p => <div key={p.pose}><h3>{p.pose[0].toUpperCase() + p.pose.slice(1)}</h3>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <figure><img src={url(p.a!.path)} alt={`${p.pose} em ${fmtDate(p.a!.taken_on)}`} /><figcaption>{fmtDate(p.a!.taken_on)}</figcaption></figure>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.b!.path !== p.a!.path && <figure><img src={url(p.b!.path)} alt={`${p.pose} em ${fmtDate(p.b!.taken_on)}`} /><figcaption>{fmtDate(p.b!.taken_on)}</figcaption></figure>}
      </div>)}</section>}

    <footer>Relatório gerado na VIVA+ por {trainer?.display_name ?? "seu personal"}. Dados de saúde confidenciais: compartilhe só com o aluno ou com o médico dele. Este relatório não substitui avaliação médica.</footer>
  </div>;
}
