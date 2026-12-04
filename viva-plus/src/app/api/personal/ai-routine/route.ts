import OpenAI from "openai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { blockedResponse, readRequestKey } from "@/lib/credits";
import { EXERCISES } from "@/lib/exercise-library";
import { createAdminClient } from "@/lib/supabase/admin";
import { AI_EQUIPMENT } from "@/lib/pt-ai";
export const runtime = "nodejs";

// Painel do Personal: a IA monta um RASCUNHO de rotina (treinos A, B, C… com exercícios). Nenhuma ficha é criada aqui:
// o personal revisa, ajusta e salva como rascunho; o aluno só vê quando o personal libera. Usa os créditos de IA do personal.
// Etapa 9: considera equipamentos e restrições, sugere a divisão e gera novas versões (outra opção, ajuste pedido ou próxima fase).
const DraftEx = z.object({ name: z.string().max(80), muscle: z.string().max(40).optional().default(""), sets_reps: z.string().max(30).optional().default(""), rest_seconds: z.coerce.number().min(0).max(900).optional().default(0), notes: z.string().max(200).optional().default("") });
const DraftIn = z.object({ name: z.string().max(80), split: z.string().max(300).optional().default(""), notes: z.string().max(300).optional().default(""),
  workouts: z.array(z.object({ name: z.string().max(60), exercises: z.array(DraftEx).max(14) })).min(1).max(7) });
const Body = z.object({
  goal: z.string().trim().min(2).max(80),
  level: z.enum(["iniciante", "intermediario", "avancado"]),
  days: z.coerce.number().int().min(1).max(6),
  minutes: z.coerce.number().int().min(20).max(150),
  location: z.enum(["academia", "casa", "ar_livre"]),
  focus: z.string().trim().max(300).optional().default(""),
  limitations: z.string().trim().max(600).optional().default(""),
  equipment: z.array(z.enum(AI_EQUIPMENT)).max(AI_EQUIPMENT.length).optional().default([]),
  studentId: z.string().uuid().optional(),
  mode: z.enum(["new", "version", "adjust", "evolve"]).optional().default("new"),
  previous: DraftIn.optional(),
  adjust: z.string().trim().max(300).optional().default(""),
  requestId: z.string().max(80).optional(),
});

const LOCATION: Record<string, string> = { academia: "academia completa (máquinas, barras, halteres, polias)", casa: "em casa, sem aparelhos de academia (peso do corpo, elástico, cadeira, halteres leves)", ar_livre: "ao ar livre (praça, parque: peso do corpo, corrida, barras fixas)" };
const LEVEL: Record<string, string> = { iniciante: "iniciante", intermediario: "intermediário", avancado: "avançado" };

// Saída estruturada: o app transforma direto em rotina editável.
const SCHEMA = {
  type: "object", additionalProperties: false, required: ["name", "split", "notes", "workouts"],
  properties: {
    name: { type: "string", description: "Nome curto da rotina, ex.: Hipertrofia - fase 1" },
    split: { type: "string", description: "Divisão muscular sugerida e o porquê, em uma frase. Ex.: ABC - A peito/ombro/tríceps, B costas/bíceps, C pernas; 48 h entre grupos" },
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
    if (parsed.data.mode !== "new" && !parsed.data.previous) return NextResponse.json({ error: "Gere o primeiro rascunho antes de pedir outra versão." }, { status: 400 });
    if (parsed.data.mode === "adjust" && parsed.data.adjust.length < 3) return NextResponse.json({ error: "Escreva o que a IA deve ajustar." }, { status: 400 });
    // Aluno informado: precisa ser do próprio personal (a consulta já respeita as regras de acesso do banco).
    if (parsed.data.studentId) {
      const { data: link } = await supabase.from("viva_pt_students").select("id").eq("id", parsed.data.studentId).eq("trainer_id", user.id).maybeSingle();
      if (!link) return NextResponse.json({ error: "Aluno não encontrado." }, { status: 404 });
    }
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
- Se houver limitações, evite exercícios que agravem e cite o cuidado em "notes" da rotina, recomendando avaliação profissional quando for caso de lesão ou dor.
- Se uma lista de equipamentos disponíveis for informada, use SOMENTE exercícios possíveis com esses equipamentos (ou só o peso do corpo).
- "split": explique em uma frase a divisão muscular escolhida (ex.: ABC, AB, full body, upper/lower) e por que ela combina com a frequência e o nível.`;
    const equipment = b.equipment.length ? ` Equipamentos disponíveis: ${b.equipment.join(", ")}.` : "";
    const prev = b.previous ? JSON.stringify({ name: b.previous.name, split: b.previous.split, workouts: b.previous.workouts.map(w => ({ name: w.name, exercises: w.exercises.map(e => `${e.name} ${e.sets_reps}`.trim()) })) }) : "";
    const task = b.mode === "version" ? `\nEsta é uma NOVA VERSÃO: monte uma alternativa diferente da versão anterior abaixo (outra divisão ou outra seleção de exercícios), mantendo as mesmas regras. Versão anterior: ${prev}`
      : b.mode === "adjust" ? `\nAJUSTE a versão abaixo conforme o pedido do personal, mudando só o necessário e mantendo o resto. Pedido: ${b.adjust}. Versão atual: ${prev}`
      : b.mode === "evolve" ? `\nMonte a PRÓXIMA FASE (progressão) da ficha atual do aluno abaixo: mantenha a lógica que funcionou, troque parte dos exercícios para novo estímulo e ajuste volume e intensidade ao nível. Nomeie como a fase seguinte.${b.adjust ? ` Pedido do personal: ${b.adjust}.` : ""} Ficha atual: ${prev}` : "";
    const input = `Aluno: objetivo ${b.goal}; nível ${LEVEL[b.level]}; ${b.days} treino(s) por semana; ${b.minutes} minutos por treino; local: ${LOCATION[b.location]}.${equipment}${b.focus ? ` Pedido do personal: ${b.focus}.` : ""}${b.limitations ? ` Limitações e restrições do aluno: ${b.limitations}.` : ""}${task}`;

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
      max_output_tokens: 3500,
    });
    let draft: { name: string; split?: string; notes: string; workouts: { name: string; exercises: { name: string; muscle: string; sets_reps: string; rest_seconds: number; notes: string }[] }[] } | null = null;
    try { draft = JSON.parse(response.output_text || "null"); } catch { draft = null; }
    if (!draft?.workouts?.length) {
      await supabase.rpc("viva_release_ai_reservation", { p_reservation_id: reservationId }); reservationId = null;
      return NextResponse.json({ error: "A IA não conseguiu montar agora. Nenhum crédito foi descontado." }, { status: 502 });
    }
    // Limpa e limita tudo ao que o banco aceita.
    const clean = {
      name: clip(draft.name, 80) || `${b.goal} - fase 1`, split: clip(draft.split, 300), notes: clip(draft.notes, 300),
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
    // Guarda a versão (só o personal dono lê). Falha aqui não impede o personal de usar o rascunho.
    let draftId: string | null = null;
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const params = { goal: b.goal, level: b.level, days: b.days, minutes: b.minutes, location: b.location, focus: b.focus, limitations: b.limitations, equipment: b.equipment, adjust: b.adjust };
        const { data: row } = await createAdminClient().from("viva_pt_ai_drafts").insert({ trainer_id: user.id, student_link_id: b.studentId ?? null, kind: b.mode, params, draft: clean }).select("id").single();
        draftId = row?.id ?? null;
      } catch (e) { console.error("VIVA ai routine version save", e); }
    }
    return NextResponse.json({ draft: clean, draftId, credits: Number(guard.credits_cost || 0), wallet: settled?.wallet ?? null });
  } catch (error) {
    console.error("VIVA ai routine error", error);
    if (supabase && reservationId) { try { await supabase.rpc("viva_release_ai_reservation", { p_reservation_id: reservationId }); } catch (e) { console.error("VIVA ai routine release", e); } }
    return NextResponse.json({ error: "A IA não conseguiu montar agora. Nenhum crédito foi descontado." }, { status: 500 });
  }
}
