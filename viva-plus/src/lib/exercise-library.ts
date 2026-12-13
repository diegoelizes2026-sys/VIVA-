// Biblioteca de exercícios do Painel do Personal (o personal também pode digitar qualquer outro).
export type LibCategory = "Musculação" | "Aeróbico" | "Funcional" | "Alongamento" | "Em casa" | "Mobilidade" | "Elástico";
export type LibExercise = { name: string; muscle: string; category: LibCategory; sets: string; rest: number };

export const MUSCLES = ["Peito", "Costas", "Ombros", "Bíceps", "Tríceps", "Antebraço", "Quadríceps", "Posterior", "Glúteos", "Panturrilha", "Adutores", "Abdômen", "Lombar", "Corpo todo", "Cardio"] as const;
export const CATEGORIES: LibCategory[] = ["Musculação", "Aeróbico", "Funcional", "Alongamento", "Em casa", "Mobilidade", "Elástico"];

const M = (name: string, muscle: string, sets = "3x12", rest = 60): LibExercise => ({ name, muscle, category: "Musculação", sets, rest });
const C = (category: LibCategory, name: string, muscle: string, sets: string, rest: number): LibExercise => ({ name, muscle, category, sets, rest });

export const EXERCISES: LibExercise[] = [
  // Peito
  M("Supino reto com barra", "Peito", "4x10", 90), M("Supino reto com halteres", "Peito", "4x10", 90), M("Supino inclinado com barra", "Peito", "4x10", 90),
  M("Supino inclinado com halteres", "Peito", "3x12", 75), M("Supino declinado", "Peito", "3x12", 75), M("Supino máquina", "Peito"),
  M("Crucifixo com halteres", "Peito"), M("Crucifixo máquina (peck deck)", "Peito"), M("Crossover na polia", "Peito", "3x15", 45), M("Flexão de braço", "Peito", "3x15", 45),
  // Costas
  M("Puxada frente na polia", "Costas", "4x10", 75), M("Puxada com triângulo", "Costas"), M("Barra fixa", "Costas", "4x8", 90),
  M("Remada curvada com barra", "Costas", "4x10", 90), M("Remada unilateral com halter (serrote)", "Costas"), M("Remada baixa na polia", "Costas"),
  M("Remada cavalinho", "Costas", "4x10", 90), M("Remada máquina", "Costas"), M("Pulldown na polia", "Costas", "3x15", 45), M("Levantamento terra", "Costas", "4x8", 120),
  // Ombros
  M("Desenvolvimento com halteres", "Ombros", "4x10", 75), M("Desenvolvimento máquina", "Ombros"), M("Desenvolvimento com barra", "Ombros", "4x10", 90),
  M("Elevação lateral com halteres", "Ombros", "3x15", 45), M("Elevação lateral na polia", "Ombros", "3x15", 45), M("Elevação frontal", "Ombros"),
  M("Crucifixo invertido", "Ombros", "3x15", 45), M("Face pull na polia", "Ombros", "3x15", 45), M("Encolhimento com halteres", "Ombros", "3x15", 45),
  // Braços
  M("Rosca direta com barra", "Bíceps"), M("Rosca alternada com halteres", "Bíceps"), M("Rosca martelo", "Bíceps"), M("Rosca Scott", "Bíceps"),
  M("Rosca concentrada", "Bíceps"), M("Rosca na polia", "Bíceps"), M("Tríceps na polia (corda)", "Tríceps"), M("Tríceps na polia (barra)", "Tríceps"),
  M("Tríceps testa", "Tríceps"), M("Tríceps francês", "Tríceps"), M("Mergulho no banco", "Tríceps", "3x12", 45), M("Tríceps coice", "Tríceps"),
  M("Rosca de punho", "Antebraço", "3x15", 45),
  // Pernas
  M("Agachamento livre", "Quadríceps", "4x10", 120), M("Agachamento no Smith", "Quadríceps", "4x10", 90), M("Agachamento búlgaro com halteres", "Quadríceps", "3x10", 75),
  M("Agachamento sumô com halter", "Adutores", "3x12", 75), M("Agachamento isométrico na parede", "Quadríceps", "3x40s", 45), M("Leg press 45°", "Quadríceps", "4x12", 90),
  M("Leg press unilateral", "Quadríceps", "3x12", 75), M("Hack machine", "Quadríceps", "4x10", 90), M("Cadeira extensora", "Quadríceps", "3x15", 60),
  M("Cadeira extensora unilateral", "Quadríceps", "3x12", 45), M("Afundo com halteres", "Quadríceps", "3x12", 60), M("Passada caminhando", "Quadríceps", "3x20", 60),
  M("Mesa flexora", "Posterior"), M("Cadeira flexora", "Posterior"), M("Flexora em pé unilateral", "Posterior"), M("Stiff com barra", "Posterior", "4x10", 90),
  M("Levantamento terra romeno com halteres", "Posterior", "3x10", 75), M("Elevação pélvica com barra", "Glúteos", "4x10", 90), M("Glúteo na polia (coice)", "Glúteos", "3x15", 45),
  M("Abdução de quadril na máquina", "Glúteos", "3x15", 45), M("Adução de quadril na máquina", "Adutores", "3x15", 45), M("Ponte de glúteo", "Glúteos", "3x15", 45),
  M("Panturrilha em pé", "Panturrilha", "4x15", 45), M("Panturrilha sentado", "Panturrilha", "4x15", 45), M("Panturrilha no leg press", "Panturrilha", "4x15", 45),
  // Abdômen e lombar
  M("Abdominal supra", "Abdômen", "3x20", 30), M("Abdominal infra", "Abdômen", "3x15", 30), M("Abdominal canivete", "Abdômen", "3x15", 30), M("Abdominal na máquina", "Abdômen", "3x15", 45),
  M("Prancha", "Abdômen", "3x40s", 30), M("Prancha lateral", "Abdômen", "3x30s", 30), M("Abdominal bicicleta", "Abdômen", "3x20", 30), M("Elevação de pernas na barra", "Abdômen", "3x12", 45),
  M("Extensão lombar no banco", "Lombar", "3x15", 45), M("Superman", "Lombar", "3x15", 30),
  // Com ilustração (wger.de / Everkinetic)
  M("Supino com pegada fechada", "Tríceps", "3x10", 75), M("Supino inclinado no Smith", "Peito", "4x10", 90), M("Crucifixo na polia (banco)", "Peito"),
  M("Remada curvada supinada", "Costas", "4x10", 90), M("Barra fixa supinada", "Costas", "4x8", 90), M("Levantamento terra no rack", "Costas", "4x6", 120),
  M("Encolhimento com barra", "Ombros", "3x15", 45), M("Rosca direta com halteres", "Bíceps"), M("Rosca martelo na polia", "Bíceps"),
  M("Agachamento frontal com barra", "Quadríceps", "4x8", 120), M("Bom dia com barra (good morning)", "Posterior", "3x10", 90),
  M("Abdominal no banco inclinado", "Abdômen", "3x15", 45), M("Abdominal declinado", "Abdômen", "3x15", 45), M("Elevação de pernas deitado", "Abdômen", "3x15", 30),
  M("Abdominal oblíquo", "Abdômen", "3x20", 30),
  // Aeróbico
  C("Aeróbico", "Esteira caminhada", "Cardio", "1x20 min", 0), C("Aeróbico", "Esteira corrida", "Cardio", "1x20 min", 0), C("Aeróbico", "Esteira trote", "Cardio", "1x15 min", 0),
  C("Aeróbico", "Esteira intervalado (HIIT)", "Cardio", "10x30s", 60), C("Aeróbico", "Bicicleta ergométrica", "Cardio", "1x20 min", 0), C("Aeróbico", "Elíptico (transport)", "Cardio", "1x20 min", 0),
  C("Aeróbico", "Escada (simulador)", "Cardio", "1x15 min", 0), C("Aeróbico", "Remo ergômetro", "Cardio", "1x10 min", 0), C("Aeróbico", "Pular corda", "Cardio", "5x1 min", 45),
  // Funcional
  C("Funcional", "Burpee", "Corpo todo", "4x10", 45), C("Funcional", "Agachamento com salto", "Quadríceps", "3x12", 45), C("Funcional", "Kettlebell swing", "Posterior", "4x15", 45),
  C("Funcional", "Polichinelo", "Cardio", "3x40s", 20), C("Funcional", "Mountain climber", "Abdômen", "3x30s", 30), C("Funcional", "Battle rope", "Corpo todo", "5x30s", 30),
  C("Funcional", "Wall ball", "Corpo todo", "4x12", 45), C("Funcional", "Farmer walk (caminhada do fazendeiro)", "Corpo todo", "3x30m", 60), C("Funcional", "Box jump (salto na caixa)", "Quadríceps", "3x10", 60),
  // Em casa
  C("Em casa", "Agachamento livre (peso do corpo)", "Quadríceps", "4x15", 45), C("Em casa", "Flexão de braço com joelhos", "Peito", "3x12", 45), C("Em casa", "Afundo alternado (peso do corpo)", "Quadríceps", "3x12", 45),
  C("Em casa", "Ponte de glúteo unilateral", "Glúteos", "3x12", 30), C("Em casa", "Tríceps no banco/cadeira", "Tríceps", "3x12", 45), C("Em casa", "Abdominal remador", "Abdômen", "3x15", 30),
  C("Em casa", "Elevação de quadril com pés na cadeira", "Posterior", "3x15", 30), C("Em casa", "Panturrilha no degrau", "Panturrilha", "4x20", 30),
  // Elástico
  C("Elástico", "Remada com elástico", "Costas", "3x15", 45), C("Elástico", "Abdução com mini band", "Glúteos", "3x20", 30), C("Elástico", "Rosca bíceps com elástico", "Bíceps", "3x15", 30),
  C("Elástico", "Desenvolvimento com elástico", "Ombros", "3x15", 45), C("Elástico", "Agachamento com mini band", "Glúteos", "3x15", 45), C("Elástico", "Pallof press", "Abdômen", "3x12", 30),
  // Mobilidade e alongamento
  C("Mobilidade", "Mobilidade de quadril (90/90)", "Corpo todo", "2x10", 20), C("Mobilidade", "Mobilidade torácica (rotação)", "Costas", "2x10", 20), C("Mobilidade", "Mobilidade de tornozelo na parede", "Panturrilha", "2x10", 20),
  C("Mobilidade", "Gato-camelo", "Lombar", "2x10", 20), C("Alongamento", "Alongamento de posterior de coxa", "Posterior", "3x30s", 15), C("Alongamento", "Alongamento de quadríceps em pé", "Quadríceps", "3x30s", 15),
  C("Alongamento", "Alongamento de peitoral na parede", "Peito", "3x30s", 15), C("Alongamento", "Alongamento de glúteo (figura 4)", "Glúteos", "3x30s", 15), C("Alongamento", "Postura da criança", "Lombar", "3x30s", 15),
];
