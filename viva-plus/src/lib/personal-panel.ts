// Painel do Personal: tipos, datas, frequência e engajamento (usado pelo personal e pelo aluno).

export type PtStudent = { id: string; trainer_id: string; student_id: string | null; name: string; whatsapp: string | null; email: string | null; goal: string | null; level: Level | null; monthly_fee_cents: number | null; due_day: number | null; notes: string | null; status: "active" | "inactive"; invite_code: string; linked_at: string | null; created_at: string };
export type Level = "iniciante" | "intermediario" | "avancado";
export type PtRoutine = { id: string; student_link_id: string; name: string; goal: string | null; level: Level | null; starts_on: string | null; ends_on: string | null; archived: boolean; position: number; created_at: string };
export type PtWorkout = { id: string; routine_id: string; name: string; notes: string | null; position: number };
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
export const inviteUrl = (code: string) => (typeof window !== "undefined" ? window.location.origin : "https://www.vivamaiss.app.br") + "/convite-personal/" + code;

/** Valor em reais digitado ("150", "150,50", "1.200,00") para centavos. */
export function parseBrl(v: string): number | null {
  const t = v.replace(/[^\d,.]/g, "");
  if (!t) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}
