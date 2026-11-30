import { redirect } from "next/navigation";

// Os treinos do personal agora ficam dentro da área Saúde da VIVA.
export default function MyWorkoutsPage() { redirect("/saude#personal"); }
