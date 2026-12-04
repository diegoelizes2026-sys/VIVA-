"use client";
import {useEffect,useRef,useState} from "react";
import {usePathname} from "next/navigation";
import {detectPlatform,inAppBrowser,isStandalone} from "@/lib/pwa";
type InstallPromptEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:"accepted"|"dismissed"}>};

const SESSION_KEY="viva-install-guide-dismissed";
const DONE_KEY="viva-install-done";
// Telas onde o convite de instalar cobria o formulário e parecia que o site tinha travado
// (cadastro/login, cadastro de personal e academia, funil de venda, termos): nelas ele não aparece.
const NO_GUIDE=["/personal","/meu-personal","/cadastro","/login","/recuperar-senha","/alterar-senha","/auth","/parceiros","/academias","/assinar","/aceite-termos","/boas-vindas","/diagnostico","/oferta-pro","/meu-diagnostico","/termos","/privacidade","/cookies","/reembolso","/conta-suspensa","/convite-personal"];
const guideBlocked=(path:string)=>NO_GUIDE.some(p=>path===p||path.startsWith(p+"/")||path.startsWith(p+"-"));

function safeGet(store:"local"|"session",key:string){try{return (store==="local"?localStorage:sessionStorage).getItem(key);}catch{return null;}}
function safeSet(store:"local"|"session",key:string,value:string){try{(store==="local"?localStorage:sessionStorage).setItem(key,value);}catch{/* storage indisponível */}}


export default function PwaRegister(){
 const [installEvent,setInstallEvent]=useState<InstallPromptEvent|null>(null);
 const [guide,setGuide]=useState<"ios"|"android"|"inapp"|null>(null);
 const [updateReady,setUpdateReady]=useState(false);
 const reloading=useRef(false);
 const pathname=usePathname()||"/";
 const blocked=guideBlocked(pathname);

 // App instalado: marca o <html> (esconde links de "site", como "Voltar ao início") e guarda para as telas do app.
 useEffect(()=>{try{if(isStandalone())document.documentElement.classList.add("is-app");}catch{/* navegador antigo */}},[]);

 // Service worker
 useEffect(()=>{
  if(!window.isSecureContext||typeof navigator.serviceWorker==="undefined")return;
  let registration:ServiceWorkerRegistration|undefined;
  const onControllerChange=()=>{if(reloading.current){window.location.reload();}};
  navigator.serviceWorker.addEventListener("controllerchange",onControllerChange);
  const register=()=>navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"}).then(reg=>{
   registration=reg;reg.update().catch(()=>undefined);
   if(reg.waiting&&navigator.serviceWorker.controller)setUpdateReady(true);
   reg.addEventListener("updatefound",()=>{const worker=reg.installing;if(!worker)return;worker.addEventListener("statechange",()=>{if(worker.state==="installed"&&navigator.serviceWorker.controller)setUpdateReady(true);});});
   return reg;
  }).catch(error=>{console.error("VIVA service worker registration failed",error);});
  if(document.readyState==="complete")void register();else window.addEventListener("load",()=>void register(),{once:true});
  const refresh=()=>{if(document.visibilityState==="visible")registration?.update().catch(()=>undefined);};
  document.addEventListener("visibilitychange",refresh);
  return()=>{document.removeEventListener("visibilitychange",refresh);navigator.serviceWorker.removeEventListener("controllerchange",onControllerChange);};
 },[]);

 // Instruções para adicionar à tela de início: aparecem ao entrar no site (celular/tablet)
 useEffect(()=>{
  if(blocked){setGuide(null);return;}
  if(isStandalone()||safeGet("local",DONE_KEY)||safeGet("session",SESSION_KEY))return;
  const platform=detectPlatform();
  const mobile=platform!=="other"||window.matchMedia("(pointer: coarse) and (max-width: 1024px)").matches;
  if(!mobile)return;
  // Dentro do Instagram/Facebook não dá para instalar: o convite ensina a abrir no navegador.
  const timer=window.setTimeout(()=>setGuide(inAppBrowser()?"inapp":platform==="ios"?"ios":"android"),1200);
  const onPrompt=(event:Event)=>{event.preventDefault();setInstallEvent(event as InstallPromptEvent);};
  const onInstalled=()=>{safeSet("local",DONE_KEY,"1");setGuide(null);setInstallEvent(null);};
  window.addEventListener("beforeinstallprompt",onPrompt);window.addEventListener("appinstalled",onInstalled);
  return()=>{window.clearTimeout(timer);window.removeEventListener("beforeinstallprompt",onPrompt);window.removeEventListener("appinstalled",onInstalled);};
 },[blocked]);

 function closeGuide(){setGuide(null);safeSet("session",SESSION_KEY,"1");}
 function markDone(){setGuide(null);safeSet("local",DONE_KEY,"1");}
 async function install(){if(!installEvent)return;await installEvent.prompt();const choice=await installEvent.userChoice;if(choice.outcome==="accepted")markDone();setInstallEvent(null);}
 function update(){navigator.serviceWorker?.getRegistration("/").then(reg=>{if(reg?.waiting){reloading.current=true;reg.waiting.postMessage({type:"SKIP_WAITING"});}else{reg?.update().catch(()=>undefined);setUpdateReady(false);}});}

 return <>
  {updateReady&&<div role="status" className="fixed left-3 right-3 z-[10000] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-[#24103f] px-4 py-3 text-sm font-semibold text-white shadow-xl" style={{bottom:"calc(env(safe-area-inset-bottom, 0px) + 12px)"}}><span>✨ Nova versão do VIVA+ disponível</span><button className="rounded-xl bg-white px-3 py-2 font-bold text-[#6410C9]" onClick={update}>Atualizar</button></div>}
  {guide&&!blocked&&<div className="viva-install-layer" role="dialog" aria-modal="true" aria-labelledby="viva-install-title">
   <button className="viva-install-backdrop" onClick={closeGuide} aria-label="Fechar"/>
   <section className="viva-install-sheet">
    <div className="viva-install-handle"/>
    <button className="viva-install-close" onClick={closeGuide} aria-label="Fechar">×</button>
    <div className="viva-install-brand">V<span>+</span></div>
    {guide==="inapp"?<>
     <span className="viva-install-kicker">ABRA NO NAVEGADOR</span>
     <h2 id="viva-install-title">Para instalar a VIVA+, abra no navegador</h2>
     <p>O navegador do Instagram e do Facebook não instala aplicativos.</p>
     <ol className="viva-ios-steps">
      <li><em>1</em><span>Toque em <b>⋯</b> no canto da tela</span><i aria-hidden>⋯</i></li>
      <li><em>2</em><span>Toque em <b>Abrir no navegador</b> ({detectPlatform()==="ios"?"Safari":"Chrome"})</span><i aria-hidden>↗</i></li>
      <li><em>3</em><span>Lá, adicione a VIVA+ à tela inicial</span><i aria-hidden>＋</i></li>
     </ol>
    </>:guide==="ios"?<>
     <span className="viva-install-kicker">ATALHO NO SEU IPHONE</span>
     <h2 id="viva-install-title">Coloque a VIVA+ na sua Tela de Início</h2>
     <p>Abra a VIVA+ com um toque, como um aplicativo. Siga os passos no <b>Safari</b>:</p>
     <ol className="viva-ios-steps">
      <li><em>1</em><span>Toque em <b>Compartilhar</b> na barra do navegador</span><i aria-hidden>⬆︎</i></li>
      <li><em>2</em><span>Role e toque em <b>Adicionar à Tela de Início</b></span><i aria-hidden>＋</i></li>
      <li><em>3</em><span>Toque em <b>Adicionar</b> no canto superior</span><i aria-hidden>✓</i></li>
     </ol>
    </>:<>
     <span className="viva-install-kicker">ATALHO NO SEU CELULAR</span>
     <h2 id="viva-install-title">Coloque a VIVA+ na sua tela inicial</h2>
     <p>Abra a VIVA+ com um toque, como um aplicativo.</p>
     {installEvent?<button className="viva-install-primary" onClick={install}>Adicionar à tela inicial</button>:
     <ol className="viva-ios-steps">
      <li><em>1</em><span>Toque no menu <b>⋮</b> do navegador</span><i aria-hidden>⋮</i></li>
      <li><em>2</em><span>Toque em <b>Adicionar à tela inicial</b> ou <b>Instalar app</b></span><i aria-hidden>＋</i></li>
      <li><em>3</em><span>Confirme em <b>Adicionar</b></span><i aria-hidden>✓</i></li>
     </ol>}
    </>}
    <button className={installEvent&&guide==="android"?"viva-install-later":"viva-install-primary"} onClick={closeGuide}>{installEvent&&guide==="android"?"Agora não":"Entendi"}</button>
    <button className="viva-install-later" onClick={markDone}>Já adicionei, não mostrar mais</button>
   </section>
  </div>}
 </>;
}
