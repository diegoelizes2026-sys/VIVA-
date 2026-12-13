// Ilustrações dos exercícios (posição inicial e final), vindas do wger.de.
// Autoria: Everkinetic / wger.de — licença CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/deed.pt_BR).
// Adaptadas pela VIVA+ (fundo branco, tamanho reduzido, formato WebP); as versões adaptadas seguem a mesma licença.
// Só entram imagens de autoria conhecida e licença aberta: fotos enviadas por terceiros sem origem clara ficaram de fora.

export type ExerciseMedia = { imgs: string[]; wger: number; author: string };

export const MEDIA_LICENSE = { name: "CC BY-SA 3.0", url: "https://creativecommons.org/licenses/by-sa/3.0/deed.pt_BR" } as const;

const RAW: Record<string, ExerciseMedia> = {
  "Supino reto com barra": { wger: 73, author: "Everkinetic", imgs: ["/exercicios/supino-reto-com-barra-1.webp", "/exercicios/supino-reto-com-barra-2.webp"] },
  "Supino reto com halteres": { wger: 75, author: "Everkinetic", imgs: ["/exercicios/supino-reto-com-halteres-1.webp", "/exercicios/supino-reto-com-halteres-2.webp"] },
  "Supino com pegada fechada": { wger: 76, author: "Everkinetic", imgs: ["/exercicios/supino-com-pegada-fechada-1.webp", "/exercicios/supino-com-pegada-fechada-2.webp"] },
  "Remada curvada com barra": { wger: 83, author: "Everkinetic", imgs: ["/exercicios/remada-curvada-com-barra-1.webp", "/exercicios/remada-curvada-com-barra-2.webp"] },
  "Remada curvada supinada": { wger: 84, author: "Everkinetic", imgs: ["/exercicios/remada-curvada-supinada-1.webp", "/exercicios/remada-curvada-supinada-2.webp"] },
  "Rosca direta com barra": { wger: 91, author: "Everkinetic", imgs: ["/exercicios/rosca-direta-com-barra-1.webp", "/exercicios/rosca-direta-com-barra-2.webp"] },
  "Rosca direta com halteres": { wger: 92, author: "Everkinetic", imgs: ["/exercicios/rosca-direta-com-halteres-1.webp", "/exercicios/rosca-direta-com-halteres-2.webp"] },
  "Rosca na polia": { wger: 95, author: "Everkinetic", imgs: ["/exercicios/rosca-na-polia-1.webp", "/exercicios/rosca-na-polia-2.webp"] },
  "Crucifixo máquina (peck deck)": { wger: 135, author: "Everkinetic", imgs: ["/exercicios/crucifixo-maquina-peck-deck-1.webp", "/exercicios/crucifixo-maquina-peck-deck-2.webp"] },
  "Barra fixa supinada": { wger: 152, author: "Everkinetic", imgs: ["/exercicios/barra-fixa-supinada-1.webp", "/exercicios/barra-fixa-supinada-2.webp"] },
  "Abdominal supra": { wger: 167, author: "Everkinetic", imgs: ["/exercicios/abdominal-supra-1.webp", "/exercicios/abdominal-supra-2.webp"] },
  "Abdominal no banco inclinado": { wger: 171, author: "Everkinetic", imgs: ["/exercicios/abdominal-no-banco-inclinado-1.webp", "/exercicios/abdominal-no-banco-inclinado-2.webp"] },
  "Supino declinado": { wger: 185, author: "Everkinetic", imgs: ["/exercicios/supino-declinado-1.webp", "/exercicios/supino-declinado-2.webp"] },
  "Mergulho no banco": { wger: 197, author: "Everkinetic", imgs: ["/exercicios/mergulho-no-banco-1.webp", "/exercicios/mergulho-no-banco-2.webp"] },
  "Passada caminhando": { wger: 206, author: "Everkinetic", imgs: ["/exercicios/passada-caminhando-1.webp", "/exercicios/passada-caminhando-2.webp", "/exercicios/passada-caminhando-3.webp", "/exercicios/passada-caminhando-4.webp"] },
  "Crucifixo na polia (banco)": { wger: 237, author: "Everkinetic", imgs: ["/exercicios/crucifixo-na-polia-banco-1.webp", "/exercicios/crucifixo-na-polia-banco-2.webp"] },
  "Tríceps testa": { wger: 246, author: "Everkinetic", imgs: ["/exercicios/triceps-testa-1.webp", "/exercicios/triceps-testa-2.webp"] },
  "Agachamento frontal com barra": { wger: 257, author: "Everkinetic", imgs: ["/exercicios/agachamento-frontal-com-barra-1.webp", "/exercicios/agachamento-frontal-com-barra-2.webp"] },
  "Rosca martelo": { wger: 272, author: "Everkinetic", imgs: ["/exercicios/rosca-martelo-1.webp", "/exercicios/rosca-martelo-2.webp"] },
  "Rosca martelo na polia": { wger: 275, author: "Everkinetic", imgs: ["/exercicios/rosca-martelo-na-polia-1.webp", "/exercicios/rosca-martelo-na-polia-2.webp"] },
  "Extensão lombar no banco": { wger: 301, author: "Everkinetic", imgs: ["/exercicios/extensao-lombar-no-banco-1.webp", "/exercicios/extensao-lombar-no-banco-2.webp"] },
  "Crossover na polia": { wger: 323, author: "Everkinetic", imgs: ["/exercicios/crossover-na-polia-1.webp", "/exercicios/crossover-na-polia-2.webp"] },
  "Elevação lateral com halteres": { wger: 348, author: "Everkinetic", imgs: ["/exercicios/elevacao-lateral-com-halteres-1.webp", "/exercicios/elevacao-lateral-com-halteres-2.webp"] },
  "Mesa flexora": { wger: 365, author: "Everkinetic", imgs: ["/exercicios/mesa-flexora-1.webp", "/exercicios/mesa-flexora-2.webp"] },
  "Cadeira flexora": { wger: 366, author: "Everkinetic", imgs: ["/exercicios/cadeira-flexora-1.webp", "/exercicios/cadeira-flexora-2.webp"] },
  "Flexora em pé unilateral": { wger: 367, author: "Everkinetic", imgs: ["/exercicios/flexora-em-pe-unilateral-1.webp", "/exercicios/flexora-em-pe-unilateral-2.webp"] },
  "Hack machine": { wger: 375, author: "Everkinetic", imgs: ["/exercicios/hack-machine-1.webp", "/exercicios/hack-machine-2.webp"] },
  "Elevação de pernas deitado": { wger: 377, author: "Everkinetic", imgs: ["/exercicios/elevacao-de-pernas-deitado-1.webp", "/exercicios/elevacao-de-pernas-deitado-2.webp"] },
  "Remada baixa na polia": { wger: 394, author: "Everkinetic", imgs: ["/exercicios/remada-baixa-na-polia-1.webp", "/exercicios/remada-baixa-na-polia-2.webp"] },
  "Abdominal declinado": { wger: 427, author: "wger.de", imgs: ["/exercicios/abdominal-declinado-1.webp", "/exercicios/abdominal-declinado-2.webp"] },
  "Rosca Scott": { wger: 465, author: "Everkinetic", imgs: ["/exercicios/rosca-scott-1.webp", "/exercicios/rosca-scott-2.webp"] },
  "Levantamento terra no rack": { wger: 484, author: "Everkinetic", imgs: ["/exercicios/levantamento-terra-no-rack-1.webp", "/exercicios/levantamento-terra-no-rack-2.webp"] },
  "Remada cavalinho": { wger: 513, author: "Everkinetic", imgs: ["/exercicios/remada-cavalinho-1.webp", "/exercicios/remada-cavalinho-2.webp"] },
  "Supino inclinado com halteres": { wger: 537, author: "Everkinetic", imgs: ["/exercicios/supino-inclinado-com-halteres-1.webp", "/exercicios/supino-inclinado-com-halteres-2.webp"] },
  "Supino inclinado com barra": { wger: 538, author: "Everkinetic", imgs: ["/exercicios/supino-inclinado-com-barra-1.webp", "/exercicios/supino-inclinado-com-barra-2.webp"] },
  "Supino inclinado no Smith": { wger: 539, author: "Everkinetic", imgs: ["/exercicios/supino-inclinado-no-smith-1.webp", "/exercicios/supino-inclinado-no-smith-2.webp"] },
  "Desenvolvimento máquina": { wger: 543, author: "wger.de", imgs: ["/exercicios/desenvolvimento-maquina-1.webp", "/exercicios/desenvolvimento-maquina-2.webp"] },
  "Desenvolvimento com barra": { wger: 566, author: "Everkinetic", imgs: ["/exercicios/desenvolvimento-com-barra-1.webp", "/exercicios/desenvolvimento-com-barra-2.webp"] },
  "Desenvolvimento com halteres": { wger: 567, author: "Everkinetic", imgs: ["/exercicios/desenvolvimento-com-halteres-1.webp", "/exercicios/desenvolvimento-com-halteres-2.webp"] },
  "Encolhimento com barra": { wger: 571, author: "Everkinetic", imgs: ["/exercicios/encolhimento-com-barra-1.webp", "/exercicios/encolhimento-com-barra-2.webp"] },
  "Encolhimento com halteres": { wger: 572, author: "Everkinetic", imgs: ["/exercicios/encolhimento-com-halteres-1.webp", "/exercicios/encolhimento-com-halteres-2.webp"] },
  "Abdominal oblíquo": { wger: 576, author: "Everkinetic", imgs: ["/exercicios/abdominal-obliquo-1.webp", "/exercicios/abdominal-obliquo-2.webp"] },
  "Bom dia com barra (good morning)": { wger: 1392, author: "Everkinetic", imgs: ["/exercicios/bom-dia-com-barra-good-morning-1.webp", "/exercicios/bom-dia-com-barra-good-morning-2.webp"] },
};

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const BY_NAME = new Map(Object.entries(RAW).map(([k, v]) => [norm(k), v]));

/** Ilustrações do exercício pelo nome (ignora acentos e maiúsculas). */
export function mediaFor(name: string | null | undefined): ExerciseMedia | null {
  return name ? BY_NAME.get(norm(name)) ?? null : null;
}

export const wgerUrl = (id: number) => `https://wger.de/pt-br/exercise/${id}/view/`;
