import Link from "next/link";
import HealthHub from "@/components/health-hub";
import PartnerTrainers from "@/components/partner-trainers";
import { createClient } from "@/lib/supabase/server";
export const metadata = { title: "Saúde e Bem-Estar" };
export default async function Page(){
 // Quem tem personal na VIVA+ vê o atalho para os treinos dele; o personal aprovado vê o atalho do painel.
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 const [{data:trainers},{data:partner}]=await Promise.all([supabase.rpc("viva_pt_my_trainers"),user?supabase.from("viva_partner_profiles").select("status").eq("user_id",user.id).maybeSingle():Promise.resolve({data:null})]);
 const hasTrainer=Array.isArray(trainers)&&trainers.length>0;
 return <>
  {(hasTrainer||partner?.status==="approved")&&<div className="pp-shortcuts">
   {hasTrainer&&<Link href="/meus-treinos" className="pp-shortcut"><b>Treinos do meu personal</b><span>Treino do dia, frequência e descanso</span></Link>}
   {partner?.status==="approved"&&<Link href="/personal" className="pp-shortcut coach"><b>Painel do Personal</b><span>Alunos, treinos, frequência e mensalidades</span></Link>}
  </div>}
  <div className="pt-page"><PartnerTrainers/></div><HealthHub/>
 </>;
}
