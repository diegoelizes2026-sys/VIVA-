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
 const [{data:trainers},{data:requests},{data:partner}]=await Promise.all([supabase.rpc("viva_pt_my_trainers"),supabase.rpc("viva_pt_my_requests"),user?supabase.from("viva_partner_profiles").select("status").eq("user_id",user.id).maybeSingle():Promise.resolve({data:null})]);
 const hasTrainer=Array.isArray(trainers)&&trainers.length>0;
 // Pediu acesso e o personal ainda não autorizou (quem não tem personal não vê nada disso).
 const waiting=(Array.isArray(requests)?requests:[]) as {trainer_name:string;whatsapp:string|null}[];
 return <>
  {partner?.status==="approved"&&<div className="pp-shortcuts"><Link href="/personal" className="pp-shortcut coach"><b>Painel do Personal</b><span>Alunos, treinos, avaliações e mensalidades</span></Link></div>}
  {waiting.map(w=><div key={w.trainer_name} className="pp-embed"><p className="pp-note">⏳ Você pediu acesso a <b>{w.trainer_name}</b>. Assim que ele autorizar, o seu personal e os treinos aparecem aqui.{w.whatsapp&&<> <a href={`https://wa.me/${w.whatsapp}?text=${encodeURIComponent("Oi! Pedi acesso aos treinos na VIVA+, consegue autorizar?")}`} target="_blank" rel="noopener noreferrer">Avisar no WhatsApp</a></>}</p></div>)}
  {hasTrainer&&<section id="personal" className="pp-embed" aria-label="Seu personal"><StudentWorkouts embedded/></section>}
  <div className="pt-page"><PartnerTrainers/></div><HealthHub/>
 </>;
}
