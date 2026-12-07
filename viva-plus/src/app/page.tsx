import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight, BadgeCheck, Banknote, CalendarCheck, Check, ChevronDown, ClipboardCheck, Dumbbell, FileSpreadsheet,
  Globe, LineChart, MessageCircleWarning, PlayCircle, ShieldCheck, Smartphone, Sparkles, Stethoscope, Users, UserRoundPlus, Wallet, X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import StandaloneRedirect from "@/components/standalone-redirect";
import WhatsAppIcon from "@/components/whatsapp-icon";
import { COMPANY, LEGAL_LINKS, companyLine } from "@/lib/legal";
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_DISPLAY, supportEmailUrl, supportWhatsAppUrl } from "@/lib/support";

export const metadata = {
  title: { absolute: "VIVA+ Personal · App para personal trainer: alunos, treinos e mensalidades num lugar só" },
  description: "O app do personal trainer: cadastre seus alunos, monte treinos com vídeos de execução, faça avaliação física e anamnese por link, acompanhe a evolução e receba as mensalidades pelo app. Seu aluno vê tudo no celular.",
  alternates: { canonical: "/" },
};

const SIGNUP = "/cadastro?next=%2Fparceiros";
const LOGIN = "/login?next=%2Fpersonal";

// Página inicial: vende o Painel do Personal. Quem já tem conta vai direto para o seu painel.
export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data: partner } = await supabase.from("viva_partner_profiles").select("status").eq("user_id", user.id).maybeSingle();
    redirect(partner?.status === "approved" ? "/personal" : "/meu-dia");
  }
  const { data: plan } = await supabase.from("viva_plans").select("monthly_price_brl").eq("id", "personal").maybeSingle();
  const price = Number(plan?.monthly_price_brl ?? 28.9).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const talk = supportWhatsAppUrl("Olá! Sou personal trainer e quero conhecer o Painel do Personal da VIVA+.");

  const before = [
    "Treino em PDF ou print que o aluno perde",
    "Planilha de alunos desatualizada",
    "Cobrar mensalidade um por um no WhatsApp",
    "Avaliação física em papel",
    "Não saber quem está treinando e quem sumiu",
  ];
  const after = [
    "Treino no celular do aluno, com vídeo de cada exercício",
    "Todos os alunos, dados e histórico num lugar só",
    "Mensalidade paga pelo app, com aviso de quem está em dia",
    "Avaliação e anamnese salvas, com evolução em gráfico",
    "Check-in semanal mostra quem precisa de atenção",
  ];
  const features = [
    { icon: Users, t: "Gestão de alunos", d: "Ficha completa de cada aluno: objetivo, contatos, plano, histórico e arquivos. Tudo a um toque." },
    { icon: Dumbbell, t: "Treinos em minutos", d: "Monte a rotina com a biblioteca de exercícios ilustrados ou com os seus vídeos. Duplique e ajuste para outro aluno." },
    { icon: Sparkles, t: "Rascunho de treino com IA", d: "Peça um rascunho pelo objetivo do aluno e revise antes de enviar. Você continua no controle." },
    { icon: ClipboardCheck, t: "Avaliação física", d: "Peso, medidas, gordura e fotos de evolução, com gráfico e relatório para imprimir ou mandar em PDF." },
    { icon: Stethoscope, t: "Anamnese por link", d: "Mande o link pelo WhatsApp. O aluno responde o PAR-Q e o histórico de saúde sem precisar criar conta." },
    { icon: LineChart, t: "Check-in e evolução de carga", d: "O aluno conta como foi a semana e as cargas usadas. Você vê quem está evoluindo e quem precisa de ajuda." },
    { icon: Wallet, t: "Mensalidades pelo app", d: "O aluno paga por Pix ou cartão pelo Mercado Pago. Você vê quem pagou, quem está atrasado e quanto entrou no mês." },
    { icon: CalendarCheck, t: "Agenda e lembretes", d: "Aulas e avaliações marcadas, com lembrete para você e para o aluno." },
    { icon: Globe, t: "Sua página profissional", d: "Página pública com foto, especialidades, resultados de alunos, WhatsApp e selo de CREF conferido." },
  ];
  const student = [
    { icon: Smartphone, t: "Treino do dia no celular", d: "Abre, vê o treino e marca como feito. Funciona como app, sem baixar nada da loja." },
    { icon: PlayCircle, t: "Vídeo de cada exercício", d: "Execução certa e erros comuns, para treinar com segurança mesmo quando você não está do lado." },
    { icon: Banknote, t: "Paga a mensalidade ali mesmo", d: "Pix ou cartão, sem você precisar cobrar." },
  ];
  const steps = [
    { icon: UserRoundPlus, t: "Crie sua conta", d: "Grátis, em 1 minuto." },
    { icon: BadgeCheck, t: "Envie seu CREF", d: "Conferimos em até 2 dias úteis e você ganha o selo de credenciado." },
    { icon: Users, t: "Convide seus alunos", d: "Mande o link pelo WhatsApp. Eles entram e já veem o treino." },
  ];
  const plan_items = [
    "Alunos sem limite",
    "Treinos, biblioteca de exercícios e seus vídeos",
    "Avaliação física, anamnese e check-in semanal",
    "Mensalidades pelo app e controle financeiro",
    "Agenda, lembretes e relatórios",
    "Página profissional com selo de CREF",
    "Área do aluno inclusa, sem custo para ele",
  ];
  const faq = [
    { q: "Meu aluno precisa pagar alguma coisa?", a: "Não. A área do aluno vem inclusa no seu plano. Ele só paga a mensalidade dele para você, se você quiser cobrar pelo app." },
    { q: "Precisa baixar aplicativo?", a: "Não precisa ir à loja. Você e seu aluno abrem pelo navegador do celular e podem adicionar à tela de início, como um app." },
    { q: "Quanto a VIVA+ cobra das mensalidades?", a: "Sem taxa da VIVA+ até 3 de janeiro de 2027. A partir de 4 de janeiro de 2027, 3% de cada mensalidade paga pelo app, além das tarifas do Mercado Pago. Pagamentos que você recebe por fora e marca como “Recebi” não têm taxa." },
    { q: "Por que pedem meu CREF?", a: "Para proteger você e seus alunos. Só profissionais com CREF conferido usam o painel e recebem o selo de credenciado." },
    { q: "Tem fidelidade?", a: `Não. O plano custa ${price} por mês e você cancela quando quiser.` },
    { q: "Posso usar meus próprios vídeos e exercícios?", a: "Sim. Você cadastra seus exercícios com instruções e link de vídeo e usa junto com a biblioteca pronta." },
    { q: "Meus dados e os dos alunos ficam seguros?", a: "Sim. Só você vê os seus alunos, e cada aluno vê apenas os próprios dados. Dados de saúde só são coletados com consentimento." },
  ];

  const site = "https://www.vivamaiss.app.br";
  const jsonLd = [
    { "@context": "https://schema.org", "@type": "Organization", "@id": site + "/#org", name: "VIVA+ (Vivamais)", alternateName: ["Vivamais", "VIVA+"], url: site, logo: site + "/icons/viva-512.svg", email: SUPPORT_EMAIL,
      address: { "@type": "PostalAddress", streetAddress: "Rua Tibúrcio Targino, 389", addressLocality: "Aquiraz", addressRegion: "CE", addressCountry: "BR" } },
    { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "VIVA+ Personal", applicationCategory: "BusinessApplication", applicationSubCategory: "Gestão para personal trainer", operatingSystem: "Web, Android e iOS (navegador)", url: site, inLanguage: "pt-BR",
      description: metadata.description, offers: { "@type": "Offer", name: "Painel do Personal", price: Number(plan?.monthly_price_brl ?? 28.9).toFixed(2), priceCurrency: "BRL" }, publisher: { "@id": site + "/#org" } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];

  return <main id="conteudo" className="pa-page pl hp">
    <StandaloneRedirect />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    <header className="pl-top">
      <Link href="/" className="pl-logo" aria-label="VIVA+ Personal, página inicial">VIVA<span>+</span><small>PERSONAL</small></Link>
      <nav>
        <a href="#recursos" className="pl-top-link hp-hide-sm">Recursos</a>
        <a href="#preco" className="pl-top-link hp-hide-sm">Preço</a>
        <Link href={LOGIN} className="pl-top-link">Entrar</Link>
        <Link href={SIGNUP} className="pl-top-cta">Começar</Link>
      </nav>
    </header>

    <section className="pl-hero">
      <div className="pl-hero-text">
        <span className="pl-eyebrow"><Dumbbell aria-hidden /> APP PARA PERSONAL TRAINER</span>
        <h1>Seus alunos, treinos e mensalidades <em>num app só.</em></h1>
        <p>Monte o treino em minutos, mande para o celular do aluno com vídeo de cada exercício e receba a mensalidade pelo app. Chega de PDF, planilha e cobrança no WhatsApp.</p>
        <div className="pl-hero-cta">
          <Link href={SIGNUP} className="pl-btn">QUERO ORGANIZAR MEUS ALUNOS <ArrowRight aria-hidden /></Link>
          <a href={talk} target="_blank" rel="noopener noreferrer" className="pl-ghost hp-wa"><WhatsAppIcon size={18} /> Tirar dúvidas</a>
        </div>
        <ul className="pl-trust">
          <li><Check aria-hidden /> {price}/mês, alunos sem limite</li>
          <li><Check aria-hidden /> Sem fidelidade</li>
          <li><BadgeCheck aria-hidden /> CREF conferido</li>
        </ul>
      </div>
      <div className="hp-art" aria-hidden="true">
        <div className="hp-phone"><span className="hp-notch" />
          <div className="hp-screen">
            <div className="hp-bar"><b>VIVA<span>+</span></b><small>Painel do Personal</small></div>
            <div className="hp-kpis">
              <div><small>Alunos ativos</small><strong>18</strong></div>
              <div><small>Recebido no mês</small><strong>R$ 2.340</strong></div>
            </div>
            <div className="hp-list">
              <p><i>MC</i><span><b>Mariana C.</b><small>Treino A · feito hoje</small></span><em className="ok">Em dia</em></p>
              <p><i>RS</i><span><b>Rafael S.</b><small>Check-in: dormiu mal</small></span><em className="warn">Ver</em></p>
              <p><i>JP</i><span><b>Júlia P.</b><small>Mensalidade vence em 2 dias</small></span><em className="due">Lembrar</em></p>
            </div>
            <div className="hp-tabs"><span className="on">Início</span><span>Alunos</span><span>Treinos</span><span>Financeiro</span></div>
          </div>
        </div>
        <div className="pl-float f1"><Banknote /> <span><b>Pagamento recebido</b>Mensalidade de Mariana · Pix</span></div>
        <div className="pl-float f2"><ClipboardCheck /> <span><b>Treino enviado</b>Rafael já pode ver no celular</span></div>
        <small className="hp-note">Tela ilustrativa, com nomes e valores de exemplo.</small>
      </div>
    </section>

    <section className="pl-sec">
      <div className="pl-head"><span className="pl-kicker">O DIA A DIA DO PERSONAL</span><h2>Você treina pessoas, não planilhas</h2><p>Todo personal perde horas por semana organizando treino, cobrando aluno e procurando avaliação antiga. A VIVA+ junta tudo num lugar.</p></div>
      <div className="hp-compare">
        <div className="hp-before"><h3><FileSpreadsheet aria-hidden /> Sem a VIVA+</h3><ul>{before.map(t => <li key={t}><X aria-hidden />{t}</li>)}</ul></div>
        <div className="hp-after"><h3><ShieldCheck aria-hidden /> Com a VIVA+</h3><ul>{after.map(t => <li key={t}><Check aria-hidden />{t}</li>)}</ul></div>
      </div>
    </section>

    <section className="pl-sec" id="recursos">
      <div className="pl-head"><span className="pl-kicker">RECURSOS</span><h2>Tudo o que você precisa para atender melhor</h2></div>
      <div className="pl-perks">{features.map(p => { const I = p.icon; return <article key={p.t}><i><I aria-hidden /></i><h3>{p.t}</h3><p>{p.d}</p></article>; })}</div>
    </section>

    <section className="pl-sec">
      <div className="hp-student">
        <div className="hp-student-copy">
          <span className="pl-kicker">PARA O SEU ALUNO</span>
          <h2>Seu aluno sente que tem um app só dele</h2>
          <p>Ele entra pelo seu convite e encontra o treino, a evolução, a agenda e o chat com você. Quem é bem acompanhado continua treinando, e indica você para os amigos.</p>
        </div>
        <ul>{student.map(s => { const I = s.icon; return <li key={s.t}><i><I aria-hidden /></i><span><b>{s.t}</b>{s.d}</span></li>; })}</ul>
      </div>
    </section>

    <section className="pl-sec pl-soft">
      <div className="pl-head"><span className="pl-kicker">COMO COMEÇAR</span><h2>Três passos e você está usando</h2></div>
      <ol className="pl-steps">{steps.map((s, i) => { const I = s.icon; return <li key={s.t}><span className="pl-num">{i + 1}</span><I aria-hidden className="pl-step-ic" /><h3>{s.t}</h3><p>{s.d}</p></li>; })}</ol>
    </section>

    <section className="pl-sec" id="preco">
      <div className="pl-head"><span className="pl-kicker">PREÇO</span><h2>Um plano só, sem surpresa</h2><p>Menos do que uma aula avulsa por mês.</p></div>
      <div className="hp-plan">
        <div className="hp-plan-top"><h3>Painel do Personal</h3><p className="hp-price"><b>{price}</b><span>/mês</span></p><small>Sem fidelidade. Cancele quando quiser.</small></div>
        <ul>{plan_items.map(t => <li key={t}><Check aria-hidden />{t}</li>)}</ul>
        <Link href={SIGNUP} className="pl-btn">COMEÇAR AGORA <ArrowRight aria-hidden /></Link>
        <p className="hp-fee"><MessageCircleWarning aria-hidden /> Mensalidade paga pelo app: sem taxa da VIVA+ até 03/01/2027; depois, 3% por pagamento, além das tarifas do Mercado Pago.</p>
      </div>
    </section>

    <section className="pl-sec" id="duvidas">
      <div className="pl-head"><span className="pl-kicker">DÚVIDAS</span><h2>Perguntas frequentes</h2></div>
      <div className="lp-faq hp-faq">{faq.map(f => <details key={f.q}><summary>{f.q}<ChevronDown size={18} aria-hidden /></summary><p>{f.a}</p></details>)}</div>
    </section>

    <section className="pl-sec">
      <div className="pl-final">
        <h2>Organize seus alunos ainda esta semana</h2>
        <p>Crie sua conta, envie seu CREF e convide seus alunos. Se tiver dúvida, fale com a gente no WhatsApp.</p>
        <Link href={SIGNUP} className="pl-btn pl-btn-xl">QUERO COMEÇAR <ArrowRight aria-hidden /></Link>
        <a href={talk} target="_blank" rel="noopener noreferrer" className="pl-final-link">Falar no WhatsApp</a>
      </div>
    </section>

    <footer className="lp-foot hp-foot">
      <span className="pl-logo">VIVA<span>+</span></span>
      <p className="lp-legal"><b>Vivamais</b> (VIVA+) é uma marca de {COMPANY.legalName}, CNPJ {COMPANY.cnpj}</p>
      <p>Procura organizar seu dinheiro? <Link href="/controle-financeiro">Conheça a VIVA Finanças</Link></p>
      <nav aria-label="Documentos legais" className="lp-foot-links">{LEGAL_LINKS.map(l => <Link key={l.href} href={l.href}>{l.label}</Link>)}<Link href={LOGIN}>Entrar</Link></nav>
      <small className="lp-legal">{companyLine()} · Atendimento: <a href={supportEmailUrl()}>{SUPPORT_EMAIL}</a> · WhatsApp <a href={supportWhatsAppUrl()} target="_blank" rel="noopener noreferrer">{SUPPORT_WHATSAPP_DISPLAY}</a></small>
      <small className="lp-legal">É exigido CREF ativo. Os rascunhos de treino com IA são revisados pelo personal antes do envio ao aluno.</small>
    </footer>
  </main>;
}
