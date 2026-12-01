// Ajudantes do app instalado (PWA). Só rodam no navegador.
export type Platform = "ios" | "android" | "other";

export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const iPadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  if (/iphone|ipad|ipod/i.test(ua) || iPadOS) return "ios";
  if (/android/i.test(ua)) return "android";
  return "other";
}

/** Aberto pelo ícone da tela inicial (como app), e não numa aba do navegador. */
export function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: minimal-ui)").matches
    || ("standalone" in navigator && (navigator as Navigator & { standalone?: boolean }).standalone === true);
}

/** Navegador de dentro do Instagram, Facebook, TikTok etc.: nele não dá para instalar o app. */
export function inAppBrowser(): "instagram" | "facebook" | "outro" | null {
  const ua = navigator.userAgent;
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS|Messenger/i.test(ua)) return "facebook";
  if (/TikTok|musical_ly|BytedanceWebview|Line\/|Snapchat|Pinterest|LinkedInApp|Twitter/i.test(ua)) return "outro";
  return null;
}
