import Link from "next/link";
import { Dumbbell, CalendarCheck, MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import InviteAccept, { InvitePending } from "@/components/pt/invite-accept";

export const metadata = { title: "Convite do seu personal", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Info = { ok: boolean; kind?: "invite" | "link"; state?: "new" | "pending" | "approved" | "used"; trainer_name?: string; photo_url?: string | null; cref?: string; city?: string; state_uf?: string; trainer_active?: boolean };

// Link que o personal manda para o aluno: cria a conta (ou entra) e já vê os treinos.
export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  const supabase = await createClient();
  const [{ data: { user } }, { data }] = await Promise.all([supabase.auth.getUser(), supabase.rpc("viva_pt_invite_info", { p_code: code })]);
  const info = (data ?? { ok: false }) as Info;
  const next = encodeURIComponent(`/convite-personal/${code}`);
  return <main id="conteudo" className="pp-invite">
    <Link href="/" className="pp-brand">VIVA<span>+</span></Link>
    {!info.ok ? <section className="pp-card"><h1>Link inválido</h1><p>Este convite não existe ou foi desativado. Peça um novo link ao seu personal.</p><Link className="pp-btn" href="/">Conhecer a VIVA+</Link></section> : <section className="pp-card">
      <div className="pp-trainer plain">{info.photo_url ? <img src={info.photo_url} alt="" /> : <span className="pp-avatar lg" aria-hidden>{info.trainer_name?.slice(0, 1)}</span>}
        <div><span className="pp-eyebrow">SEU PERSONAL</span><b>{info.trainer_name}</b><small>{info.cref ? `CREF ${info.cref} · ` : ""}{info.city}/{info.state_uf}</small></div></div>
      <h1>Treine com {info.trainer_name?.split(" ")[0]} pela VIVA+</h1>
      <ul className="pp-invite-perks"><li><Dumbbell size={18} aria-hidden />Treino do dia no celular, com séries, carga e descanso</li><li><CalendarCheck size={18} aria-hidden />Marque cada treino feito e acompanhe sua frequência</li><li><MessageCircle size={18} aria-hidden />Fale com seu personal pelo WhatsApp</li></ul>
      {info.state === "used" ? <p className="pp-error">Este link já foi usado por outra conta. Peça um novo ao seu personal.</p>
        : info.state === "approved" ? <Link className="pp-btn big" href="/saude#personal">Ver meus treinos</Link>
        : info.state === "pending" ? <InvitePending trainerName={info.trainer_name ?? ""} />
        : !info.trainer_active ? <p className="pp-error">O cadastro deste personal está pausado no momento. Fale com ele.</p>
        : user ? <InviteAccept code={code} trainerName={info.trainer_name ?? ""} />
        : <div className="pp-stack sm"><Link className="pp-btn big" href={`/cadastro?next=${next}`}>Criar conta grátis</Link><Link className="pp-btn ghost" href={`/login?next=${next}`}>Já tenho conta</Link></div>}
      <small className="pp-muted">Seu personal autoriza o seu acesso. Na VIVA você também organiza seu dinheiro, sua agenda e sua saúde. Seus dados são só seus: o personal vê apenas os seus treinos.</small>
    </section>}
  </main>;
}
