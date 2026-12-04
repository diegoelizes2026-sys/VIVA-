import { PUBLIC_SITE } from "@/lib/site";
// Painel do Personal: tipos, datas, frequência e engajamento (usado pelo personal e pelo aluno).

export type PtStudent = { id: string; trainer_id: string; student_id: string | null; name: string; whatsapp: string | null; email: string | null; goal: string | null; level: Level | null; monthly_fee_cents: number | null; due_day: number | null; notes: string | null; status: "active" | "inactive"; invite_code: string; linked_at: string | null; created_at: string; pending_student_id: string | null; requested_at: string | null; request_name: string | null; request_email: string | null; origin: "invite" | "link"; photo_path: string | null; is_demo?: boolean;
  sex?: "feminino" | "masculino" | "outro" | null; birth_date?: string | null; height_cm?: number | null; weekly_days?: number | null; health_notes?: string | null; start_on?: string | null; experimental_until?: string | null; health_consent_at?: string | null; health_consent_by?: "aluno" | "personal" | null; weekly_checkin?: boolean };
export type Level = "iniciante" | "intermediario" | "avancado";
export type PtRoutine = { id: string; student_link_id: string; name: string; goal: string | null; level: Level | null; starts_on: string | null; ends_on: string | null; archived: boolean; position: number; created_at: string; draft?: boolean; published_at?: string | null };
export type PtWorkout = { id: string; routine_id: string; name: string; notes: string | null; position: number; weekdays?: number[] | null };
export type PtExercise = { id: string; workout_id: string; name: string; muscle: string | null; sets_reps: string | null; load: string | null; rest_seconds: number | null; notes: string | null; position: number };
export type PtCheckin = { id: string; student_link_id: string; workout_id: string | null; workout_name: string | null; done_on: string; source: "aluno" | "personal" };
export type PtPayment = { id: string; student_link_id: string; description: string | null; amount_cents: number; due_on: string; paid_on: string | null };

export const LEVELS: { id: Level; label: string }[] = [
  { id: "iniciante", label: "Iniciante" },
  { id: "intermediario", label: "Intermediário" },
  { id: "avancado", label: "Avançado" },
];
export const levelLabel = (l: Level | null) => LEVELS.find(x => x.id === l)?.label ?? "";

// Datas sempre no fuso de Fortaleza (o mesmo do banco).
export function todayISO() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Fortaleza" }); }
export function addDays(iso: string, n: number) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function daysBetween(a: string, b: string) { return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000); }
/** Segunda-feira da semana da data. */
export function weekStart(iso: string) { const d = new Date(iso + "T12:00:00Z"); const wd = (d.getUTCDay() + 6) % 7; return addDays(iso, -wd); }
export const fmtDate = (iso: string | null) => (iso ? new Date(iso + "T12:00:00Z").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }) : "");
export const brlCents = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const WEEK_SHORT = ["S", "T", "Q", "Q", "S", "S", "D"];

export type DayState = "done" | "missed" | "today" | "future";
/** Semana atual (segunda a domingo) com o que o aluno treinou. */
export function weekStrip(days: Set<string>, today = todayISO()): { iso: string; state: DayState }[] {
  const start = weekStart(today);
  return Array.from({ length: 7 }, (_, i) => {
    const iso = addDays(start, i);
    const state: DayState = days.has(iso) ? "done" : iso === today ? "today" : iso > today ? "future" : "missed";
    return { iso, state };
  });
}

export type Engagement = { lastDaysAgo: number | null; perWeek: number; monthDays: number; label: "Engajado" | "Oscilando" | "Em risco" | "Sem treinos"; tone: "ok" | "warn" | "bad" | "none" };
/** Engajamento: último treino, média por semana (últimas 4 semanas) e dias treinados no mês. */
export function engagement(checkins: { done_on: string }[], today = todayISO()): Engagement {
  const days = new Set(checkins.map(c => c.done_on));
  if (!days.size) return { lastDaysAgo: null, perWeek: 0, monthDays: 0, label: "Sem treinos", tone: "none" };
  const last = [...days].sort().at(-1)!;
  const lastDaysAgo = Math.max(0, daysBetween(last, today));
  // Média das últimas 4 semanas; aluno novo conta só desde o primeiro treino (no mínimo 1 semana).
  const firstDay = [...days].sort()[0];
  const weeks = Math.min(4, Math.max(1, Math.ceil((daysBetween(firstDay, today) + 1) / 7)));
  const from = addDays(today, -(weeks * 7 - 1));
  const recent = [...days].filter(d => d >= from && d <= today).length;
  const perWeek = Math.round((recent / weeks) * 100) / 100;
  const month = today.slice(0, 7);
  const monthDays = [...days].filter(d => d.startsWith(month)).length;
  const label = lastDaysAgo > 7 || perWeek < 1 ? "Em risco" : perWeek >= 3 && lastDaysAgo <= 3 ? "Engajado" : "Oscilando";
  return { lastDaysAgo, perWeek, monthDays, label, tone: label === "Engajado" ? "ok" : label === "Oscilando" ? "warn" : "bad" };
}
export const agoLabel = (n: number | null) => (n == null ? "Nunca treinou" : n === 0 ? "Hoje" : n === 1 ? "Ontem" : `${n} dias`);

/** Quantas séries há em "4x10", "3x12", "4/10", "3x8-12", "15" (= 1 série) ou "4 séries". */
export function countSets(s: string | null): number {
  if (!s) return 0;
  const t = s.toLowerCase().replace(/\s/g, "");
  const m = t.match(/^(\d{1,2})[x/×]/) || t.match(/^(\d{1,2})s[ée]ries?/);
  if (m) return Number(m[1]);
  if (/^\d{1,3}(-\d{1,3})*$/.test(t)) return t.split("-").length > 1 ? t.split("-").length : 1;
  return 0;
}
export const restLabel = (s: number | null) => (s == null ? "" : s >= 60 && s % 60 === 0 ? `${s / 60} min` : `${s}s`);

/** Link do WhatsApp (número salvo com DDI 55). */
export const waLink = (wa: string | null, text = "") => (wa ? `https://wa.me/${wa}${text ? "?text=" + encodeURIComponent(text) : ""}` : "");
/** Normaliza o WhatsApp digitado: só números, com 55 na frente. */
export function normalizeWhatsapp(v: string): string | null {
  const d = v.replace(/\D/g, "");
  if (!d) return null;
  const full = d.length === 10 || d.length === 11 ? "55" + d : d;
  return /^\d{12,13}$/.test(full) ? full : "invalid";
}
export const inviteUrl = (code: string) => PUBLIC_SITE + "/convite-personal/" + code;

/** Valor em reais digitado ("150", "150,50", "1.200,00") para centavos. */
export function parseBrl(v: string): number | null {
  const t = v.replace(/[^\d,.]/g, "");
  if (!t) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}

// ---- Vídeos, avaliações e feedback ----
export type PtVideo = { id: string; trainer_id: string; exercise_key: string; title: string; storage_path: string | null; external_url: string | null; updated_at: string };
export type PtAssessment = { id: string; student_link_id: string; assessed_on: string; weight_kg: number | null; height_cm: number | null; body_fat_pct: number | null; muscle_kg: number | null; chest_cm: number | null; waist_cm: number | null; abdomen_cm: number | null; hip_cm: number | null; arm_cm: number | null; thigh_cm: number | null; calf_cm: number | null; resting_hr: number | null; notes: string | null ; posture?: string[] | null; posture_notes?: string | null };
export type Feeling = "facil" | "ideal" | "dificil";
export type PtFeedback = PtCheckin & { feeling: Feeling | null; pain: boolean; comment: string | null; feedback_at: string | null; reply: string | null; replied_at: string | null };

/** Chave do vídeo: o mesmo exercício (pelo nome) usa o mesmo vídeo em todos os alunos. */
export const videoKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 80);
export const VIDEO_MAX_MB = 50;
/** YouTube (watch, youtu.be, shorts) vira link de incorporação; outros links abrem fora. */
export function youtubeEmbed(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

export const FEELINGS: { id: Feeling; label: string; emoji: string }[] = [
  { id: "facil", label: "Fácil", emoji: "😌" },
  { id: "ideal", label: "Na medida", emoji: "💪" },
  { id: "dificil", label: "Difícil", emoji: "🥵" },
];
export const feelingLabel = (f: Feeling | null) => { const x = FEELINGS.find(y => y.id === f); return x ? `${x.emoji} ${x.label}` : ""; };

/** Campos da avaliação física (rótulo, unidade). */
// better: qual direção é boa (sem "better" = depende do objetivo, mostra a variação sem cor).
export const ASSESSMENT_FIELDS: { key: keyof PtAssessment; label: string; unit: string; better?: "lower" | "higher" }[] = [
  { key: "weight_kg", label: "Peso", unit: "kg" },
  { key: "height_cm", label: "Altura", unit: "cm" },
  { key: "body_fat_pct", label: "Gordura corporal", unit: "%", better: "lower" },
  { key: "muscle_kg", label: "Massa muscular", unit: "kg", better: "higher" },
  { key: "chest_cm", label: "Peitoral", unit: "cm" },
  { key: "waist_cm", label: "Cintura", unit: "cm", better: "lower" },
  { key: "abdomen_cm", label: "Abdômen", unit: "cm", better: "lower" },
  { key: "hip_cm", label: "Quadril", unit: "cm" },
  { key: "arm_cm", label: "Braço", unit: "cm" },
  { key: "thigh_cm", label: "Coxa", unit: "cm" },
  { key: "calf_cm", label: "Panturrilha", unit: "cm" },
  { key: "resting_hr", label: "FC de repouso", unit: "bpm", better: "lower" },
];
export function bmi(a: Pick<PtAssessment, "weight_kg" | "height_cm">): number | null {
  if (!a.weight_kg || !a.height_cm) return null;
  const h = Number(a.height_cm) / 100; return Math.round((Number(a.weight_kg) / (h * h)) * 10) / 10;
}
export const num = (v: number | null) => (v == null ? "" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 }));

// ---- Evolução de cargas ----
export type PtLoadLog = { id: string; student_link_id: string; exercise_id: string | null; exercise_key: string; exercise_name: string; load_kg: number; reps: number | null; done_on: string; source: "aluno" | "personal" };

// Etapa 2 — situação do aluno. "Inadimplente" é calculado (mensalidade vencida e não paga), nunca guardado.
export type StudentSituation = { id: "inactive" | "late" | "experimental" | "experimental_over" | "active"; label: string; tone: "ok" | "warn" | "bad" | "none" };
export function studentSituation(s: Pick<PtStudent, "status" | "experimental_until">, lateCount: number, today = todayISO()): StudentSituation {
  if (s.status === "inactive") return { id: "inactive", label: "Inativo", tone: "none" };
  if (lateCount > 0) return { id: "late", label: "Inadimplente", tone: "bad" };
  if (s.experimental_until) return s.experimental_until >= today
    ? { id: "experimental", label: `Experimental até ${fmtDate(s.experimental_until).slice(0, 5)}`, tone: "warn" }
    : { id: "experimental_over", label: "Experimental encerrado", tone: "warn" };
  return { id: "active", label: "Ativo", tone: "ok" };
}
/** Tempo de acompanhamento desde o início (ou desde o cadastro). */
export function followTime(s: Pick<PtStudent, "start_on" | "created_at">, today = todayISO()): string {
  const start = s.start_on || s.created_at?.slice(0, 10);
  if (!start || start > today) return "";
  const days = daysBetween(start, today);
  if (days < 1) return "Começou hoje";
  if (days < 31) return `${days} ${days === 1 ? "dia" : "dias"} de acompanhamento`;
  const months = Math.floor(days / 30.44);
  if (months < 12) return `${months} ${months === 1 ? "mês" : "meses"} de acompanhamento`;
  const y = Math.floor(months / 12), m = months % 12;
  return `${y} ${y === 1 ? "ano" : "anos"}${m ? ` e ${m} ${m === 1 ? "mês" : "meses"}` : ""} de acompanhamento`;
}

// Etapa 3 — dias da semana de cada treino (1 = segunda ... 7 = domingo).
export const WEEKDAYS = [[1, "S", "Segunda"], [2, "T", "Terça"], [3, "Q", "Quarta"], [4, "Q", "Quinta"], [5, "S", "Sexta"], [6, "S", "Sábado"], [7, "D", "Domingo"]] as const;
export const weekdaysLabel = (d?: number[] | null) => (d?.length ? [...d].sort().map(n => WEEKDAYS[n - 1][2].slice(0, 3)).join(", ") : "");

// Etapa 5 — avaliação postural (desvios mais comuns observados na avaliação).
export const POSTURE: { id: string; label: string; view: "Frente" | "Lado" | "Costas" }[] = [
  { id: "cabeca_anteriorizada", label: "Cabeça anteriorizada", view: "Lado" },
  { id: "ombros_protusos", label: "Ombros protusos", view: "Lado" },
  { id: "hipercifose", label: "Hipercifose torácica", view: "Lado" },
  { id: "hiperlordose", label: "Hiperlordose lombar", view: "Lado" },
  { id: "retificacao_lombar", label: "Retificação lombar", view: "Lado" },
  { id: "joelho_hiperestendido", label: "Joelho hiperestendido", view: "Lado" },
  { id: "ombros_desnivelados", label: "Ombros desnivelados", view: "Frente" },
  { id: "pelve_desnivelada", label: "Pelve desnivelada", view: "Frente" },
  { id: "joelho_valgo", label: "Joelho valgo", view: "Frente" },
  { id: "joelho_varo", label: "Joelho varo", view: "Frente" },
  { id: "escoliose", label: "Escoliose (sinais)", view: "Costas" },
  { id: "pe_plano", label: "Pé plano", view: "Costas" },
  { id: "pe_cavo", label: "Pé cavo", view: "Costas" },
];
export const postureLabel = (id: string) => POSTURE.find(p => p.id === id)?.label ?? id;
