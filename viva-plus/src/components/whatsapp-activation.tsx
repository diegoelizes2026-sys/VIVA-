"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { MessageCircle } from "lucide-react";

// Primeiro passo depois do cadastro: ligar o WhatsApp e mandar o 1º gasto por lá.
// Quem anota um gasto no primeiro minuto entende o VIVA+ e volta; quem só olha o app esquece.
type Status = { linked: boolean; chatUrl: string };
const SKIP_KEY = "viva_activation_skip";
const FIRST_TEXT = "gastei ";

export default function WhatsappActivation({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [link, setLink] = useState<{ code: string; url: string; expiresAt: number } | null>(null);
  const [skipped, setSkipped] = useState(false);
  const [wasLinked, setWasLinked] = useState<boolean | null>(null);
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/whatsapp/link", { cache: "no-store" });
      if (!r.ok) return null;
      const s = (await r.json()) as Status;
      setStatus(s);
      return s;
    } catch { return null; }
  }, []);

  // O código é gerado antes do toque: assim o botão é um link de verdade e o celular não bloqueia a abertura do WhatsApp.
  const newCode = useCallback(async () => {
    try {
      const r = await fetch("/api/whatsapp/link", { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.url) throw new Error(d.error || "Não consegui preparar o WhatsApp agora.");
      setLink({ code: String(d.code), url: String(d.url), expiresAt: Date.parse(d.expiresAt) || Date.now() + 25 * 60000 });
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Não consegui preparar o WhatsApp agora."); }
  }, []);

  useEffect(() => {
    try { if (sessionStorage.getItem(SKIP_KEY) === "1") setSkipped(true); } catch { /* sem armazenamento */ }
    load().then(s => {
      setWasLinked(Boolean(s?.linked));
      if (s && !s.linked) newCode();
    });
  }, [load, newCode]);

  // Depois do toque, confere a cada 3s se a mensagem de conexão chegou.
  useEffect(() => {
    if (!opened || status?.linked) return;
    const timer = setInterval(load, 3000);
    const stop = setTimeout(() => clearInterval(timer), 15 * 60 * 1000);
    return () => { clearInterval(timer); clearTimeout(stop); };
  }, [opened, status?.linked, load]);

  // Volta do WhatsApp para o navegador: confere na hora.
  useEffect(() => {
    if (!opened) return;
    const onFocus = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [opened, load]);

  const skip = () => { try { sessionStorage.setItem(SKIP_KEY, "1"); } catch { /* sem armazenamento */ } setSkipped(true); };

  // Quem já tinha WhatsApp ligado, ou escolheu fazer depois, segue direto para o planejamento.
  if (wasLinked === null && !error) return <div className="wact wact-loading" aria-busy="true" />;
  if (wasLinked || skipped || (!status && error)) return <>{children}</>;

  if (status?.linked) {
    const firstUrl = `${status.chatUrl}?text=${encodeURIComponent(FIRST_TEXT)}`;
    return <section className="wact" aria-live="polite">
      <span className="wact-badge ok">WhatsApp conectado ✅</span>
      <h1>Agora mande seu primeiro gasto</h1>
      <p className="wact-sub">Do jeito que você falaria para um amigo. Pode ser escrito ou por <b>áudio</b>.</p>
      <div className="wact-chat" aria-hidden="true">
        <p className="me">gastei 15 no almoço</p>
        <p className="viva">Gasto anotado ✅<br />R$ 15,00 · almoço (Alimentação)</p>
      </div>
      <a className="wact-btn" href={firstUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={20} aria-hidden /> Mandar meu 1º gasto</a>
      <button type="button" className="wact-link" onClick={skip}>Já mandei, continuar</button>
    </section>;
  }

  const expired = link ? Date.now() > link.expiresAt : false;
  return <section className="wact">
    <span className="wact-badge">Passo 1 de 2 · leva 30 segundos</span>
    <h1>Anote seus gastos pelo WhatsApp</h1>
    <p className="wact-sub">Sem abrir app nenhum: você manda uma mensagem ou um áudio e a VIVA anota e te diz quanto ainda pode gastar no dia.</p>
    <div className="wact-chat" aria-hidden="true">
      <p className="me">uber 22</p>
      <p className="viva">Gasto anotado ✅<br />R$ 22,00 · uber (Transporte)</p>
      <p className="me">quanto posso gastar hoje?</p>
      <p className="viva">Hoje você ainda pode gastar <b>R$ 41,00</b> sem faltar até o salário.</p>
    </div>
    <ol className="wact-steps">
      <li>Toque no botão: o WhatsApp abre com a mensagem pronta.</li>
      <li>Toque em <b>enviar</b>. Pronto, está conectado.</li>
    </ol>
    {link && !expired
      ? <a className="wact-btn" href={link.url} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)}><MessageCircle size={20} aria-hidden /> Conectar meu WhatsApp</a>
      : <button type="button" className="wact-btn" onClick={newCode}><MessageCircle size={20} aria-hidden /> {expired ? "Gerar novo link" : "Preparando…"}</button>}
    {opened && link && <p className="wact-hint">Esperando sua mensagem… Se o WhatsApp não abriu, mande <b>Conectar VIVA {link.code}</b> para o número da VIVA.</p>}
    {error && <p className="ob-error" role="alert">{error}</p>}
    <button type="button" className="wact-link" onClick={skip}>Fazer depois</button>
    <small className="wact-note">Grátis. A VIVA só te manda mensagem de manhã com o valor do dia, e você para quando quiser respondendo <b>parar bom dia</b>.</small>
  </section>;
}
