import Link from "next/link";
import HealthHub from "@/components/health-hub";
import PartnerTrainers from "@/components/partner-trainers";
import StudentWorkouts from "@/components/pt/student-workouts";
import { createClient } from "@/lib/supabase/server";
export const metadata = { title: "Saúde e Bem-Estar" };
export default async function Page(){
 // Aluno de um personal da VIVA: o personal (foto, nome) e os treinos dele aparecem aqui, junto com tudo da Saúde.
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 const [{data:trainers},{data:partner}]=await Promise.all([supabase.rpc("viva_pt_my_trainers"),user?supabase.from("viva_partner_profiles").select("status").eq("user_id",user.id).maybeSingle():Promise.resolve({data:null})]);
 const hasTrainer=Array.isArray(trainers)&&trainers.length>0;
 return <>
  {partner?.status==="approved"&&<div className="pp-shortcuts"><Link href="/personal" className="pp-shortcut coach"><b>Painel do Personal</b><span>Alunos, treinos, avaliações e mensalidades</span></Link></div>}
  {hasTrainer&&<section id="personal" className="pp-embed" aria-label="Seu personal"><StudentWorkouts embedded/></section>}
  <div className="pt-page"><PartnerTrainers/></div><HealthHub/>
 </>;
}
