// Biblioteca de exercícios da Área do Personal: execução e erros comuns, para consultar e mandar ao aluno.
export const GROUPS = ["Peito", "Costas", "Pernas", "Glúteos", "Ombros", "Bíceps", "Tríceps", "Core", "Cardio", "Mobilidade"] as const;
export const EQUIPMENT = ["Peso do corpo", "Halteres", "Barra", "Máquina", "Polia", "Elástico", "Kettlebell", "Outro"] as const;
export type Group = (typeof GROUPS)[number];
export type Equipment = (typeof EQUIPMENT)[number];
export type Level = "Iniciante" | "Intermediário" | "Avançado";
export type LibExercise = { id: string; name: string; group: Group; equipment: Equipment; level: Level; muscles: string; steps: string[]; mistakes: string[] };

const e = (id: string, name: string, group: Group, equipment: Equipment, level: Level, muscles: string, steps: string[], mistakes: string[]): LibExercise => ({ id, name, group, equipment, level, muscles, steps, mistakes });

export const LIBRARY: LibExercise[] = [
  // Peito
  e("flexao", "Flexão de braço", "Peito", "Peso do corpo", "Iniciante", "Peitoral, tríceps e ombro (frente)",
    ["Mãos no chão um pouco além da largura dos ombros, corpo reto da cabeça aos pés.", "Desça o peito até perto do chão, cotovelos a cerca de 45° do corpo.", "Empurre o chão e volte estendendo os braços."],
    ["Quadril caindo ou empinado.", "Cotovelos totalmente abertos para os lados.", "Descer só metade do movimento."]),
  e("flexao-joelho", "Flexão com joelhos apoiados", "Peito", "Peso do corpo", "Iniciante", "Peitoral, tríceps e ombro (frente)",
    ["Joelhos no chão e corpo reto dos joelhos à cabeça.", "Desça o peito controlando, cotovelos a 45°.", "Empurre de volta até estender os braços."],
    ["Dobrar o quadril em vez de manter a linha reta.", "Pescoço jogado para frente."]),
  e("supino-halter", "Supino reto com halteres", "Peito", "Halteres", "Iniciante", "Peitoral, tríceps e ombro (frente)",
    ["Deitado no banco, pés firmes no chão, halteres na linha do peito.", "Empurre para cima até quase estender os cotovelos.", "Desça devagar até os halteres ficarem ao lado do peito."],
    ["Bater um halter no outro em cima.", "Tirar o quadril do banco.", "Descer rápido, sem controle."]),
  e("supino-barra", "Supino reto com barra", "Peito", "Barra", "Intermediário", "Peitoral, tríceps e ombro (frente)",
    ["Escápulas encaixadas para trás e para baixo, pés firmes.", "Desça a barra até a linha do peito (meio do esterno).", "Empurre para cima em linha levemente diagonal, sem travar os cotovelos com força."],
    ["Quicar a barra no peito.", "Cotovelos a 90° do corpo (sobrecarrega o ombro).", "Treinar pesado sem alguém ajudando."]),
  e("supino-inclinado", "Supino inclinado com halteres", "Peito", "Halteres", "Intermediário", "Peitoral (parte de cima) e ombro (frente)",
    ["Banco entre 30° e 45°, halteres na altura do peito.", "Empurre para cima e um pouco para dentro.", "Desça controlando até alongar o peito."],
    ["Banco muito inclinado (vira exercício de ombro).", "Arquear demais as costas."]),
  e("crucifixo", "Crucifixo com halteres", "Peito", "Halteres", "Iniciante", "Peitoral",
    ["Deitado, halteres acima do peito com cotovelos levemente dobrados.", "Abra os braços em arco até sentir alongar o peito.", "Feche o arco voltando à posição inicial."],
    ["Esticar os cotovelos (força a articulação).", "Descer abaixo da linha do ombro com carga alta."]),
  e("crossover", "Crossover na polia", "Peito", "Polia", "Intermediário", "Peitoral",
    ["Em pé no centro, pegue as alças com um passo à frente e tronco levemente inclinado.", "Traga as mãos à frente do corpo em arco, cotovelos levemente dobrados.", "Volte devagar até sentir o peito alongar."],
    ["Puxar com os braços dobrando muito os cotovelos.", "Balançar o tronco para ajudar."]),

  // Costas
  e("remada-curvada-halter", "Remada curvada com halteres", "Costas", "Halteres", "Iniciante", "Dorsais, romboides e bíceps",
    ["Joelhos levemente dobrados, tronco inclinado à frente com coluna neutra.", "Puxe os halteres em direção ao quadril, levando os cotovelos para trás.", "Desça controlando até estender os braços."],
    ["Arredondar a lombar.", "Puxar com o tronco subindo e descendo.", "Encolher os ombros em direção às orelhas."]),
  e("remada-unilateral", "Remada unilateral (serrote)", "Costas", "Halteres", "Iniciante", "Dorsal, romboides e bíceps",
    ["Mão e joelho do mesmo lado apoiados no banco, costas retas.", "Puxe o halter em direção ao quadril.", "Desça devagar alongando as costas."],
    ["Girar o tronco para subir o peso.", "Puxar só com o braço, sem levar o cotovelo para trás."]),
  e("puxada-frente", "Puxada frontal", "Costas", "Máquina", "Iniciante", "Dorsais e bíceps",
    ["Sente com as coxas presas, pegada um pouco mais aberta que os ombros.", "Puxe a barra até a parte de cima do peito, peito aberto.", "Suba controlando até estender os braços."],
    ["Puxar atrás da nuca.", "Jogar o tronco muito para trás.", "Soltar o peso de uma vez na volta."]),
  e("barra-fixa", "Barra fixa", "Costas", "Peso do corpo", "Avançado", "Dorsais, bíceps e antebraço",
    ["Pendurado, mãos um pouco além da largura dos ombros.", "Puxe o corpo até o queixo passar a barra.", "Desça devagar até estender os braços."],
    ["Balançar o corpo (kipping) sem controle.", "Fazer só meia repetição."]),
  e("remada-baixa", "Remada baixa na polia", "Costas", "Polia", "Iniciante", "Dorsais, romboides e trapézio (meio)",
    ["Sentado, pés apoiados, joelhos levemente dobrados, coluna reta.", "Puxe o triângulo até o abdômen, juntando as escápulas.", "Volte estendendo os braços sem curvar as costas."],
    ["Balançar o tronco para frente e para trás.", "Arredondar a lombar na volta."]),
  e("remada-elastico", "Remada com elástico", "Costas", "Elástico", "Iniciante", "Dorsais e romboides",
    ["Prenda o elástico na altura do peito e fique de frente.", "Puxe as pontas em direção ao corpo, cotovelos para trás.", "Volte devagar, sem deixar o elástico puxar você."],
    ["Elástico frouxo no início do movimento.", "Encolher os ombros."]),
  e("superman", "Superman", "Costas", "Peso do corpo", "Iniciante", "Lombar, glúteos e parte de trás dos ombros",
    ["Deitado de barriga para baixo, braços estendidos à frente.", "Eleve braços e pernas juntos, poucos centímetros.", "Segure 2 segundos e desça devagar."],
    ["Subir alto demais forçando a lombar.", "Prender a respiração."]),

  // Pernas
  e("agachamento-livre", "Agachamento livre", "Pernas", "Peso do corpo", "Iniciante", "Quadríceps, glúteos e posteriores",
    ["Pés na largura dos ombros, pontas levemente para fora.", "Desça levando o quadril para trás e para baixo, peito aberto.", "Suba empurrando o chão com o pé inteiro."],
    ["Joelhos caindo para dentro.", "Tirar o calcanhar do chão.", "Arredondar a lombar no fundo."]),
  e("agachamento-barra", "Agachamento com barra", "Pernas", "Barra", "Intermediário", "Quadríceps, glúteos e posteriores",
    ["Barra apoiada no trapézio, mãos firmes, abdômen contraído.", "Desça controlando até onde mantiver a coluna neutra.", "Suba empurrando o chão, joelhos na direção dos pés."],
    ["Olhar para cima ou para baixo demais.", "Joelhos para dentro na subida.", "Carga maior do que a técnica aguenta."]),
  e("agachamento-goblet", "Agachamento goblet", "Pernas", "Kettlebell", "Iniciante", "Quadríceps e glúteos",
    ["Segure o peso junto ao peito com as duas mãos.", "Agache mantendo o tronco ereto e os cotovelos entre os joelhos.", "Suba empurrando o chão."],
    ["Afastar o peso do corpo.", "Curvar o tronco à frente."]),
  e("afundo", "Afundo (passada)", "Pernas", "Peso do corpo", "Iniciante", "Quadríceps e glúteos",
    ["Dê um passo à frente mantendo o tronco reto.", "Desça até os dois joelhos formarem cerca de 90°.", "Volte empurrando com a perna da frente."],
    ["Joelho da frente caindo para dentro.", "Passo curto demais.", "Bater o joelho de trás no chão."]),
  e("bulgaro", "Agachamento búlgaro", "Pernas", "Halteres", "Intermediário", "Quadríceps e glúteos",
    ["Pé de trás apoiado num banco, pé da frente bem à frente.", "Desça o quadril na vertical até a coxa da frente ficar paralela ao chão.", "Suba empurrando com o pé da frente."],
    ["Pé da frente perto demais do banco.", "Perder o equilíbrio por pressa."]),
  e("leg-press", "Leg press 45°", "Pernas", "Máquina", "Iniciante", "Quadríceps e glúteos",
    ["Costas e quadril apoiados, pés na largura dos ombros no meio da plataforma.", "Desça até os joelhos chegarem perto de 90°.", "Empurre sem travar os joelhos no final."],
    ["Tirar o quadril do banco no fundo.", "Travar os joelhos esticados.", "Joelhos para dentro."]),
  e("cadeira-extensora", "Cadeira extensora", "Pernas", "Máquina", "Iniciante", "Quadríceps",
    ["Ajuste o encosto para o joelho ficar alinhado ao eixo da máquina.", "Estenda as pernas até quase esticar.", "Desça devagar."],
    ["Chutar o peso com impulso.", "Deixar o peso bater na descida."]),
  e("mesa-flexora", "Mesa flexora", "Pernas", "Máquina", "Iniciante", "Posteriores da coxa",
    ["Deitado, rolo logo acima do calcanhar e joelho na beira do banco.", "Dobre os joelhos trazendo o rolo em direção ao glúteo.", "Volte devagar."],
    ["Tirar o quadril do banco.", "Movimento curto."]),
  e("stiff", "Stiff com halteres", "Pernas", "Halteres", "Intermediário", "Posteriores da coxa, glúteos e lombar",
    ["Em pé, joelhos levemente dobrados, halteres à frente das coxas.", "Leve o quadril para trás descendo os halteres rente às pernas, coluna reta.", "Suba contraindo glúteos e posteriores."],
    ["Arredondar as costas.", "Dobrar muito os joelhos (vira agachamento).", "Afastar os halteres das pernas."]),
  e("panturrilha", "Elevação de panturrilha em pé", "Pernas", "Peso do corpo", "Iniciante", "Panturrilhas",
    ["Ponta dos pés num degrau, calcanhares para fora.", "Suba o mais alto possível na ponta dos pés.", "Desça devagar até alongar a panturrilha."],
    ["Fazer rápido, quicando.", "Amplitude curta."]),

  // Glúteos
  e("elevacao-pelvica", "Elevação pélvica", "Glúteos", "Barra", "Intermediário", "Glúteos e posteriores",
    ["Costas apoiadas no banco na altura das escápulas, barra sobre o quadril (com proteção).", "Suba o quadril até o tronco ficar alinhado às coxas.", "Contraia o glúteo 1 segundo em cima e desça controlando."],
    ["Arquear a lombar no topo.", "Pés longe demais (puxa para os posteriores)."]),
  e("ponte", "Ponte de glúteo", "Glúteos", "Peso do corpo", "Iniciante", "Glúteos",
    ["Deitado de costas, joelhos dobrados e pés no chão.", "Suba o quadril contraindo os glúteos.", "Desça devagar sem encostar totalmente."],
    ["Empurrar com a lombar em vez do glúteo.", "Pés muito perto do quadril."]),
  e("abducao-elastico", "Abdução com elástico", "Glúteos", "Elástico", "Iniciante", "Glúteo médio",
    ["Elástico acima dos joelhos, semi-agachado.", "Afaste os joelhos contra o elástico.", "Volte devagar sem deixar os joelhos se tocarem."],
    ["Mexer o tronco junto.", "Elástico frouxo demais."]),
  e("coice-gluteo", "Coice de glúteo (quatro apoios)", "Glúteos", "Peso do corpo", "Iniciante", "Glúteo máximo",
    ["Em quatro apoios, abdômen contraído.", "Empurre um pé para cima e para trás, joelho dobrado a 90°.", "Desça sem perder a postura e repita."],
    ["Arquear a lombar para subir mais.", "Girar o quadril."]),
  e("terra-kettlebell", "Levantamento terra com kettlebell", "Glúteos", "Kettlebell", "Iniciante", "Glúteos, posteriores e lombar",
    ["Kettlebell entre os pés, pés na largura do quadril.", "Leve o quadril para trás e segure a alça com a coluna reta.", "Suba estendendo quadril e joelhos juntos."],
    ["Puxar com as costas arredondadas.", "Hiperestender a lombar no topo."]),

  // Ombros
  e("desenvolvimento", "Desenvolvimento com halteres", "Ombros", "Halteres", "Iniciante", "Deltoides e tríceps",
    ["Sentado ou em pé, halteres na altura das orelhas.", "Empurre para cima até quase estender os cotovelos.", "Desça controlando até a altura inicial."],
    ["Arquear muito a lombar.", "Descer só um pouco."]),
  e("elevacao-lateral", "Elevação lateral", "Ombros", "Halteres", "Iniciante", "Deltoide lateral",
    ["Em pé, halteres ao lado do corpo, cotovelos levemente dobrados.", "Eleve os braços para os lados até a altura dos ombros.", "Desça devagar."],
    ["Usar impulso do tronco.", "Subir acima da linha do ombro com carga alta.", "Encolher o trapézio."]),
  e("elevacao-frontal", "Elevação frontal", "Ombros", "Halteres", "Iniciante", "Deltoide anterior",
    ["Halteres à frente das coxas.", "Eleve um ou os dois braços à frente até a altura dos ombros.", "Desça controlando."],
    ["Balançar o corpo.", "Subir rápido e descer solto."]),
  e("crucifixo-invertido", "Crucifixo invertido", "Ombros", "Halteres", "Iniciante", "Deltoide posterior e romboides",
    ["Tronco inclinado à frente com coluna reta.", "Abra os braços para os lados com cotovelos levemente dobrados.", "Volte devagar."],
    ["Puxar com as costas subindo o tronco.", "Carga alta demais."]),
  e("face-pull", "Face pull na polia", "Ombros", "Polia", "Intermediário", "Deltoide posterior e manguito rotador",
    ["Polia na altura do rosto com corda.", "Puxe a corda em direção ao rosto, abrindo as mãos e levando os cotovelos para trás e para cima.", "Volte controlando."],
    ["Puxar para o peito em vez do rosto.", "Inclinar o tronco para trás."]),

  // Bíceps
  e("rosca-direta", "Rosca direta com barra", "Bíceps", "Barra", "Iniciante", "Bíceps",
    ["Em pé, pegada na largura dos ombros, cotovelos junto ao corpo.", "Suba a barra dobrando os cotovelos.", "Desça devagar até estender."],
    ["Balançar o tronco.", "Afastar os cotovelos do corpo."]),
  e("rosca-alternada", "Rosca alternada", "Bíceps", "Halteres", "Iniciante", "Bíceps",
    ["Halteres ao lado do corpo, palmas para frente.", "Suba um braço de cada vez dobrando o cotovelo.", "Desça devagar e troque."],
    ["Girar o tronco para ajudar.", "Descer rápido."]),
  e("rosca-martelo", "Rosca martelo", "Bíceps", "Halteres", "Iniciante", "Bíceps e braquiorradial",
    ["Palmas viradas uma para a outra.", "Suba os halteres mantendo a pegada neutra.", "Desça controlando."],
    ["Cotovelos indo para frente.", "Impulso com as costas."]),

  // Tríceps
  e("triceps-pulley", "Tríceps na polia", "Tríceps", "Polia", "Iniciante", "Tríceps",
    ["De frente para a polia, cotovelos colados ao corpo.", "Estenda os braços empurrando a barra ou corda para baixo.", "Volte até cerca de 90° sem tirar os cotovelos do lugar."],
    ["Abrir os cotovelos.", "Usar o peso do corpo para empurrar."]),
  e("triceps-frances", "Tríceps francês", "Tríceps", "Halteres", "Intermediário", "Tríceps (cabeça longa)",
    ["Segure um halter com as duas mãos acima da cabeça.", "Desça o peso atrás da cabeça dobrando os cotovelos.", "Estenda os braços de volta."],
    ["Abrir muito os cotovelos.", "Arquear a lombar."]),
  e("triceps-banco", "Tríceps no banco", "Tríceps", "Peso do corpo", "Iniciante", "Tríceps",
    ["Mãos na beira do banco, quadril perto do banco, pernas à frente.", "Desça dobrando os cotovelos até cerca de 90°.", "Suba estendendo os braços."],
    ["Descer demais (força o ombro).", "Afastar o quadril do banco."]),
  e("triceps-coice", "Tríceps coice", "Tríceps", "Halteres", "Iniciante", "Tríceps",
    ["Tronco inclinado, braço colado ao corpo com cotovelo a 90°.", "Estenda o cotovelo levando o halter para trás.", "Volte devagar."],
    ["Mexer o ombro junto.", "Balançar o halter."]),

  // Core
  e("prancha", "Prancha", "Core", "Peso do corpo", "Iniciante", "Abdômen, oblíquos e lombar",
    ["Antebraços no chão, cotovelos abaixo dos ombros.", "Corpo reto da cabeça aos pés, abdômen e glúteos contraídos.", "Segure o tempo combinado respirando normalmente."],
    ["Quadril caindo.", "Quadril alto demais.", "Prender a respiração."]),
  e("prancha-lateral", "Prancha lateral", "Core", "Peso do corpo", "Iniciante", "Oblíquos e glúteo médio",
    ["Deitado de lado, cotovelo abaixo do ombro.", "Suba o quadril formando uma linha reta.", "Segure e troque de lado."],
    ["Quadril caindo.", "Corpo girando para frente."]),
  e("abdominal-supra", "Abdominal supra", "Core", "Peso do corpo", "Iniciante", "Reto abdominal",
    ["Deitado, joelhos dobrados, mãos cruzadas no peito ou atrás da cabeça sem puxar.", "Suba as escápulas do chão contraindo o abdômen.", "Desça devagar."],
    ["Puxar o pescoço com as mãos.", "Subir com impulso."]),
  e("dead-bug", "Dead bug", "Core", "Peso do corpo", "Iniciante", "Abdômen profundo",
    ["Deitado, braços para cima e joelhos a 90° no ar.", "Estenda braço e perna opostos, lombar colada no chão.", "Volte e troque o lado."],
    ["Lombar saindo do chão.", "Movimento rápido."]),
  e("abdominal-bicicleta", "Abdominal bicicleta", "Core", "Peso do corpo", "Intermediário", "Reto abdominal e oblíquos",
    ["Deitado, mãos atrás da cabeça, pernas no ar.", "Leve o cotovelo em direção ao joelho oposto enquanto estende a outra perna.", "Alterne os lados com controle."],
    ["Puxar o pescoço.", "Fazer rápido sem girar o tronco."]),
  e("mountain-climber", "Mountain climber", "Core", "Peso do corpo", "Intermediário", "Abdômen, ombros e cardio",
    ["Posição de prancha alta, mãos abaixo dos ombros.", "Traga um joelho em direção ao peito e troque rápido.", "Mantenha o quadril baixo e estável."],
    ["Quadril subindo.", "Mãos à frente dos ombros."]),

  // Cardio
  e("polichinelo", "Polichinelo", "Cardio", "Peso do corpo", "Iniciante", "Corpo inteiro e cardio",
    ["Em pé, pés juntos e braços ao lado do corpo.", "Salte abrindo pernas e levando os braços acima da cabeça.", "Salte voltando à posição inicial."],
    ["Aterrissar com o calcanhar.", "Joelhos travados."]),
  e("burpee", "Burpee", "Cardio", "Peso do corpo", "Avançado", "Corpo inteiro e cardio",
    ["Agache e apoie as mãos no chão.", "Jogue os pés para trás até a prancha (com ou sem flexão).", "Volte os pés e salte com os braços para cima."],
    ["Lombar caindo na prancha.", "Aterrissar sem dobrar os joelhos."]),
  e("corda", "Pular corda", "Cardio", "Outro", "Iniciante", "Panturrilhas e cardio",
    ["Cotovelos junto ao corpo, gire a corda com os punhos.", "Saltos baixos na ponta dos pés.", "Mantenha um ritmo constante."],
    ["Saltar alto demais.", "Girar com os braços inteiros."]),
  e("kettlebell-swing", "Kettlebell swing", "Cardio", "Kettlebell", "Intermediário", "Glúteos, posteriores e cardio",
    ["Pés um pouco além do quadril, kettlebell à frente.", "Leve o peso entre as pernas dobrando o quadril, coluna reta.", "Estenda o quadril com força, balançando o peso até a altura do peito."],
    ["Agachar em vez de dobrar o quadril.", "Levantar o peso com os braços.", "Arredondar a lombar."]),

  // Mobilidade
  e("gato-camelo", "Gato-camelo", "Mobilidade", "Peso do corpo", "Iniciante", "Coluna inteira",
    ["Em quatro apoios.", "Arredonde as costas olhando para o umbigo.", "Depois afunde as costas olhando para frente, alternando devagar."],
    ["Fazer rápido.", "Forçar além do confortável."]),
  e("mobilidade-quadril", "Mobilidade de quadril 90/90", "Mobilidade", "Peso do corpo", "Iniciante", "Rotadores do quadril",
    ["Sentado, uma perna dobrada à frente e outra ao lado, ambas a 90°.", "Gire os joelhos para o outro lado trocando a posição.", "Mantenha o tronco ereto."],
    ["Apoiar as mãos e jogar o tronco para trás.", "Movimento brusco."]),
  e("alongamento-posterior", "Alongamento de posterior de coxa", "Mobilidade", "Peso do corpo", "Iniciante", "Posteriores da coxa",
    ["Em pé, um calcanhar à frente com o joelho estendido.", "Leve o quadril para trás inclinando o tronco com a coluna reta.", "Segure 20 a 30 segundos e troque."],
    ["Arredondar as costas para alcançar o pé.", "Balançar (alongamento com molas)."]),
];

/** Texto pronto para mandar ao aluno pelo WhatsApp. */
export function exerciseText(x: { name: string; steps?: string[]; mistakes?: string[]; instructions?: string | null; video_url?: string | null }) {
  const lines = [`*${x.name}*`];
  if (x.steps?.length) lines.push("", "Como fazer:", ...x.steps.map((s, i) => `${i + 1}. ${s}`));
  if (x.instructions) lines.push("", x.instructions);
  if (x.mistakes?.length) lines.push("", "Evite:", ...x.mistakes.map(s => `• ${s}`));
  if (x.video_url) lines.push("", `Vídeo: ${x.video_url}`);
  return lines.join("\n");
}
