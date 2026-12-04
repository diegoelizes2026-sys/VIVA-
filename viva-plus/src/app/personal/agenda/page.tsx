import { TrainerAgenda } from "@/components/pt/agenda";

export const metadata = { title: "Agenda" };
export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ aluno?: string }> }) {
  const { aluno } = await searchParams;
  return <TrainerAgenda initialStudent={aluno && /^[0-9a-f-]{36}$/i.test(aluno) ? aluno : undefined} />;
}
