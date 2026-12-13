// Como fazer e erros comuns de cada exercício da biblioteca do Painel do Personal (pelo nome em exercise-library.ts).
export type Guide = { muscles: string; steps: string[]; mistakes: string[] };

export const GUIDES: Record<string, Guide> = {
  "Remada curvada com barra": {
    muscles: "Costas (dorsal), parte de trás do ombro e bíceps",
    steps: ["Pés na largura do quadril, joelhos levemente dobrados e tronco inclinado à frente com a coluna reta.","Puxe a barra em direção ao umbigo, levando os cotovelos para trás e juntando as escápulas.","Desça a barra controlando até estender os braços, sem perder a posição do tronco."],
    mistakes: ["Arredondar as costas durante a série.","Usar impulso do quadril para subir a barra.","Levantar o tronco a cada repetição."],
  },
  "Remada curvada supinada": {
    muscles: "Costas (dorsal), bíceps e parte de trás do ombro",
    steps: ["Segure a barra com as palmas para cima, na largura dos ombros, tronco inclinado e coluna reta.","Puxe a barra até a parte baixa do abdômen, cotovelos rentes ao corpo.","Desça devagar até estender os braços."],
    mistakes: ["Arredondar a lombar.","Encolher os ombros em direção às orelhas.","Balançar o corpo para ajudar."],
  },
  "Rosca na polia": {
    muscles: "Bíceps e antebraço",
    steps: ["De frente para a polia baixa, segure a barra com as palmas para cima e os cotovelos colados ao corpo.","Dobre os cotovelos levando a barra até a altura do peito.","Volte devagar até quase estender os braços."],
    mistakes: ["Afastar os cotovelos do corpo.","Inclinar o tronco para trás para subir o peso."],
  },
  "Crucifixo máquina (peck deck)": {
    muscles: "Peitoral e ombro (frente)",
    steps: ["Ajuste o banco para as pegadas ficarem na altura do peito, costas apoiadas.","Junte os braços à frente do peito, com os cotovelos levemente dobrados.","Volte abrindo devagar até sentir o peito alongar, sem passar da linha dos ombros."],
    mistakes: ["Soltar o peso de uma vez na volta.","Tirar as costas do encosto.","Abrir além da linha dos ombros."],
  },
  "Supino declinado": {
    muscles: "Peitoral (parte de baixo) e tríceps",
    steps: ["Deite no banco declinado com os pés presos, barra acima do peito.","Desça a barra até a parte de baixo do peito, cotovelos a cerca de 45°.","Empurre de volta até estender os braços."],
    mistakes: ["Quicar a barra no peito.","Fazer sem alguém por perto com carga alta."],
  },
  "Passada caminhando": {
    muscles: "Quadríceps e glúteos",
    steps: ["Halteres ao lado do corpo, tronco ereto.","Dê um passo longo à frente e desça até o joelho de trás quase tocar o chão.","Empurre com a perna da frente e já leve a outra perna para o próximo passo."],
    mistakes: ["Joelho da frente entrando para dentro.","Passo curto demais, jogando o joelho muito à frente do pé.","Inclinar o tronco à frente."],
  },
  "Tríceps testa": {
    muscles: "Tríceps",
    steps: ["Deitado no banco, barra acima do peito com os braços estendidos.","Dobre só os cotovelos, levando a barra em direção à testa.","Estenda os cotovelos de volta, sem mexer os ombros."],
    mistakes: ["Abrir os cotovelos para os lados.","Mover os braços junto em vez de só dobrar os cotovelos.","Descer rápido, sem controle."],
  },
  "Extensão lombar no banco": {
    muscles: "Lombar, glúteos e posterior de coxa",
    steps: ["Apoie o quadril no banco e prenda os pés, braços cruzados no peito.","Desça o tronco com a coluna reta até cerca de 45° a 90°.","Suba até alinhar o tronco com as pernas."],
    mistakes: ["Subir além da linha do corpo (hiperestender).","Fazer o movimento rápido ou com tranco."],
  },
  "Cadeira flexora": {
    muscles: "Posterior de coxa",
    steps: ["Sente com o joelho alinhado ao eixo da máquina e a almofada acima do calcanhar.","Dobre os joelhos puxando a almofada para baixo.","Volte devagar até quase estender as pernas."],
    mistakes: ["Tirar o quadril do banco.","Soltar o peso na volta."],
  },
  "Flexora em pé unilateral": {
    muscles: "Posterior de coxa",
    steps: ["Em pé, apoiado na máquina ou polia, almofada/tornozeleira atrás do calcanhar.","Dobre o joelho levando o calcanhar em direção ao glúteo.","Volte devagar, mantendo a coxa parada."],
    mistakes: ["Mover o quadril para ajudar.","Fazer rápido, sem controle na descida."],
  },
  "Hack machine": {
    muscles: "Quadríceps e glúteos",
    steps: ["Costas e ombros apoiados, pés na plataforma na largura do quadril.","Desça dobrando os joelhos até cerca de 90°, joelhos na direção dos pés.","Empurre a plataforma e suba sem travar os joelhos."],
    mistakes: ["Tirar o quadril do encosto.","Joelhos entrando para dentro."],
  },
  "Rosca Scott": {
    muscles: "Bíceps",
    steps: ["Apoie a parte de trás dos braços no banco Scott, barra nas mãos com as palmas para cima.","Dobre os cotovelos subindo a barra até perto dos ombros.","Desça devagar até quase estender os braços."],
    mistakes: ["Estender totalmente com tranco (sobrecarrega o cotovelo).","Tirar os braços do apoio."],
  },
  "Remada cavalinho": {
    muscles: "Costas (dorsal e meio das costas)",
    steps: ["Pés firmes, joelhos levemente dobrados, tronco inclinado e coluna reta.","Puxe a pegada em direção ao peito, levando os cotovelos para trás.","Volte devagar até estender os braços."],
    mistakes: ["Arredondar as costas.","Levantar o tronco para puxar o peso."],
  },
  "Supino inclinado com barra": {
    muscles: "Peitoral (parte de cima), ombro (frente) e tríceps",
    steps: ["Banco entre 30° e 45°, escápulas encaixadas, pés firmes no chão.","Desça a barra até a parte de cima do peito.","Empurre para cima até quase estender os cotovelos."],
    mistakes: ["Banco muito inclinado.","Quicar a barra no peito.","Tirar o quadril do banco."],
  },
  "Desenvolvimento máquina": {
    muscles: "Ombros e tríceps",
    steps: ["Ajuste o banco para as pegadas ficarem na altura dos ombros, costas apoiadas.","Empurre para cima até quase estender os braços.","Desça devagar até a altura dos ombros."],
    mistakes: ["Arquear demais a lombar.","Travar os cotovelos com força no alto."],
  },
  "Desenvolvimento com barra": {
    muscles: "Ombros e tríceps",
    steps: ["Sentado ou em pé, barra na altura do queixo, pegada um pouco além dos ombros.","Empurre a barra para cima até estender os braços.","Desça controlando até a altura do queixo."],
    mistakes: ["Arquear a lombar para empurrar.","Descer a barra atrás da cabeça sem mobilidade para isso."],
  },
  "Encolhimento com halteres": {
    muscles: "Trapézio",
    steps: ["Em pé, halteres ao lado do corpo, braços estendidos.","Suba os ombros em direção às orelhas.","Segure um instante e desça devagar."],
    mistakes: ["Girar os ombros em círculo.","Dobrar os cotovelos para ajudar."],
  },
  "Supino com pegada fechada": {
    muscles: "Tríceps e peitoral",
    steps: ["Deitado, pegada na largura dos ombros, cotovelos perto do corpo.","Desça a barra até a parte de baixo do peito.","Empurre de volta estendendo os braços."],
    mistakes: ["Pegada fechada demais (força os punhos).","Abrir os cotovelos para os lados."],
  },
  "Supino inclinado no Smith": {
    muscles: "Peitoral (parte de cima) e ombro (frente)",
    steps: ["Banco inclinado (30° a 45°) posicionado para a barra descer na parte de cima do peito.","Destrave a barra e desça controlando.","Empurre para cima e trave a barra no final da série."],
    mistakes: ["Banco mal posicionado (barra descendo no pescoço ou na barriga).","Esquecer de travar a barra no fim."],
  },
  "Crucifixo na polia (banco)": {
    muscles: "Peitoral",
    steps: ["Deitado no banco entre duas polias baixas, uma pegada em cada mão.","Abra os braços com os cotovelos levemente dobrados até alongar o peito.","Junte as mãos acima do peito, como num abraço."],
    mistakes: ["Dobrar demais os cotovelos (vira supino).","Descer além da linha dos ombros."],
  },
  "Barra fixa supinada": {
    muscles: "Costas (dorsal) e bíceps",
    steps: ["Segure a barra com as palmas viradas para você, na largura dos ombros.","Puxe o corpo até o queixo passar a barra.","Desça devagar até estender os braços."],
    mistakes: ["Balançar o corpo para subir.","Descer só metade do movimento."],
  },
  "Levantamento terra no rack": {
    muscles: "Costas, glúteos e posterior de coxa",
    steps: ["Barra apoiada no rack na altura dos joelhos, pés na largura do quadril.","Segure a barra, coluna reta, e suba estendendo quadril e joelhos juntos.","Desça controlando até apoiar a barra de novo."],
    mistakes: ["Arredondar as costas.","Jogar o quadril à frente no alto (hiperestender a lombar)."],
  },
  "Encolhimento com barra": {
    muscles: "Trapézio",
    steps: ["Em pé, barra à frente das coxas, pegada na largura dos ombros.","Suba os ombros em direção às orelhas.","Segure um instante e desça devagar."],
    mistakes: ["Girar os ombros.","Usar impulso das pernas."],
  },
  "Rosca direta com halteres": {
    muscles: "Bíceps",
    steps: ["Em pé, halteres ao lado do corpo com as palmas para frente.","Dobre os cotovelos subindo os dois halteres juntos.","Desça devagar até estender os braços."],
    mistakes: ["Balançar o tronco.","Afastar os cotovelos do corpo."],
  },
  "Rosca martelo na polia": {
    muscles: "Bíceps e antebraço",
    steps: ["De frente para a polia baixa com a corda, palmas viradas uma para a outra.","Dobre os cotovelos subindo a corda, cotovelos colados ao corpo.","Volte devagar até estender os braços."],
    mistakes: ["Mover os cotovelos para frente.","Inclinar o tronco para trás."],
  },
  "Agachamento frontal com barra": {
    muscles: "Quadríceps e glúteos",
    steps: ["Barra apoiada na frente dos ombros, cotovelos altos, pés na largura dos ombros.","Desça com o tronco ereto até as coxas ficarem paralelas ao chão (ou o quanto conseguir com a coluna reta).","Suba empurrando o chão, mantendo os cotovelos altos."],
    mistakes: ["Deixar os cotovelos caírem (a barra rola).","Joelhos entrando para dentro.","Inclinar o tronco à frente."],
  },
  "Bom dia com barra (good morning)": {
    muscles: "Posterior de coxa, glúteos e lombar",
    steps: ["Barra nas costas, pés na largura do quadril, joelhos levemente dobrados.","Leve o quadril para trás inclinando o tronco com a coluna reta.","Volte à posição em pé contraindo os glúteos."],
    mistakes: ["Arredondar as costas.","Começar com carga alta: é um exercício técnico."],
  },
  "Abdominal no banco inclinado": {
    muscles: "Abdômen",
    steps: ["Deite no banco inclinado com os pés presos, mãos ao lado da cabeça ou cruzadas no peito.","Suba o tronco enrolando a coluna até perto das coxas.","Desça devagar sem deixar o tronco cair."],
    mistakes: ["Puxar a cabeça com as mãos.","Descer de uma vez."],
  },
  "Abdominal declinado": {
    muscles: "Abdômen",
    steps: ["Deite no banco declinado com os pés presos.","Enrole o tronco para cima, aproximando o peito das coxas.","Volte controlando até perto do banco."],
    mistakes: ["Puxar o pescoço.","Fazer o movimento com tranco."],
  },
  "Elevação de pernas deitado": {
    muscles: "Abdômen (parte de baixo)",
    steps: ["Deitado de barriga para cima, mãos ao lado do corpo ou sob o quadril.","Suba as pernas estendidas até ficarem perpendiculares ao chão.","Desça devagar sem encostar os pés no chão e sem tirar a lombar do apoio."],
    mistakes: ["Arquear a lombar na descida.","Usar impulso para subir as pernas."],
  },
  "Abdominal oblíquo": {
    muscles: "Oblíquos e abdômen",
    steps: ["Deitado de lado ou de barriga para cima com os joelhos dobrados e tombados para um lado.","Suba o tronco de lado, aproximando a costela do quadril.","Desça devagar e troque de lado ao fim da série."],
    mistakes: ["Puxar a cabeça com as mãos.","Fazer rápido, sem contrair o abdômen."],
  },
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
