import { redirect } from "next/navigation";
import Link from "next/link";
import { BadgeDollarSign, CalendarClock, Receipt, MessageCircleHeart, ShieldCheck, Mic, Gift, Check, ChevronDown, Target, PiggyBank, CheckCircle2, Camera, Flame, Dumbbell, Radar, Droplet, HeartPulse, Building2, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import LandingSticky from "@/components/landing-sticky";
import StandaloneRedirect from "@/components/standalone-redirect";
import WhatsAppIcon from "@/components/whatsapp-icon";
import { COMPANY, LEGAL_LINKS, companyLine } from "@/lib/legal";
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_DISPLAY, supportEmailUrl, supportWhatsAppUrl } from "@/lib/support";

export const metadata = {
  title: { absolute: "VIVA+ (Vivamais) · Controle financeiro pelo WhatsApp: chega de o mês acabar antes do salário" },
  description: "Todo dia a VIVA te diz quanto você pode gastar sem faltar dinheiro até o próximo pagamento. E no VIVA Saúde: diário de calorias com foto do prato, Personal com IA e radar de personais e academias credenciados. Tudo pelo WhatsApp. Comece grátis, com 7 dias de Pro.",
  alternates: { canonical: "/" },
};

type Plan = { id: string; name: string; monthly_price_brl: number; annual_price_brl: number; monthly_credits: number; signup_credits: number; voice_enabled: boolean; photo_enabled: boolean; radar_enabled: boolean };
const brl = (n: number) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Página de vendas: visitantes veem a VIVA; quem já tem conta vai direto para a conversa.
export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/meu-dia");
  const { data } = await supabase.rpc("viva_public_pricing");
  const plans = ((data as Plan[] | null) || []).filter(p => p && p.id);
  // Pro anual em destaque quando sai mais barato que 12 mensalidades (preço de lançamento).
  const proPlan = plans.find(p => p.id === "pro");
  const annualDeal = (p?: Plan) => Boolean(p && Number(p.annual_price_brl) > 0 && Number(p.annual_price_brl) < Number(p.monthly_price_brl) * 12);
  const proAnnual = annualDeal(proPlan) ? brl(Number(proPlan!.annual_price_brl)) : null;

  const steps = [
    { n: "1", t: "Conte quanto ganha e suas contas", d: "Uma conversa de 2 minutos. Pode pular o que não souber." },
    { n: "2", t: "Receba seu número do dia", d: "A VIVA calcula quanto você pode gastar por dia sem faltar nada até o próximo pagamento." },
    { n: "3", t: "Mande seus gastos pelo WhatsApp", d: "“Gastei 20 no lanche.” A cada gasto o número se ajusta, e no fim do mês sobra dinheiro." },
  ];
  const features = [
    { i: <PiggyBank />, t: "Seu número do dia", d: "Quanto você pode gastar hoje sem faltar no fim do mês. Simples assim." },
    { i: <MessageCircleHeart />, t: "Direto no seu WhatsApp", d: "“Gastei 35 na farmácia”, “quanto posso gastar hoje?”. Sem baixar app novo." },
    { i: <BadgeDollarSign />, t: "Lembra do seu pagamento", d: "No dia em que cai, a VIVA pergunta quanto entrou e sugere quanto separar para as contas." },
    { i: <CalendarClock />, t: "Contas em dia", d: "Avisos antes do vencimento para não pagar juros nem multa." },
    { i: <Receipt />, t: "Gasto anotado em 3 toques", d: "Valor, com o quê e como pagou. Sem planilha, sem complicação." },
    { i: <Target />, t: "Metas que andam", d: "Sair das dívidas, montar uma reserva ou comprar algo, com o valor por mês." },
  ];
  const health = [
    { i: <Camera />, t: "Foto do prato", d: "Tire uma foto do almoço e a IA mostra os alimentos, as calorias e os macros. Você confere e salva." },
    { i: <Flame />, t: "Diário de calorias", d: "Quanto você ainda pode comer hoje, com carboidratos, proteínas e gorduras. Busca de alimentos e código de barras." },
    { i: <MessageCircleHeart />, t: "Saúde pelo WhatsApp", d: "“Almocei arroz, feijão e frango”, “bebi 2 copos de água”, “corri 30 min”. A VIVA anota no seu diário." },
    { i: <Dumbbell />, t: "Personal com IA", d: "Treino da semana do seu jeito: em casa ou na academia, para emagrecer, ganhar massa ou ter mais saúde." },
    { i: <Radar />, t: "Radar Fitness", d: "Personais e academias credenciados perto de você, com a distância em km, preço e WhatsApp." },
    { i: <Droplet />, t: "Água, sono e peso", d: "Metas do dia, evolução da semana e lembretes para manter a rotina sem esforço." },
  ];
  const faq = [
    { q: "Preciso ligar minha conta do banco?", a: "Não. A VIVA não pede senha de banco nem acesso à sua conta. Você conta o que quiser e ela organiza." },
    { q: "É seguro?", a: "Seus dados ficam protegidos e só você acessa. Você pode ver, corrigir ou apagar tudo em Meus dados." },
    { q: "Quanto custa?", a: "Começar é grátis, sem cartão. Ao criar a conta você ganha 7 dias do Pro grátis; depois, continua no plano grátis ou assina se quiser mais conversas com a VIVA." + (proAnnual ? ` No lançamento, o Pro anual sai por ${proAnnual} por ano.` : "") + " A VIVA no WhatsApp já funciona no plano grátis, com 10 mensagens por semana." },
    { q: "O que são créditos?", a: "Cada conversa com a inteligência da VIVA usa créditos. Anotar gastos pelo atalho, ver contas, lista de compras e lembretes não gastam créditos." },
    { q: "Ganho dinheiro indicando?", a: "Sim. Você ganha R$ 10 por amigo indicado que assinar e pagar o plano Pro (o teste grátis não conta). O valor é liberado 30 dias depois do pagamento e você saca por Pix a partir de R$ 30, até R$ 200 por mês." },
    { q: "O que é o VIVA Saúde?", a: "É a parte de saúde da VIVA: diário de calorias (com foto do prato e código de barras), água, sono, peso, treino da semana com o Personal com IA e o Radar Fitness, com personais e academias credenciados perto de você. Já vem na sua conta, sem pagar a mais." },
    { q: "O que é um profissional ou academia credenciado VIVA+?", a: "É um personal com CREF ou uma academia com CNPJ conferidos pela nossa equipe. Só quem é aprovado aparece no Radar Fitness, com o selo de credenciado. O serviço é combinado direto com o profissional ou a academia." },
    { q: "Funciona no celular?", a: "Sim. Abra no navegador do celular e adicione à tela de início para usar como um aplicativo." },
  ];

  // Dados estruturados para o Google (empresa, site, aplicativo e perguntas frequentes).
  const site = "https://www.vivamaiss.app.br";
  const jsonLd = [
    { "@context": "https://schema.org", "@type": "Organization", "@id": site + "/#org", name: "VIVA+ (Vivamais)", alternateName: ["Vivamais", "VIVA+"], url: site, logo: site + "/icons/viva-512.svg", email: SUPPORT_EMAIL,
      address: { "@type": "PostalAddress", streetAddress: "Rua Tibúrcio Targino, 389", addressLocality: "Aquiraz", addressRegion: "CE", addressCountry: "BR" } },
    { "@context": "https://schema.org", "@type": "WebSite", "@id": site + "/#site", name: "Vivamais", alternateName: "VIVA+", url: site, inLanguage: "pt-BR", publisher: { "@id": site + "/#org" } },
    { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "VIVA+", applicationCategory: "FinanceApplication", applicationSubCategory: "Finanças pessoais e saúde", operatingSystem: "Web, Android, iOS (navegador) e WhatsApp", url: site, inLanguage: "pt-BR",
      description: "Assistente pelo WhatsApp que diz quanto você pode gastar por dia sem faltar dinheiro até o salário, com diário de calorias, Personal com IA e radar de personais e academias credenciados.",
      offers: plans.filter(p => Number(p.monthly_price_brl) >= 0).map(p => ({ "@type": "Offer", name: p.name, price: Number(p.monthly_price_brl).toFixed(2), priceCurrency: "BRL" })),
      publisher: { "@id": site + "/#org" } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];

  return <main id="conteudo" className="lp">
    <StandaloneRedirect />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    <header className="lp-nav">
      <span className="lp-logo">VIVA<span>+</span></span>
      <nav><a href="#como-funciona">Como funciona</a><a href="#saude">Saúde</a><a href="#planos">Planos</a><a href="#duvidas">Dúvidas</a><span className="lp-nav-sep" aria-hidden /><Link href="/para-personal" className="lp-nav-pro"><Dumbbell size={16} aria-hidden />Sou personal</Link><Link href="/academias" className="lp-nav-pro"><Building2 size={16} aria-hidden />Tenho academia</Link></nav>
      <div className="lp-nav-cta"><Link href="/login" className="lp-link">Entrar</Link><Link href="/cadastro" className="lp-btn sm">Criar conta grátis</Link></div>
    </header>

    <section className="lp-hero">
      <div className="lp-hero-copy">
        <span className="lp-pill wa"><WhatsAppIcon size={15} /> Funciona no seu WhatsApp</span>
        <h1>Chega de o mês acabar <em>antes do salário.</em></h1>
        <p>Todo dia a VIVA te diz <b>quanto você pode gastar</b> sem faltar dinheiro até o próximo pagamento. Você só manda mensagem: “gastei 20 no lanche”. Ela organiza o resto e lembra das contas por você.</p>
        <div className="lp-hero-cta">
          <Link href="/cadastro" className="lp-btn">Quero fechar o mês no azul</Link>
          <a href="https://wa.me/558588252048?text=Oi%20VIVA!%20Quero%20conhecer" target="_blank" rel="noopener noreferrer" className="lp-btn wa"><WhatsAppIcon size={20} /> Falar com a VIVA no WhatsApp</a>
        </div>
        <ul className="lp-trust">{proAnnual && <li><Check size={16} /> <b>Pro por {proAnnual} por ano</b></li>}<li><Check size={16} /> 7 dias de Pro grátis</li><li><Check size={16} /> Sem cartão</li><li><Check size={16} /> Não pede senha de banco</li></ul>
      </div>
      <div className="lp-hero-art" aria-hidden="true">
        <div className="ap-stage">
          <div className="ap-phone"><span className="ap-notch" />
            <div className="ap-screen">
              <div className="ap-bar"><b>VIVA<span>+</span></b></div>
              <div className="ap-card"><b>Oi, Ana!</b><small>Seu número de hoje</small><em>Você pode gastar até</em><strong>R$ 42,00</strong><i>e ainda chega no dia 5 no azul</i></div>
              <div className="ap-tiles">{([["Lancei um gasto", <Receipt key="a" />], ["Recebi dinheiro", <BadgeDollarSign key="b" />], ["Contas", <CalendarClock key="c" />], ["Metas", <Target key="d" />], ["Meu dia", <CalendarClock key="e" />], ["Guardar", <PiggyBank key="f" />]] as const).map(([t, ic]) => <span key={t}><i>{ic}</i>{t}</span>)}</div>
              <div className="ap-input">Converse com a VIVA…<span><Mic size={13} /></span></div>
            </div>
          </div>
          <div className="ap-bubble b1"><CheckCircle2 size={18} className="ap-ok" />Anotado: R$ 35,90 em Farmácia</div>
          <div className="ap-bubble b2"><CalendarClock size={18} />Conta de luz vence amanhã. Já separei!</div>
        </div>
        <small className="lp-note">Tela ilustrativa, com nome e valores de exemplo.</small>
      </div>
    </section>

    <section className="lp-pain">
      <h2>Sabe quando o mês acaba antes do salário?</h2>
      <p>Você não está sozinho. A maioria das pessoas não sabe para onde o dinheiro foi, esquece uma conta e paga juros, e desiste da planilha na segunda semana. A VIVA resolve isso com <b>um número só: quanto você pode gastar hoje.</b> E você usa pelo WhatsApp, como se fosse falar com uma amiga.</p>
    </section>

    <section className="lp-sec" id="como-funciona">
      <span className="lp-kicker">Como funciona</span>
      <h2>Em 2 minutos você sabe quanto pode gastar hoje</h2>
      <div className="lp-steps">{steps.map(s => <div key={s.n} className="lp-step"><b>{s.n}</b><h3>{s.t}</h3><p>{s.d}</p></div>)}</div>
      <div className="lp-video">
        <video src="/videos/viva-anuncio.mp4" poster="/videos/viva-anuncio.jpg" autoPlay muted loop playsInline preload="metadata" aria-label="Vídeo mostrando a VIVA+" />
        <div><h3>Veja a VIVA em ação</h3><p>Anotar gasto, lembrar do pagamento, cuidar das contas: tudo numa conversa.</p><Link href="/cadastro" className="lp-btn">Quero meu número do dia</Link></div>
      </div>
    </section>

    <section className="lp-sec">
      <span className="lp-kicker">Tudo para fechar o mês no azul</span>
      <h2>O que a VIVA faz por você</h2>
      <div className="lp-features">{features.map(f => <div key={f.t} className="lp-feat"><span aria-hidden>{f.i}</span><h3>{f.t}</h3><p>{f.d}</p></div>)}</div>
      <p className="lp-small">E ainda: lista de compras, lugares perto de você e o VIVA Saúde, tudo no mesmo app.</p>
    </section>

    <section className="lp-sec lp-health" id="saude">
      <div className="lp-health-band">
        <div className="lp-health-copy">
          <span className="lp-pill hp"><HeartPulse size={15} aria-hidden /> Novo · VIVA Saúde</span>
          <h2>Cuide do corpo com a mesma facilidade que cuida do dinheiro</h2>
          <p>Mande a <b>foto do prato</b> e a VIVA calcula as calorias. Saiba quanto ainda pode comer hoje, registre água e treino pelo WhatsApp e encontre <b>personais e academias credenciados</b> perto de você.</p>
          <div className="lp-hero-cta"><Link href="/cadastro" className="lp-btn light">Quero cuidar da minha saúde</Link></div>
          <ul className="lp-trust on-dark"><li><Check size={16} /> Já vem na sua conta</li><li><Check size={16} /> Funciona no WhatsApp</li><li><Check size={16} /> Profissionais com registro conferido</li></ul>
        </div>
        <div className="lp-health-art" aria-hidden="true">
          <div className="hp-phone">
            <div className="hp-head"><b>Calorias de hoje</b><small>Restante = Meta − Alimentos + Exercício</small></div>
            <div className="hp-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" className="bg" /><circle cx="60" cy="60" r="50" className="fg" /></svg><div><strong>1.240</strong><span>restantes</span></div></div>
            <div className="hp-macros">{([["Carbo", "62%", "c"], ["Proteína", "48%", "p"], ["Gordura", "35%", "f"]] as const).map(([l, w, c]) => <div key={l}><small>{l}</small><i><em className={c} style={{ width: w }} /></i></div>)}</div>
            <div className="hp-meal"><span>Almoço</span><b>534 kcal</b></div>
          </div>
          <div className="hp-bubble b1"><Camera size={16} />Almoço anotado: 534 kcal. Restam 1.240 hoje</div>
          <div className="hp-bubble b2"><Radar size={16} />Ana Souza · Credenciada VIVA+ · 2,5 km</div>
          <small className="lp-note">Tela ilustrativa, com valores de exemplo.</small>
        </div>
      </div>
      <div className="lp-features">{health.map(f => <div key={f.t} className="lp-feat"><span aria-hidden>{f.i}</span><h3>{f.t}</h3><p>{f.d}</p></div>)}</div>
      <div className="lp-health-join">
        <Link href="/para-personal"><Dumbbell size={20} aria-hidden /><span><b>É personal trainer?</b>Apareça no Radar com selo de credenciado e ganhe alunos.</span></Link>
        <Link href="/academias"><Radar size={20} aria-hidden /><span><b>Tem academia?</b>Cadastre grátis e apareça para quem procura academia perto de casa.</span></Link>
      </div>
    </section>

    {plans.length > 0 && <section className="lp-sec" id="planos">
      <span className="lp-kicker">Planos</span>
      <h2>Comece grátis. Quando quiser, leve a VIVA para o seu WhatsApp.</h2>
      <div className="lp-plans">{plans.map(p => {
        const free = Number(p.monthly_price_brl) === 0; const pro = p.id === "pro"; const yearly = !free && annualDeal(p);
        return <div key={p.id} className={"lp-plan" + (pro ? " hot" : "")}>
          {pro && <span className="lp-plan-tag">{yearly ? "Preço de lançamento" : "Mais completo · teste grátis"}</span>}
          <h3>{p.name}</h3>
          <p className="lp-price">{free ? <b>Grátis</b> : yearly ? <><b>{brl(p.annual_price_brl)}</b><span>/ano</span></> : <><b>{brl(p.monthly_price_brl)}</b><span>/mês</span></>}</p>
          {yearly ? <small className="lp-annual">só {brl(Number(p.annual_price_brl) / 12)} por mês · ou {brl(p.monthly_price_brl)} no mensal</small> : !free && Number(p.annual_price_brl) > 0 && <small className="lp-annual">ou {brl(p.annual_price_brl)} por ano</small>}
          <ul>
            <li><Check size={16} /> Seu número do dia: quanto pode gastar</li>
            {free ? <li><Check size={16} /> Anote gastos e veja suas contas no app</li> : <li><Check size={16} /> <b>VIVA no seu WhatsApp, todo dia</b></li>}
            <li><Check size={16} /> Aviso antes das contas vencerem</li>
            {!free && <li><Check size={16} /> Plano para sair das dívidas e metas</li>}
            {p.radar_enabled && <li><Check size={16} /> Radar financeiro preventivo</li>}
            {p.voice_enabled ? <li><Check size={16} /> Áudio e foto de comprovante à vontade</li> : Number(p.monthly_price_brl) === 0 ? <li><Check size={16} /> 5 áudios e 3 fotos de comprovante grátis por mês</li> : null}
            
            <li className="lp-muted">{free && p.signup_credits > 0 ? `${p.signup_credits} créditos para começar + ` : ""}{p.monthly_credits} créditos de IA por mês</li>
          </ul>
          <Link href="/cadastro" className={"lp-btn" + (pro ? "" : " ghost")}>{free ? "Criar conta grátis" : pro ? "Testar o Pro grátis" : `Começar com o ${p.name}`}</Link>
        </div>;
      })}</div>
      <p className="lp-small">Ao criar sua conta você ganha 7 dias do Pro grátis, uma vez por conta, sem cartão e sem cobrança. Planos pagos são confirmados pelo Mercado Pago.</p>
    </section>}

    <section className="lp-sec lp-first">
      <Gift size={30} aria-hidden />
      <h2>Seja um dos primeiros</h2>
      <p>A VIVA acabou de chegar. Quem entra agora ajuda a decidir as próximas funções e ainda pode <b>ganhar créditos indicando amigos</b> e <b>R$ 10 no Pix por amigo que assinar o Pro</b>.</p>
      <Link href="/cadastro" className="lp-btn light">Criar minha conta grátis</Link>
    </section>

    <section className="lp-sec" id="duvidas">
      <span className="lp-kicker">Dúvidas</span>
      <h2>Perguntas frequentes</h2>
      <div className="lp-faq">{faq.map(f => <details key={f.q}><summary>{f.q}<ChevronDown size={18} aria-hidden /></summary><p>{f.a}</p></details>)}</div>
    </section>

    <section className="lp-sec lp-pros" aria-labelledby="lp-pros-title">
      <span className="lp-kicker">Para profissionais</span>
      <h2 id="lp-pros-title">Trabalha com saúde? Apareça no Radar Fitness</h2>
      <div className="lp-pros-grid">
        <Link href="/para-personal" className="lp-pro-card">
          <span className="lp-pro-ic"><Dumbbell aria-hidden /></span>
          <span className="lp-pro-txt"><b>Sou personal trainer</b><small>Cadastre seu CREF, marque onde atende e ganhe o selo de credenciado. Grátis.</small></span>
          <ArrowRight className="lp-pro-go" aria-hidden />
        </Link>
        <Link href="/academias" className="lp-pro-card">
          <span className="lp-pro-ic"><Building2 aria-hidden /></span>
          <span className="lp-pro-txt"><b>Tenho uma academia</b><small>Cadastre a academia com CNPJ e apareça para quem procura academia perto de casa. Grátis.</small></span>
          <ArrowRight className="lp-pro-go" aria-hidden />
        </Link>
      </div>
    </section>

    <footer className="lp-foot">
      <span className="lp-logo">VIVA<span>+</span></span>
      <p className="lp-legal"><b>Vivamais</b> (VIVA+) é uma marca de {COMPANY.legalName}, CNPJ {COMPANY.cnpj} · a VIVA+ no seu WhatsApp</p>
      <p><ShieldCheck size={15} aria-hidden /> Não pedimos senha de banco. Seus dados são seus.</p>
      <nav aria-label="Documentos legais" className="lp-foot-links">{LEGAL_LINKS.map(l => <Link key={l.href} href={l.href}>{l.label}</Link>)}<Link href="/login">Entrar</Link></nav>
      <small className="lp-legal">{companyLine()} · Atendimento: <a href={supportEmailUrl()}>{SUPPORT_EMAIL}</a> · WhatsApp <a href={supportWhatsAppUrl()} target="_blank" rel="noopener noreferrer">{SUPPORT_WHATSAPP_DISPLAY}</a></small><small className="lp-legal">A VIVA+ é uma assistente de organização com inteligência artificial e não substitui orientação financeira, médica ou de outros profissionais. Para maiores de 18 anos.</small>
    </footer>
    <LandingSticky />
  </main>;
}
