"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarCheck, Dumbbell, KeyRound, MapPin, MessageSquareText } from "lucide-react";

/** Aluno ainda sem personal: entrar com o código (ou link) do personal, ou encontrar um perto. */
export default function ConnectTrainer({ waiting, isTrainer }: { waiting: { trainer_name: string; whatsapp: string | null }[]; isTrainer: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState(""); const [err, setErr] = useState("");
  function go(e: FormEvent) {
    e.preventDefault(); setErr("");
    // Aceita o código ou o link inteiro que o personal mandou.
    const m = code.trim().match(/convite-personal\/([A-Za-z0-9-]+)/);
    const c = (m ? m[1] : code).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
    if (c.length < 4) return setErr("Digite o código ou cole o link que o seu personal mandou.");
    router.push(`/convite-personal/${c}`);
  }
  return <div className="pp-stack">
    <section className="pp-card mp-connect">
      <span className="pp-gi t-violet"><Dumbbell size={26} aria-hidden /></span>
      <h1>Treine com seu personal pelo app</h1>
      <ul className="pp-invite-perks">
        <li><Dumbbell size={18} aria-hidden />Treino do dia com séries, carga, descanso e vídeos</li>
        <li><CalendarCheck size={18} aria-hidden />Marque cada treino e acompanhe sua frequência</li>
        <li><MessageSquareText size={18} aria-hidden />Conte como foi e receba a resposta do personal</li>
      </ul>
    </section>
    {waiting.map(w => <p key={w.trainer_name} className="pp-note">⏳ Você pediu acesso a <b>{w.trainer_name}</b>. Assim que ele autorizar, seus treinos aparecem aqui.{w.whatsapp && <> <a href={`https://wa.me/${w.whatsapp}?text=${encodeURIComponent("Oi! Pedi acesso aos treinos na VIVA+, consegue autorizar?")}`} target="_blank" rel="noopener noreferrer">Avisar no WhatsApp</a></>}</p>)}
    <form className="pp-card" onSubmit={go}>
      <h2><KeyRound size={18} aria-hidden /> Já tenho personal</h2>
      <p className="pp-muted">Peça ao seu personal o link ou o código da VIVA+ e cole aqui.</p>
      <label className="pp-search"><KeyRound size={18} aria-hidden /><input value={code} onChange={e => setCode(e.target.value)} placeholder="Código ou link do personal" autoCapitalize="characters" aria-label="Código ou link do personal" /></label>
      {err && <p className="pp-error" role="alert">{err}</p>}
      <button className="pp-btn">Conectar <ArrowRight size={18} /></button>
    </form>
    <Link href="/saude/personais" className="pp-card pp-row-link"><span className="pp-routine-ic" aria-hidden><MapPin size={20} /></span><span><b>Ainda não tenho personal</b><small>Encontre personais e academias credenciados perto de você</small></span><ArrowRight size={18} aria-hidden /></Link>
    {isTrainer && <p className="pp-note">Você é personal: seus alunos usam esta área. Para ver como o aluno enxerga, abra o <Link href="/personal?aba=mais">Painel do Personal → Ver com uma aluna de exemplo</Link>, ou entre com outra conta pelo seu link de convite.</p>}
  </div>;
}
