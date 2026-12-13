// Modelo da anamnese que o personal parceiro envia ao aluno. Usado no formulário, na validação e no painel.
export type QType = "number" | "text" | "longtext" | "yesno" | "choice" | "multi";
export type Question = { id: string; section: string; label: string; type: QType; options?: string[]; required?: boolean; unit?: string; min?: number; max?: number; hint?: string };
export type Answers = Record<string, string | string[]>;

// PAR-Q: questionário de prontidão para atividade física. Um "Sim" pede liberação médica antes de começar.
export const PARQ_IDS = ["parq1", "parq2", "parq3", "parq4", "parq5", "parq6", "parq7"];

export const SECTIONS = ["Sobre você", "Objetivo", "Saúde (PAR-Q)", "Histórico de saúde", "Hábitos", "Rotina de treino"];

export const QUESTIONS: Question[] = [
  { id: "idade", section: "Sobre você", label: "Idade", type: "number", unit: "anos", min: 10, max: 100, required: true },
  { id: "peso", section: "Sobre você", label: "Peso", type: "number", unit: "kg", min: 25, max: 300, required: true },
  { id: "altura", section: "Sobre você", label: "Altura", type: "number", unit: "cm", min: 100, max: 230, required: true },
  { id: "profissao", section: "Sobre você", label: "Profissão", type: "text", hint: "Ajuda a entender sua rotina (ex.: passa o dia sentado ou em pé)." },

  { id: "objetivo", section: "Objetivo", label: "Qual é seu principal objetivo?", type: "choice", options: ["Emagrecer", "Ganhar massa muscular", "Melhorar o condicionamento", "Saúde e qualidade de vida", "Reabilitação ou dor", "Performance no esporte"], required: true },
  { id: "objetivo_detalhe", section: "Objetivo", label: "Conte mais: o que você quer alcançar e em quanto tempo?", type: "longtext" },

  { id: "parq1", section: "Saúde (PAR-Q)", label: "Algum médico já disse que você tem um problema de coração e que só deveria fazer atividade física com supervisão de profissionais de saúde?", type: "yesno", required: true },
  { id: "parq2", section: "Saúde (PAR-Q)", label: "Você sente dor no peito quando pratica atividade física?", type: "yesno", required: true },
  { id: "parq3", section: "Saúde (PAR-Q)", label: "No último mês, você sentiu dor no peito quando não estava fazendo atividade física?", type: "yesno", required: true },
  { id: "parq4", section: "Saúde (PAR-Q)", label: "Você perde o equilíbrio por causa de tontura ou já perdeu a consciência?", type: "yesno", required: true },
  { id: "parq5", section: "Saúde (PAR-Q)", label: "Você tem algum problema nos ossos ou nas articulações que pode piorar com atividade física?", type: "yesno", required: true },
  { id: "parq6", section: "Saúde (PAR-Q)", label: "Algum médico receitou remédio para pressão arterial ou para o coração que você toma hoje?", type: "yesno", required: true },
  { id: "parq7", section: "Saúde (PAR-Q)", label: "Você sabe de algum outro motivo pelo qual não deveria fazer atividade física?", type: "yesno", required: true },

  { id: "doencas", section: "Histórico de saúde", label: "Você tem alguma destas condições?", type: "multi", options: ["Pressão alta", "Diabetes", "Colesterol alto", "Asma ou bronquite", "Problema na coluna", "Problema no joelho", "Problema no ombro", "Ansiedade ou depressão", "Nenhuma"] },
  { id: "medicamentos", section: "Histórico de saúde", label: "Usa algum medicamento? Qual?", type: "text" },
  { id: "lesoes", section: "Histórico de saúde", label: "Já teve lesão, fratura ou cirurgia? Conte qual e quando.", type: "longtext" },
  { id: "dores", section: "Histórico de saúde", label: "Sente alguma dor hoje? Onde e quando aparece?", type: "longtext" },
  { id: "gestante", section: "Histórico de saúde", label: "Está grávida ou teve bebê nos últimos 6 meses?", type: "choice", options: ["Não", "Sim", "Não se aplica"] },

  { id: "ativo", section: "Hábitos", label: "Você pratica atividade física hoje?", type: "yesno", required: true },
  { id: "ativo_qual", section: "Hábitos", label: "Se sim, qual e quantas vezes por semana?", type: "text" },
  { id: "sono", section: "Hábitos", label: "Quantas horas você dorme por noite?", type: "choice", options: ["Menos de 5", "5 a 6", "7 a 8", "Mais de 8"] },
  { id: "fuma", section: "Hábitos", label: "Você fuma?", type: "yesno" },
  { id: "alcool", section: "Hábitos", label: "Consumo de álcool", type: "choice", options: ["Não bebo", "Socialmente", "Várias vezes por semana"] },
  { id: "estresse", section: "Hábitos", label: "Seu nível de estresse no dia a dia", type: "choice", options: ["Baixo", "Médio", "Alto"] },
  { id: "alimentacao", section: "Hábitos", label: "Como você descreve sua alimentação?", type: "choice", options: ["Boa", "Regular", "Ruim", "Sigo dieta com nutricionista"] },

  { id: "dias", section: "Rotina de treino", label: "Quantos dias por semana você pode treinar?", type: "choice", options: ["1", "2", "3", "4", "5", "6"], required: true },
  { id: "tempo", section: "Rotina de treino", label: "Quanto tempo tem por treino?", type: "choice", options: ["30 min", "45 min", "1 hora", "Mais de 1 hora"], required: true },
  { id: "local", section: "Rotina de treino", label: "Onde vai treinar?", type: "multi", options: ["Academia", "Em casa", "Ao ar livre", "Condomínio", "Online"], required: true },
  { id: "preferencias", section: "Rotina de treino", label: "Exercícios que você gosta ou não gosta, e algo mais que o personal deve saber", type: "longtext" },
];

const LIMITS: Record<QType, number> = { number: 6, text: 160, longtext: 1000, yesno: 3, choice: 60, multi: 60 };

/** Valida e limpa as respostas. Perguntas extras do personal vêm como extra_0..extra_4. */
export function cleanAnswers(raw: unknown, extraCount: number): { ok: true; answers: Answers } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Respostas inválidas." };
  const src = raw as Record<string, unknown>;
  const out: Answers = {};
  const extras: Question[] = Array.from({ length: Math.min(extraCount, 5) }, (_, i) => ({ id: `extra_${i}`, section: "extra", label: "", type: "longtext" }));
  for (const q of [...QUESTIONS, ...extras]) {
    const v = src[q.id];
    if (q.type === "multi") {
      const arr = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && (q.options ?? []).includes(x)) : [];
      if (q.required && arr.length === 0) return { ok: false, error: `Responda: ${q.label}` };
      if (arr.length) out[q.id] = Array.from(new Set(arr));
      continue;
    }
    const s = typeof v === "string" ? v.trim().slice(0, LIMITS[q.type]) : "";
    if (!s) { if (q.required) return { ok: false, error: `Responda: ${q.label}` }; continue; }
    if (q.type === "number") {
      const n = Number(s.replace(",", "."));
      if (!Number.isFinite(n) || (q.min !== undefined && n < q.min) || (q.max !== undefined && n > q.max)) return { ok: false, error: `Confira: ${q.label}` };
      out[q.id] = String(Math.round(n * 10) / 10);
    } else if (q.type === "yesno") {
      if (s !== "Sim" && s !== "Não") return { ok: false, error: `Responda: ${q.label}` };
      out[q.id] = s;
    } else if (q.type === "choice") {
      if (!(q.options ?? []).includes(s)) return { ok: false, error: `Confira: ${q.label}` };
      out[q.id] = s;
    } else out[q.id] = s;
  }
  return { ok: true, answers: out };
}

/** Perguntas do PAR-Q respondidas com "Sim" (pedem liberação médica). */
export const parqAlerts = (a: Answers | null | undefined) => QUESTIONS.filter(q => PARQ_IDS.includes(q.id) && a?.[q.id] === "Sim");

/** IMC a partir de peso (kg) e altura (cm). */
export function bmi(a: Answers | null | undefined): number | null {
  const p = Number(a?.peso), h = Number(a?.altura) / 100;
  return p > 0 && h > 0 ? Math.round((p / (h * h)) * 10) / 10 : null;
}
