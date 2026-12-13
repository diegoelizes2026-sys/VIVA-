// VIVA+ IA (Etapa 9): opções e textos usados no formulário e na rota da IA. Sem dados sensíveis aqui.
import { PARQ_IDS, QUESTIONS, type Answers } from "@/lib/anamnese";

export const AI_EQUIPMENT = ["Halteres", "Barra e anilhas", "Máquinas", "Polia / cabo", "Banco", "Barra fixa", "Kettlebell", "Elástico", "Fita de suspensão", "Bola suíça", "Step", "Esteira ou bike", "Só peso do corpo"] as const;
export type AiEquipment = (typeof AI_EQUIPMENT)[number];

/** Sugestão de equipamentos conforme o local (o personal ajusta). */
export function equipmentFor(location: "academia" | "casa" | "ar_livre"): AiEquipment[] {
  if (location === "academia") return ["Halteres", "Barra e anilhas", "Máquinas", "Polia / cabo", "Banco", "Barra fixa", "Esteira ou bike"];
  if (location === "casa") return ["Halteres", "Elástico", "Só peso do corpo"];
  return ["Barra fixa", "Só peso do corpo"];
}

/**
 * Restrições tiradas da anamnese respondida (o aluno consentiu ao responder). Só o que importa para montar o treino:
 * PAR-Q com "Sim", condições, lesões, dores, gestação e preferências. Sem nome, contato ou outros dados pessoais.
 */
export function restrictionsFromAnamnese(a: Answers | null | undefined): string[] {
  if (!a) return [];
  const out: string[] = [];
  const parq = PARQ_IDS.filter(id => a[id] === "Sim").map(id => QUESTIONS.find(q => q.id === id)?.label ?? id);
  if (parq.length) out.push(`PAR-Q com "sim" (pedir liberação médica): ${parq.map(l => l.replace(/\?$/, "")).join("; ")}`);
  const cond = Array.isArray(a.doencas) ? a.doencas.filter(x => x !== "Nenhuma") : [];
  if (cond.length) out.push(`Condições: ${cond.join(", ")}`);
  for (const [id, label] of [["lesoes", "Lesões/cirurgias"], ["dores", "Dores"], ["medicamentos", "Medicamentos"], ["preferencias", "Preferências"]] as const) {
    const v = typeof a[id] === "string" ? (a[id] as string).trim() : "";
    if (v && !/^(n[aã]o|nenhum[a]?|nada|-)\.?$/i.test(v)) out.push(`${label}: ${v.slice(0, 160)}`);
  }
  if (a.gestante === "Sim") out.push("Gestante ou pós-parto recente");
  return out;
}
