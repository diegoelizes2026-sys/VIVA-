import OpenAI from "openai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { blockedResponse, readRequestKey } from "@/lib/credits";
import { EXERCISES } from "@/lib/exercise-library";
export const runtime = "nodejs";

// Painel do Personal: a IA monta um RASCUNHO de rotina (treinos A, B, C… com exercícios). Nada é salvo aqui:
// o personal revisa, ajusta e só então salva. Usa os créditos de IA do personal (operação "Criação de treino").
const Body = z.object({
  goal: z.string().trim().min(2).max(80),
  level: z.enum(["iniciante", "intermediario", "avancado"]),
  days: z.coerce.number().int().min(1).max(6),
  minutes: z.coerce.number().int().min(20).max(150),
  location: z.enum(["academia", "casa", "ar_livre"]),
  focus: z.string().trim().max(300).optional().default(""),
  limitations: z.string().trim().max(300).optional().default(""),
  requestId: z.string().max(80).optional(),
});

const LOCATION: Record<string, string> = { academia: "academia completa (máquinas, barras, halteres, polias)", casa: "em casa, sem aparelhos de academia (peso do corpo, elástico, cadeira, halteres leves)", ar_livre: "ao ar livre (praça, parque: peso do corpo, corrida, barras fixas)" };
const LEVEL: Record<string, string> = { iniciante: "iniciante", intermediario: "intermediário", avancado: "avançado" };

// Saída estruturada: o app transforma direto em rotina editável.
const SCHEMA = {
  type: "object", additionalProperties: false, required: ["name", "notes", "workouts"],
  properties: {
    name: { type: "string", description: "Nome curto da rotina, ex.: Hipertrofia - fase 1" },
    notes: { type: "string", description: "Uma ou duas frases para o personal: lógica da divisão e progressão sugerida" },
    workouts: { type: "array", items: {
      type: "object", additionalProperties: false, required: ["name", "exercises"],
      properties: {
        name: { type: "string", description: "Ex.: Treino A - Peito e tríceps" },
        exercises: { type: "array", items: {
          type: "object", additionalProperties: false, required: ["name", "muscle", "sets_reps", "rest_seconds", "notes"],
          properties: {
            name: { type: "string" }, muscle: { type: "string" },
            sets_reps: { type: "string", description: "Formato 4x10, 3x12, 3x8-12, 4x30s ou 1x20 min" },
            rest_seconds: { type: "integer" }, notes: { type: "string", description: "Dica curta de execução ou vazio" },
          },
        } },
      },
    } },
  },
} as const;

const normalizeModelId = (v: string) => v.trim().toLowerCase().replace(/-\d{4}-\d{2}-\d{2}$/, "").trim();
const clip = (s: unknown, n: number) => String(s ?? "").trim().slice(0, n);

export async function POST(request: Request) {
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null; let reservationId: string | null = null;
  try {
    supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });
    const { data: isTrainer } = await supabase.rpc("viva_is_trainer");
    if (!isTrainer) return NextResponse.json({ error: "Disponível para personal com o Painel do Personal ativo." }, { status: 403 });
    const parsed = Body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Confira objetivo, nível, dias e tempo do treino." }, { status: 400 });
    if (!process.env.OPENAI_API_KEY) return NextResponse.json({ error: "A IA está temporariamente indisponível." }, { status: 503 });
    const b = parsed.data;

    const library = [...new Set(EXERCISES.filter(e => b.location !== "casa" || ["Em casa", "Elástico", "Funcional", "Mobilidade", "Alongamento", "Aeróbico"].includes(e.category)).map(e => e.name))].join("; ");
    const instructions = `Você ajuda um PERSONAL TRAINER (profissional com CREF) a montar o rascunho de uma rotina de treino para um aluno. O personal vai revisar e ajustar antes de entregar; escreva para ele, em português do Brasil, de forma técnica e objetiva.
Regras:
- Monte exatamente ${b.days} treino(s), nomeados "Treino A", "Treino B"… seguidos do foco (ex.: "Treino A - Peito e tríceps"). Divisão coerente com ${b.days} treino(s) por semana e o nível.
- Cada treino deve caber em cerca de ${b.minutes} minutos: em geral 4 a 8 exercícios, incluindo aquecimento ou aeróbico quando fizer sentido.
- Prefira nomes EXATOS desta lista de exercícios (o app tem vídeo e grupo muscular para eles); use outro nome só se for necessário: ${library}.
- "muscle" deve ser um destes: Peito, Costas, Ombros, Bíceps, Tríceps, Antebraço, Quadríceps, Posterior, Glúteos, Panturrilha, Adutores, Abdômen, Lombar, Corpo todo, Cardio.
- "sets_reps" no formato 4x10, 3x12, 3x8-12, 4x30s ou 1x20 min. "rest_seconds" entre 0 e 180 (aeróbico contínuo: 0).
- "notes": dica curta de execução (até 100 caracteres) ou texto vazio.
- Não inclua carga (cada aluno tem a sua). Não prescreva dieta, suplemento ou medicamento.
- Se houver limitações, evite exercícios que agravem e cite o cuidado em "notes" da rotina, recomendando avaliação profissional quando for caso de lesão ou dor.`;
    const input = `Aluno: objetivo ${b.goal}; nível ${LEVEL[b.level]}; ${b.days} treino(s) por semana; ${b.minutes} minutos por treino; local: ${LOCATION[b.location]}.${b.focus ? ` Pedido do personal: ${b.focus}.` : ""}${b.limitations ? ` Limitações do aluno: ${b.limitations}.` : ""}`;

    const estimatedInputTokens = Math.ceil((instructions.length + input.length) / 4);
    const { data: guard, error: guardError } = await supabase.rpc("viva_reserve_ai_credits", { p_feature: "chat", p_estimated_input_tokens: estimatedInputTokens, p_prefer_cheap: false, p_operation: "workout_creation", p_request_key: readRequestKey(b.requestId) });
    if (guardError) { console.error("VIVA ai routine reservation", guardError); return NextResponse.json({ error: "Não foi possível validar seus créditos. Tente novamente." }, { status: 503 }); }
    if (!guard?.allowed) {
      if (guard?.reason === "duplicate") return NextResponse.json({ error: "Esse pedido já foi feito. Gere de novo para outra versão." }, { status: 409 });
      const blocked = blockedResponse(guard, "Personal"); return NextResponse.json(blocked.body, { status: blocked.status });
    }
    reservationId = guard.reservation_id;
    const modelKey = String(guard.model_key || "cheap"); const configuredModel = process.env[modelKey === "balanced" ? "OPENAI_MODEL_BALANCED" : "OPENAI_MODEL_CHEAP"] || "";
    if (!normalizeModelId(configuredModel) || normalizeModelId(configuredModel) !== normalizeModelId(String(guard.model_id || ""))) {
      console.error("VIVA ai routine model/pricing mismatch", { configuredModel, priced: guard.model_id });
      await supabase.rpc("viva_release_ai_reservation", { p_reservation_id: reservationId }); reservationId = null;
      return NextResponse.json({ error: "A IA está em manutenção rápida. Tente novamente em instantes." }, { status: 503 });
    }

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: configuredModel.trim(), instructions, input,
      text: { format: { type: "json_schema", name: "rotina_de_treino", schema: SCHEMA as unknown as Record<string, unknown>, strict: true } },
      max_output_tokens: 3000,
    });
    let draft: { name: string; notes: string; workouts: { name: string; exercises: { name: string; muscle: string; sets_reps: string; rest_seconds: number; notes: string }[] }[] } | null = null;
    try { draft = JSON.parse(response.output_text || "null"); } catch { draft = null; }
    if (!draft?.workouts?.length) {
      await supabase.rpc("viva_release_ai_reservation", { p_reservation_id: reservationId }); reservationId = null;
      return NextResponse.json({ error: "A IA não conseguiu montar agora. Nenhum crédito foi descontado." }, { status: 502 });
    }
    // Limpa e limita tudo ao que o banco aceita.
    const clean = {
      name: clip(draft.name, 80) || `${b.goal} - fase 1`, notes: clip(draft.notes, 300),
      workouts: draft.workouts.slice(0, 7).map((w, i) => ({
        name: clip(w.name, 60) || `Treino ${"ABCDEFG"[i]}`,
        exercises: (w.exercises || []).slice(0, 12).filter(e => clip(e.name, 80)).map(e => ({
          name: clip(e.name, 80), muscle: clip(e.muscle, 40), sets_reps: clip(e.sets_reps, 30),
          rest_seconds: Math.max(0, Math.min(900, Math.round(Number(e.rest_seconds) || 0))), notes: clip(e.notes, 200),
        })),
      })).filter(w => w.exercises.length),
    };
    const tokensIn = response.usage?.input_tokens ?? 0; const tokensOut = response.usage?.output_tokens ?? 0;
    const costUsd = (tokensIn * Number(guard.input_usd_per_million) + tokensOut * Number(guard.output_usd_per_million)) / 1_000_000; const costBrl = costUsd * Number(guard.usd_brl_rate || 6.5) * 1.25;
    const { data: settled, error: settleError } = await supabase.rpc("viva_settle_ai_usage", { p_reservation_id: reservationId, p_model: configuredModel, p_tokens_in: tokensIn, p_tokens_out: tokensOut, p_cost_usd: costUsd, p_cost_brl: costBrl, p_response_text: JSON.stringify(clean).slice(0, 4000) });
    if (settleError) {
      console.error("VIVA ai routine settlement", settleError);
      await supabase.rpc("viva_release_ai_reservation", { p_reservation_id: reservationId }); reservationId = null;
      return NextResponse.json({ error: "Não foi possível registrar o consumo. Tente novamente." }, { status: 503 });
    }
    reservationId = null;
    return NextResponse.json({ draft: clean, credits: Number(guard.credits_cost || 0), wallet: settled?.wallet ?? null });
  } catch (error) {
    console.error("VIVA ai routine error", error);
    if (supabase && reservationId) { try { await supabase.rpc("viva_release_ai_reservation", { p_reservation_id: reservationId }); } catch (e) { console.error("VIVA ai routine release", e); } }
    return NextResponse.json({ error: "A IA não conseguiu montar agora. Nenhum crédito foi descontado." }, { status: 500 });
  }
}
