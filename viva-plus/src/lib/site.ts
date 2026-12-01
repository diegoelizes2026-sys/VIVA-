// Endereço oficial do site. Links que a pessoa compartilha (convite do personal, indicação, app) usam sempre este,
// mesmo quando o app foi aberto pelo endereço da Vercel.
export const PUBLIC_SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.vivamaiss.app.br").replace(/\/+$/, "");
