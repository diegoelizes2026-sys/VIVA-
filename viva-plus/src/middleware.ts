import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";

export async function middleware(request: NextRequest) {
  // Endereço antigo da Vercel: as telas vão para o domínio oficial (www.vivamaiss.app.br).
  // APIs (pagamento, webhooks, cron) e o retorno do login continuam respondendo aqui.
  const host = (request.headers.get("host") || "").toLowerCase();
  const path0 = request.nextUrl.pathname;
  if (host === "viva-plus-fundacao-mvp-1.vercel.app" && request.method === "GET" && !path0.startsWith("/api/") && !path0.startsWith("/auth/") && !path0.startsWith("/_next/")) {
    const target = new URL(request.nextUrl.pathname + request.nextUrl.search, "https://www.vivamaiss.app.br");
    return NextResponse.redirect(target, 308);
  }
  let response = NextResponse.next({ request });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return response;
  let user = null;
  const pathname = request.nextUrl.pathname;
  try {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    const { data, error } = await supabase.auth.getUser();
    if (error && error.message !== "Auth session missing!") console.error("[VIVA+] Falha ao validar sessão:", error.message);
    user = data.user;
    if (user && pathname !== "/conta-suspensa" && !pathname.startsWith("/_next")) {
      const { data: profile } = await supabase.from("viva_profiles").select("account_status,terms_of_use_version,privacy_policy_version,terms_accepted_at").eq("id", user.id).maybeSingle();
      if (profile?.account_status === "suspended") {
        if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Sua conta está suspensa. Fale com o suporte." }, { status: 403 });
        return NextResponse.redirect(new URL("/conta-suspensa", request.url));
      }
      const termsExempt = ["/aceite-termos", "/termos", "/privacidade", "/cookies", "/reembolso", "/api/auth/terms", "/auth/callback", "/api/email/unsubscribe", "/auth/confirm", "/alterar-senha", "/api/auth/reset-request", "/anamnese", "/api/anamnese"];
      // Versão atual dos documentos: quando eles mudam, todos aceitam de novo.
      const accepted = Boolean(profile?.terms_accepted_at && profile?.terms_of_use_version === TERMS_VERSION && profile?.privacy_policy_version === PRIVACY_VERSION);
      if (!accepted && !termsExempt.some(path => pathname === path || pathname.startsWith(path + "/"))) {
        if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Aceite os Termos de Uso e a Política de Privacidade para continuar." }, { status: 403 });
        return NextResponse.redirect(new URL("/aceite-termos", request.url));
      }
    }
  } catch (error) { console.error("[VIVA+] Erro no middleware de autenticação:", error); }

  const protectedPaths = ["/meu-dia", "/agenda", "/financas", "/economizar", "/assistente", "/perfil", "/admin", "/personal", "/meus-treinos", "/meu-personal"];
  const isProtectedPath = protectedPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (!user && isProtectedPath) {
    const target = request.nextUrl.clone(); target.pathname = "/login"; target.searchParams.set("next", pathname);
    return NextResponse.redirect(target);
  }
  // Já tem conta e veio do Diagnóstico da Vida: pula o cadastro e vai direto para a oferta do Pro.
  if (user && pathname === "/cadastro" && request.nextUrl.searchParams.get("origem") === "pro1990") return NextResponse.redirect(new URL("/oferta-pro", request.url));
  if (user && ["/login", "/cadastro"].includes(pathname)) return NextResponse.redirect(new URL("/meu-dia", request.url));
  return response;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest).*)" ] };
