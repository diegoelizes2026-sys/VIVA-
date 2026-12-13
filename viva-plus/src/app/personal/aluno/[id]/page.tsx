import TrainerStudent from "@/components/pt/trainer-student";

export default async function StudentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const [{ id }, { aba }] = await Promise.all([params, searchParams]);
  return <TrainerStudent id={id} initialTab={aba} />;
}
