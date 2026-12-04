import Link from "next/link";
import HealthHub from "@/components/health-hub";
import PartnerTrainers from "@/components/partner-trainers";
import ProNudge from "@/components/pt/pro-nudge";
import { createClient } from "@/lib/supabase/server";
import { CalendarCheck, ChevronRight, Dumbbell, LineChart, MessageSquareText } from "lucide-react";
export const metadata = { title: "Saúde e Bem-Estar" };
export default async function Page(){
 // Aluno de um personal da VIVA: o personal (foto, nome) e os treinos dele aparecem aqui, junto com tudo da Saúde.
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 const [{data:trainers},{data:requests},{data:partner}]=await Promise.all([supabase.rpc("viva_pt_my_trainers"),supabase.rpc("viva_pt_my_requests"),user?supabase.from("viva_partner_profiles").select("status").eq("user_id",user.id).maybeSingle():Promise.resolve({data:null})]);
 const hasTrainer=Array.isArray(trainers)&&trainers.length>0;
 // Aluno de personal sem plano pago (nem teste do Pro): mostra o convite discreto para o Pro.
 const [{data:paid},{data:pro}]=hasTrainer&&user?await Promise.all([
  supabase.from("viva_subscriptions").select("id").eq("user_id",user.id).in("status",["active","trialing"]).neq("plan_id","free").gt("current_period_end",new Date().toISOString()).limit(1).maybeSingle(),
  supabase.from("viva_plans").select("monthly_price_brl,monthly_credits").eq("id","pro").maybeSingle()
 ]):[{data:{id:"skip"}},{data:null}];
 // Pediu acesso e o personal ainda não autorizou (quem não tem personal não vê nada disso).
 const waiting=(Array.isArray(requests)?requests:[]) as {trainer_name:string;whatsapp:string|null}[];
 return <>
  {partner?.status==="approved"&&<div className="pp-shortcuts"><Link href="/personal" className="pp-shortcut coach"><b>Painel do Personal</b><span>Alunos, treinos, avaliações e mensalidades</span></Link></div>}
  {waiting.map(w=><div key={w.trainer_name} className="pp-embed"><p className="pp-note">⏳ Você pediu acesso a <b>{w.trainer_name}</b>. Assim que ele autorizar, o seu personal e os treinos aparecem aqui.{w.whatsapp&&<> <a href={`https://wa.me/${w.whatsapp}?text=${encodeURIComponent("Oi! Pedi acesso aos treinos na VIVA+, consegue autorizar?")}`} target="_blank" rel="noopener noreferrer">Avisar no WhatsApp</a></>}</p></div>)}
  {!hasTrainer&&waiting.length===0&&<section id="personal" className="pp-embed" aria-label="Meu Personal"><Link href="/meu-personal" className="mp-card mp-empty"><span className="mp-head"><span className="pp-gi t-violet"><Dumbbell size={24} aria-hidden/></span><span><small>MEU PERSONAL</small><b>Treine com seu personal pelo app</b><em>Treinos, frequência e feedbacks. Conecte com o código do seu personal.</em></span><ChevronRight size={20} aria-hidden/></span></Link></section>}
  {hasTrainer&&<section id="personal" className="pp-embed" aria-label="Meu Personal"><MyTrainerCard trainer={(trainers as {trainer_name:string;photo_url:string|null}[])[0]} count={(trainers as unknown[]).length}/>{!paid&&<ProNudge price={Number(pro?.monthly_price_brl??24.9)} credits={Number(pro?.monthly_credits??150)}/>}</section>}
  <div className="pt-page"><PartnerTrainers/></div><HealthHub/>
 </>;
}

/** Atalho do aluno para a área "Meu Personal" (treinos, frequência, evolução e feedbacks do personal físico). */
function MyTrainerCard({trainer,count}:{trainer:{trainer_name:string;photo_url:string|null};count:number}){
 const items=[["treino","Treino de hoje",Dumbbell,"t-orange"],["frequencia","Frequência",CalendarCheck,"t-green"],["avaliacoes","Evolução",LineChart,"t-blue"],["feedbacks","Feedbacks",MessageSquareText,"t-pink"]] as const;
 return <div className="mp-card">
  <Link href="/meu-personal" className="mp-head">
   {trainer.photo_url?<img src={trainer.photo_url} alt=""/>:<span className="pp-avatar lg" aria-hidden>{trainer.trainer_name.slice(0,1)}</span>}
   <span><small>MEU PERSONAL{count>1?` · ${count} personais`:""}</small><b>{trainer.trainer_name}</b></span>
   <ChevronRight size={20} aria-hidden/>
  </Link>
  <nav className="mp-icons" aria-label="Meu Personal">{items.map(([id,label,Icon,tone])=><Link key={id} href={id==="treino"?"/meu-personal":`/meu-personal?aba=${id}`}><span className={"pp-gi "+tone}><Icon size={24} aria-hidden/></span><b>{label}</b></Link>)}</nav>
 </div>;
}
