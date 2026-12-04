// Como fazer e erros comuns de cada exercício da biblioteca do Painel do Personal (pelo nome em exercise-library.ts).
export type Guide = { muscles: string; steps: string[]; mistakes: string[] };

export const GUIDES: Record<string, Guide> = {
  "Flexão de braço": {
    muscles: "Peitoral, tríceps e ombro (frente)",
    steps: ["Mãos no chão um pouco além da largura dos ombros, corpo reto da cabeça aos pés.","Desça o peito até perto do chão, cotovelos a cerca de 45° do corpo.","Empurre o chão e volte estendendo os braços."],
    mistakes: ["Quadril caindo ou empinado.","Cotovelos totalmente abertos para os lados.","Descer só metade do movimento."],
  },
  "Flexão de braço com joelhos": {
    muscles: "Peitoral, tríceps e ombro (frente)",
    steps: ["Joelhos no chão e corpo reto dos joelhos à cabeça.","Desça o peito controlando, cotovelos a 45°.","Empurre de volta até estender os braços."],
    mistakes: ["Dobrar o quadril em vez de manter a linha reta.","Pescoço jogado para frente."],
  },
  "Supino reto com halteres": {
    muscles: "Peitoral, tríceps e ombro (frente)",
    steps: ["Deitado no banco, pés firmes no chão, halteres na linha do peito.","Empurre para cima até quase estender os cotovelos.","Desça devagar até os halteres ficarem ao lado do peito."],
    mistakes: ["Bater um halter no outro em cima.","Tirar o quadril do banco.","Descer rápido, sem controle."],
  },
  "Supino reto com barra": {
    muscles: "Peitoral, tríceps e ombro (frente)",
    steps: ["Escápulas encaixadas para trás e para baixo, pés firmes.","Desça a barra até a linha do peito (meio do esterno).","Empurre para cima em linha levemente diagonal, sem travar os cotovelos com força."],
    mistakes: ["Quicar a barra no peito.","Cotovelos a 90° do corpo (sobrecarrega o ombro).","Treinar pesado sem alguém ajudando."],
  },
  "Supino inclinado com halteres": {
    muscles: "Peitoral (parte de cima) e ombro (frente)",
    steps: ["Banco entre 30° e 45°, halteres na altura do peito.","Empurre para cima e um pouco para dentro.","Desça controlando até alongar o peito."],
    mistakes: ["Banco muito inclinado (vira exercício de ombro).","Arquear demais as costas."],
  },
  "Crucifixo com halteres": {
    muscles: "Peitoral",
    steps: ["Deitado, halteres acima do peito com cotovelos levemente dobrados.","Abra os braços em arco até sentir alongar o peito.","Feche o arco voltando à posição inicial."],
    mistakes: ["Esticar os cotovelos (força a articulação).","Descer abaixo da linha do ombro com carga alta."],
  },
  "Crossover na polia": {
    muscles: "Peitoral",
    steps: ["Em pé no centro, pegue as alças com um passo à frente e tronco levemente inclinado.","Traga as mãos à frente do corpo em arco, cotovelos levemente dobrados.","Volte devagar até sentir o peito alongar."],
    mistakes: ["Puxar com os braços dobrando muito os cotovelos.","Balançar o tronco para ajudar."],
  },
  "Remada unilateral com halter (serrote)": {
    muscles: "Dorsal, romboides e bíceps",
    steps: ["Mão e joelho do mesmo lado apoiados no banco, costas retas.","Puxe o halter em direção ao quadril.","Desça devagar alongando as costas."],
    mistakes: ["Girar o tronco para subir o peso.","Puxar só com o braço, sem levar o cotovelo para trás."],
  },
  "Puxada frente na polia": {
    muscles: "Dorsais e bíceps",
    steps: ["Sente com as coxas presas, pegada um pouco mais aberta que os ombros.","Puxe a barra até a parte de cima do peito, peito aberto.","Suba controlando até estender os braços."],
    mistakes: ["Puxar atrás da nuca.","Jogar o tronco muito para trás.","Soltar o peso de uma vez na volta."],
  },
  "Barra fixa": {
    muscles: "Dorsais, bíceps e antebraço",
    steps: ["Pendurado, mãos um pouco além da largura dos ombros.","Puxe o corpo até o queixo passar a barra.","Desça devagar até estender os braços."],
    mistakes: ["Balançar o corpo (kipping) sem controle.","Fazer só meia repetição."],
  },
  "Remada baixa na polia": {
    muscles: "Dorsais, romboides e trapézio (meio)",
    steps: ["Sentado, pés apoiados, joelhos levemente dobrados, coluna reta.","Puxe o triângulo até o abdômen, juntando as escápulas.","Volte estendendo os braços sem curvar as costas."],
    mistakes: ["Balançar o tronco para frente e para trás.","Arredondar a lombar na volta."],
  },
  "Remada com elástico": {
    muscles: "Dorsais e romboides",
    steps: ["Prenda o elástico na altura do peito e fique de frente.","Puxe as pontas em direção ao corpo, cotovelos para trás.","Volte devagar, sem deixar o elástico puxar você."],
    mistakes: ["Elástico frouxo no início do movimento.","Encolher os ombros."],
  },
  "Superman": {
    muscles: "Lombar, glúteos e parte de trás dos ombros",
    steps: ["Deitado de barriga para baixo, braços estendidos à frente.","Eleve braços e pernas juntos, poucos centímetros.","Segure 2 segundos e desça devagar."],
    mistakes: ["Subir alto demais forçando a lombar.","Prender a respiração."],
  },
  "Agachamento livre (peso do corpo)": {
    muscles: "Quadríceps, glúteos e posteriores",
    steps: ["Pés na largura dos ombros, pontas levemente para fora.","Desça levando o quadril para trás e para baixo, peito aberto.","Suba empurrando o chão com o pé inteiro."],
    mistakes: ["Joelhos caindo para dentro.","Tirar o calcanhar do chão.","Arredondar a lombar no fundo."],
  },
  "Agachamento livre": {
    muscles: "Quadríceps, glúteos e posteriores",
    steps: ["Barra apoiada no trapézio, mãos firmes, abdômen contraído.","Desça controlando até onde mantiver a coluna neutra.","Suba empurrando o chão, joelhos na direção dos pés."],
    mistakes: ["Olhar para cima ou para baixo demais.","Joelhos para dentro na subida.","Carga maior do que a técnica aguenta."],
  },
  "Afundo com halteres": {
    muscles: "Quadríceps e glúteos",
    steps: ["Dê um passo à frente mantendo o tronco reto.","Desça até os dois joelhos formarem cerca de 90°.","Volte empurrando com a perna da frente."],
    mistakes: ["Joelho da frente caindo para dentro.","Passo curto demais.","Bater o joelho de trás no chão."],
  },
  "Afundo alternado (peso do corpo)": {
    muscles: "Quadríceps e glúteos",
    steps: ["Dê um passo à frente mantendo o tronco reto.","Desça até os dois joelhos formarem cerca de 90°.","Volte empurrando com a perna da frente."],
    mistakes: ["Joelho da frente caindo para dentro.","Passo curto demais.","Bater o joelho de trás no chão."],
  },
  "Agachamento búlgaro com halteres": {
    muscles: "Quadríceps e glúteos",
    steps: ["Pé de trás apoiado num banco, pé da frente bem à frente.","Desça o quadril na vertical até a coxa da frente ficar paralela ao chão.","Suba empurrando com o pé da frente."],
    mistakes: ["Pé da frente perto demais do banco.","Perder o equilíbrio por pressa."],
  },
  "Leg press 45°": {
    muscles: "Quadríceps e glúteos",
    steps: ["Costas e quadril apoiados, pés na largura dos ombros no meio da plataforma.","Desça até os joelhos chegarem perto de 90°.","Empurre sem travar os joelhos no final."],
    mistakes: ["Tirar o quadril do banco no fundo.","Travar os joelhos esticados.","Joelhos para dentro."],
  },
  "Cadeira extensora": {
    muscles: "Quadríceps",
    steps: ["Ajuste o encosto para o joelho ficar alinhado ao eixo da máquina.","Estenda as pernas até quase esticar.","Desça devagar."],
    mistakes: ["Chutar o peso com impulso.","Deixar o peso bater na descida."],
  },
  "Mesa flexora": {
    muscles: "Posteriores da coxa",
    steps: ["Deitado, rolo logo acima do calcanhar e joelho na beira do banco.","Dobre os joelhos trazendo o rolo em direção ao glúteo.","Volte devagar."],
    mistakes: ["Tirar o quadril do banco.","Movimento curto."],
  },
  "Levantamento terra romeno com halteres": {
    muscles: "Posteriores da coxa, glúteos e lombar",
    steps: ["Em pé, joelhos levemente dobrados, halteres à frente das coxas.","Leve o quadril para trás descendo os halteres rente às pernas, coluna reta.","Suba contraindo glúteos e posteriores."],
    mistakes: ["Arredondar as costas.","Dobrar muito os joelhos (vira agachamento).","Afastar os halteres das pernas."],
  },
  "Panturrilha em pé": {
    muscles: "Panturrilhas",
    steps: ["Ponta dos pés num degrau, calcanhares para fora.","Suba o mais alto possível na ponta dos pés.","Desça devagar até alongar a panturrilha."],
    mistakes: ["Fazer rápido, quicando.","Amplitude curta."],
  },
  "Panturrilha no degrau": {
    muscles: "Panturrilhas",
    steps: ["Ponta dos pés num degrau, calcanhares para fora.","Suba o mais alto possível na ponta dos pés.","Desça devagar até alongar a panturrilha."],
    mistakes: ["Fazer rápido, quicando.","Amplitude curta."],
  },
  "Elevação pélvica com barra": {
    muscles: "Glúteos e posteriores",
    steps: ["Costas apoiadas no banco na altura das escápulas, barra sobre o quadril (com proteção).","Suba o quadril até o tronco ficar alinhado às coxas.","Contraia o glúteo 1 segundo em cima e desça controlando."],
    mistakes: ["Arquear a lombar no topo.","Pés longe demais (puxa para os posteriores)."],
  },
  "Ponte de glúteo": {
    muscles: "Glúteos",
    steps: ["Deitado de costas, joelhos dobrados e pés no chão.","Suba o quadril contraindo os glúteos.","Desça devagar sem encostar totalmente."],
    mistakes: ["Empurrar com a lombar em vez do glúteo.","Pés muito perto do quadril."],
  },
  "Abdução com mini band": {
    muscles: "Glúteo médio",
    steps: ["Elástico acima dos joelhos, semi-agachado.","Afaste os joelhos contra o elástico.","Volte devagar sem deixar os joelhos se tocarem."],
    mistakes: ["Mexer o tronco junto.","Elástico frouxo demais."],
  },
  "Desenvolvimento com halteres": {
    muscles: "Deltoides e tríceps",
    steps: ["Sentado ou em pé, halteres na altura das orelhas.","Empurre para cima até quase estender os cotovelos.","Desça controlando até a altura inicial."],
    mistakes: ["Arquear muito a lombar.","Descer só um pouco."],
  },
  "Elevação lateral com halteres": {
    muscles: "Deltoide lateral",
    steps: ["Em pé, halteres ao lado do corpo, cotovelos levemente dobrados.","Eleve os braços para os lados até a altura dos ombros.","Desça devagar."],
    mistakes: ["Usar impulso do tronco.","Subir acima da linha do ombro com carga alta.","Encolher o trapézio."],
  },
  "Elevação frontal": {
    muscles: "Deltoide anterior",
    steps: ["Halteres à frente das coxas.","Eleve um ou os dois braços à frente até a altura dos ombros.","Desça controlando."],
    mistakes: ["Balançar o corpo.","Subir rápido e descer solto."],
  },
  "Crucifixo invertido": {
    muscles: "Deltoide posterior e romboides",
    steps: ["Tronco inclinado à frente com coluna reta.","Abra os braços para os lados com cotovelos levemente dobrados.","Volte devagar."],
    mistakes: ["Puxar com as costas subindo o tronco.","Carga alta demais."],
  },
  "Face pull na polia": {
    muscles: "Deltoide posterior e manguito rotador",
    steps: ["Polia na altura do rosto com corda.","Puxe a corda em direção ao rosto, abrindo as mãos e levando os cotovelos para trás e para cima.","Volte controlando."],
    mistakes: ["Puxar para o peito em vez do rosto.","Inclinar o tronco para trás."],
  },
  "Rosca direta com barra": {
    muscles: "Bíceps",
    steps: ["Em pé, pegada na largura dos ombros, cotovelos junto ao corpo.","Suba a barra dobrando os cotovelos.","Desça devagar até estender."],
    mistakes: ["Balançar o tronco.","Afastar os cotovelos do corpo."],
  },
  "Rosca alternada com halteres": {
    muscles: "Bíceps",
    steps: ["Halteres ao lado do corpo, palmas para frente.","Suba um braço de cada vez dobrando o cotovelo.","Desça devagar e troque."],
    mistakes: ["Girar o tronco para ajudar.","Descer rápido."],
  },
  "Rosca martelo": {
    muscles: "Bíceps e braquiorradial",
    steps: ["Palmas viradas uma para a outra.","Suba os halteres mantendo a pegada neutra.","Desça controlando."],
    mistakes: ["Cotovelos indo para frente.","Impulso com as costas."],
  },
  "Tríceps na polia (corda)": {
    muscles: "Tríceps",
    steps: ["De frente para a polia, cotovelos colados ao corpo.","Estenda os braços empurrando a barra ou corda para baixo.","Volte até cerca de 90° sem tirar os cotovelos do lugar."],
    mistakes: ["Abrir os cotovelos.","Usar o peso do corpo para empurrar."],
  },
  "Tríceps na polia (barra)": {
    muscles: "Tríceps",
    steps: ["De frente para a polia, cotovelos colados ao corpo.","Estenda os braços empurrando a barra ou corda para baixo.","Volte até cerca de 90° sem tirar os cotovelos do lugar."],
    mistakes: ["Abrir os cotovelos.","Usar o peso do corpo para empurrar."],
  },
  "Tríceps francês": {
    muscles: "Tríceps (cabeça longa)",
    steps: ["Segure um halter com as duas mãos acima da cabeça.","Desça o peso atrás da cabeça dobrando os cotovelos.","Estenda os braços de volta."],
    mistakes: ["Abrir muito os cotovelos.","Arquear a lombar."],
  },
  "Tríceps no banco/cadeira": {
    muscles: "Tríceps",
    steps: ["Mãos na beira do banco, quadril perto do banco, pernas à frente.","Desça dobrando os cotovelos até cerca de 90°.","Suba estendendo os braços."],
    mistakes: ["Descer demais (força o ombro).","Afastar o quadril do banco."],
  },
  "Mergulho no banco": {
    muscles: "Tríceps",
    steps: ["Mãos na beira do banco, quadril perto do banco, pernas à frente.","Desça dobrando os cotovelos até cerca de 90°.","Suba estendendo os braços."],
    mistakes: ["Descer demais (força o ombro).","Afastar o quadril do banco."],
  },
  "Tríceps coice": {
    muscles: "Tríceps",
    steps: ["Tronco inclinado, braço colado ao corpo com cotovelo a 90°.","Estenda o cotovelo levando o halter para trás.","Volte devagar."],
    mistakes: ["Mexer o ombro junto.","Balançar o halter."],
  },
  "Prancha": {
    muscles: "Abdômen, oblíquos e lombar",
    steps: ["Antebraços no chão, cotovelos abaixo dos ombros.","Corpo reto da cabeça aos pés, abdômen e glúteos contraídos.","Segure o tempo combinado respirando normalmente."],
    mistakes: ["Quadril caindo.","Quadril alto demais.","Prender a respiração."],
  },
  "Prancha lateral": {
    muscles: "Oblíquos e glúteo médio",
    steps: ["Deitado de lado, cotovelo abaixo do ombro.","Suba o quadril formando uma linha reta.","Segure e troque de lado."],
    mistakes: ["Quadril caindo.","Corpo girando para frente."],
  },
  "Abdominal supra": {
    muscles: "Reto abdominal",
    steps: ["Deitado, joelhos dobrados, mãos cruzadas no peito ou atrás da cabeça sem puxar.","Suba as escápulas do chão contraindo o abdômen.","Desça devagar."],
    mistakes: ["Puxar o pescoço com as mãos.","Subir com impulso."],
  },
  "Abdominal bicicleta": {
    muscles: "Reto abdominal e oblíquos",
    steps: ["Deitado, mãos atrás da cabeça, pernas no ar.","Leve o cotovelo em direção ao joelho oposto enquanto estende a outra perna.","Alterne os lados com controle."],
    mistakes: ["Puxar o pescoço.","Fazer rápido sem girar o tronco."],
  },
  "Mountain climber": {
    muscles: "Abdômen, ombros e cardio",
    steps: ["Posição de prancha alta, mãos abaixo dos ombros.","Traga um joelho em direção ao peito e troque rápido.","Mantenha o quadril baixo e estável."],
    mistakes: ["Quadril subindo.","Mãos à frente dos ombros."],
  },
  "Polichinelo": {
    muscles: "Corpo inteiro e cardio",
    steps: ["Em pé, pés juntos e braços ao lado do corpo.","Salte abrindo pernas e levando os braços acima da cabeça.","Salte voltando à posição inicial."],
    mistakes: ["Aterrissar com o calcanhar.","Joelhos travados."],
  },
  "Burpee": {
    muscles: "Corpo inteiro e cardio",
    steps: ["Agache e apoie as mãos no chão.","Jogue os pés para trás até a prancha (com ou sem flexão).","Volte os pés e salte com os braços para cima."],
    mistakes: ["Lombar caindo na prancha.","Aterrissar sem dobrar os joelhos."],
  },
  "Pular corda": {
    muscles: "Panturrilhas e cardio",
    steps: ["Cotovelos junto ao corpo, gire a corda com os punhos.","Saltos baixos na ponta dos pés.","Mantenha um ritmo constante."],
    mistakes: ["Saltar alto demais.","Girar com os braços inteiros."],
  },
  "Kettlebell swing": {
    muscles: "Glúteos, posteriores e cardio",
    steps: ["Pés um pouco além do quadril, kettlebell à frente.","Leve o peso entre as pernas dobrando o quadril, coluna reta.","Estenda o quadril com força, balançando o peso até a altura do peito."],
    mistakes: ["Agachar em vez de dobrar o quadril.","Levantar o peso com os braços.","Arredondar a lombar."],
  },
  "Gato-camelo": {
    muscles: "Coluna inteira",
    steps: ["Em quatro apoios.","Arredonde as costas olhando para o umbigo.","Depois afunde as costas olhando para frente, alternando devagar."],
    mistakes: ["Fazer rápido.","Forçar além do confortável."],
  },
  "Mobilidade de quadril (90/90)": {
    muscles: "Rotadores do quadril",
    steps: ["Sentado, uma perna dobrada à frente e outra ao lado, ambas a 90°.","Gire os joelhos para o outro lado trocando a posição.","Mantenha o tronco ereto."],
    mistakes: ["Apoiar as mãos e jogar o tronco para trás.","Movimento brusco."],
  },
  "Alongamento de posterior de coxa": {
    muscles: "Posteriores da coxa",
    steps: ["Em pé, um calcanhar à frente com o joelho estendido.","Leve o quadril para trás inclinando o tronco com a coluna reta.","Segure 20 a 30 segundos e troque."],
    mistakes: ["Arredondar as costas para alcançar o pé.","Balançar (alongamento com molas)."],
  },
};

/** Texto pronto para mandar ao aluno pelo WhatsApp. */
export function exerciseText(x: { name: string; sets?: string | null; rest?: number | null; guide?: Guide | null; instructions?: string | null; video_url?: string | null }) {
  const lines = [`*${x.name}*`];
  if (x.sets) lines.push(`Séries: ${x.sets}${x.rest ? ` · descanso de ${x.rest}s` : ""}`);
  if (x.guide?.steps.length) lines.push("", "Como fazer:", ...x.guide.steps.map((s, i) => `${i + 1}. ${s}`));
  if (x.instructions) lines.push("", x.instructions);
  if (x.guide?.mistakes.length) lines.push("", "Evite:", ...x.guide.mistakes.map(s => `• ${s}`));
  if (x.video_url) lines.push("", `Vídeo: ${x.video_url}`);
  return lines.join("\n");
}
