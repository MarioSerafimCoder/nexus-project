# Aethra Card Game — Núcleo mecânico proposto

Versão 0.2 · implementação digital · limiar 5 em validação de partidas

## Direção

O briefing estabelece Ekhon ambiental, cinco Timbres permanentes, limites biológicos, cooperação e a possibilidade de atuação de Não Despertos com ferramentas. As regras abaixo são uma interpretação para prototipagem, sujeita à conferência com o livro. Os nomes das cartas e seus efeitos são propostas de jogo.

O MVP seleciona **Reserva de Ekhon com Cenários** e **Convergência com deck de dois Timbres**. A primeira frente torna a economia e o ambiente decisões visíveis. A segunda dá valor à cooperação sem trocar o Timbre de um indivíduo. Sobrecarga e Preparos ficam especificados para ensaios posteriores. A primeira versão não utiliza janelas de resposta.

## Preparação

- Cada lado escolhe um Herói de 18 PV, com um único Timbre permanente, que fica fora do deck. O Timbre do Herói é o principal do deck. Escolha até um Timbre secundário distinto e cartas neutras de Não Despertos ou Artefatos. O segundo Timbre pertence aos aliados representados pelas cartas, não ao Herói.
- Deck de 16 cartas, até 2 cópias por identificador. Inclua ao menos 1 Lacaio de custo 1 de um dos Timbres permitidos ou neutro. Heróis não entram nas 16 cartas. Os dois jogadores usam os mesmos limites.
- Embaralhe, sorteie quem começa e dê 4 cartas a cada lado. **A mão inicial sempre contém pelo menos 1 Lacaio de custo 1.** Após embaralhar, retire um Lacaio elegível para a mão e complete as outras 3 cartas do topo do baralho restante. A carta sai do próprio deck, sem criar cópias. A compra normal do início do turno continua valendo para ambos os lados. Não há mulligan no primeiro ensaio. A mão comporta 7 cartas. O campo comporta 4 Lacaios por lado, 1 Arma equipada por Herói e 1 Cenário global.
- Cada jogador começa com Reserva 0 e Desgaste 0. Ekhon disponível começa em 0. A capacidade de cada jogador começa em 0 e cresce 1 no início de cada turno próprio, até 10.

## Fluxo do turno

1. No início do turno próprio, expire o Cenário devido, aumente a capacidade até 10 e reponha o Ekhon disponível à capacidade. Zere as marcas de Convergência, desconto e ataque do Herói. Lacaios aliados ficam aptos a atacar. Resolva uma compra.
2. Durante a ação, jogue cartas e ataque em qualquer ordem legal. Não há prioridade alternada nem confirmação do defensor. A interface mostra custos efetivos, Ekhon, Reserva, Desgaste e Cenário ativo.
3. Ao encerrar, expire bônus de fim de turno. Transfira automaticamente Ekhon não gasto para a Reserva até o limite de 2. Descarte o excedente. A Reserva restante persiste. Zere o Ekhon disponível.

O primeiro jogador também compra no início do primeiro turno. A capacidade é individual e cresce por turno próprio, sem exceder 10.

## Ekhon, Reserva e Desgaste

- O Ekhon de cada turno representa absorção do ambiente. A capacidade é o limite seguro de absorção do protótipo. Não existe geração a partir de cartas.
- A Reserva armazena no máximo 2 Ekhon não utilizados no fim do turno. Só Feitiços podem gastá-la. Ao jogar um Feitiço, escolha quanto pagar da Reserva, de 0 até o menor valor entre seu saldo e o custo efetivo. O restante sai do Ekhon disponível. Outros tipos pagam integralmente em Ekhon disponível.
- A cada 5 unidades efetivamente pagas, somando Ekhon e Reserva, o Herói perde 1 PV por Desgaste. Acumule o resto de 0 a 4 entre turnos. Por exemplo, com Desgaste 4, pagar 2 causa perda de 1 PV e deixa resto 1. O pagamento é inválido se esse Desgaste reduziria o Herói a 0 PV. O custo e o Desgaste são aplicados antes do efeito da carta.
- Descontos reduzem o pagamento real e não geram Reserva. Cura não remove o resto de Desgaste. O valor de PV abstrai a reserva biológica e a perda progressiva, e as sequelas específicas são representadas por limitações e efeitos das cartas. O limiar 4 permanece disponível nos ensaios comparativos.

O ensaio do limiar 5 com Reserva máxima 2 e abertura garantida está no relatório 11. A regra foi incorporada ao modo digital Aethra.
- Exemplo de decisão. Com 3 Ekhon disponíveis e Reserva 1, jogar um Lacaio de custo 3 deixa a Reserva intacta. Passar sem gastar pode elevar a Reserva a 2, permitindo pagar parte de um Feitiço futuro. Os 3 Ekhon excedentes não se acumulam.

## Cenários

Um Cenário custa Ekhon e ocupa a posição global. Ao resolver, substitui e descarta o anterior. Seu texto favorece um Timbre específico. O primeiro Lacaio ou Feitiço desse Timbre que cada jogador efetivamente jogar em seu próprio turno, com custo impresso de pelo menos 2, custa 1 Ekhon a menos, até o mínimo de 1. A marca de desconto é individual e reinicia no turno próprio. Um custo 1 não consome a marca. O desconto não vale para Armas ou Cenários e não se acumula com outro Cenário.

A marca pertence ao jogador e ao turno, independentemente da instância do Cenário. Substituir ou jogar outro Cenário no mesmo turno não recupera a marca. Apenas uma jogada válida que receba o desconto a consome.

O Cenário expira no início do segundo turno próprio subsequente de quem o jogou. Se foi jogado no turno próprio 3, permanece durante o turno próprio 4 e expira no início do 5. Substituição encerra seu efeito imediatamente e não restaura o anterior. O benefício vale para ambos os lados.

## Convergência

Alguns Feitiços têm a palavra-chave **Convergência** e um bônus explícito. Antes de jogar o Feitiço, confira se existe um Lacaio aliado de Timbre diferente ou se já foi jogada neste turno uma carta aliada de Timbre diferente. Herói, cartas neutras e o próprio Feitiço não contam. Registre o Timbre das cartas jogadas mesmo que o Lacaio depois saia do campo.

Se a condição estiver satisfeita e o jogador ainda não tiver ativado Convergência no turno, resolva o efeito base e depois o bônus. Cada jogador ativa no máximo uma vez em seu turno. Uma carta sem a palavra-chave nunca dispara o bônus. Se o jogo terminar com o efeito base, não resolva o bônus. Se o alvo do bônus deixou de existir, ignore essa parte. Não há efeito que recupere Ekhon, Reserva ou a marca de Convergência.

Exemplo. Jogue um Lacaio Cinético e depois um Feitiço Térmico marcado. O Feitiço resolve o efeito base e seu bônus. O Herói Térmico mantém seu Timbre. Dois Feitiços Térmicos seguidos não satisfazem a condição sozinhos.

O cânone admite cooperação entre Timbres iguais ou distintos. Neste MVP, apenas pares distintos ativam a palavra-chave. Uma futura variante de Convergência de mesmo Timbre exigiria um gatilho cooperativo explícito e teste separado.

Para resolver uma jogada, valide alvo, espaço e pagamento antes de mudar o estado. Calcule a condição de Convergência a partir do estado anterior à jogada. Retire a carta da mão, pague e aplique o Desgaste, registre seu Timbre e resolva o efeito base. Se houver bônus elegível, consuma a marca e resolva o bônus. F01 tem como alvo o herói inimigo para o bônus. F02, F04 e F05 mantêm o alvo original, se ainda existir. F03 compra do deck mesmo vazio e aplica fadiga quando necessário. Uma carta comprada só encontra a mão após a retirada da carta jogada.

## Tipos de carta e combate

| Tipo | Momento e resolução |
| --- | --- |
| Herói | Escolhido na preparação, com 18 PV e Timbre fixo. Chegar a 0 PV encerra a partida. Pode atacar uma vez por turno quando equipado com Arma de ataque positivo. |
| Lacaio | Pague o custo e coloque em uma das 4 posições livres. Resolva o efeito de entrada, quando houver. Pode atacar a partir do próximo turno próprio, uma vez por turno. Campo cheio impede jogar. |
| Feitiço | Pague com Ekhon e/ou Reserva e escolha alvo válido antes de jogar. Resolva o texto e a eventual Convergência, depois descarte. Sem alvo válido, não pode ser jogado. |
| Arma | Pague Ekhon e equipe o Herói. Substitua e descarte a arma anterior. Ao declarar um ataque, use o ataque da Arma e consuma 1 de durabilidade após a troca. Ao chegar a 0, descarte-a. Equipar outra Arma não reinicia o ataque do Herói. |
| Cenário | Pague Ekhon e substitua o Cenário global. A duração e o desconto seguem a seção Cenários. |

Um ataque pode mirar um Lacaio inimigo ou o Herói inimigo. Lacaio contra Lacaio causa dano simultâneo pelos ataques atuais. Herói contra Lacaio recebe a retaliação do Lacaio simultaneamente. Ataques ao Herói não recebem retaliação. Ataque e durabilidade são consumidos mesmo se a troca destruir o alvo. Lacaios a 0 PV são descartados. Ações inválidas não pagam custos nem alteram o estado.

A entrada de um Lacaio continua válida quando seu efeito não tem alvo. Nesse caso, ignore apenas o efeito de entrada. Feitiços exigem o alvo indicado, quando houver. Cura pode mirar um aliado com vida cheia e não ultrapassa o máximo. Modificadores temporários de ataque somam-se e respeitam o piso 0. Ao expirar, remova somente o modificador correspondente.

A cura não excede o PV máximo impresso. Compre uma carta do topo por compra. Se a mão tiver 7, descarte a carta comprada. Se o deck estiver vazio, a primeira tentativa causa 1 de dano por fadiga, a segunda 2 e assim por diante. Aplique cada tentativa separadamente e interrompa se houver derrota. PV do Herói a 0 encerra após a resolução simultânea, com empate se ambos chegarem a 0. Não há retorno de cartas descartadas neste protótipo.

## Frentes adiadas

**Sobrecarga.** Hipótese para um ensaio separado. Uma vez por turno, o jogador poderia absorver do ambiente até 2 Ekhon além da capacidade segura para pagar um único efeito. Cada ponto excedente custaria 2 PV adicionais e contaria como gasto para o Desgaste. Rejeite a ação se o custo total for letal. O limite ambiental extra é 2 por turno, sem guardar o excedente na Reserva. O custo representa a tolerância física e pode receber sequelas específicas em teste posterior. A versão MVP não permite ultrapassar a capacidade.

**Preparos Táticos.** Hipótese para um ensaio separado. Pague 2 Ekhon no próprio turno para baixar um Preparo identificado como tal, com gatilho escrito e público, por exemplo “após um inimigo declarar ataque ao Herói, reduza esse dano em 2”. Máximo 1 Preparo ativo por lado, expira no fim do próximo turno adversário e dispara uma vez automaticamente após a declaração e antes do dano. Se vários efeitos coincidirem, resolva primeiro os do jogador ativo e depois os do defensor. Não há confirmação manual nem reativação. Preparo não integra os cinco tipos do MVP.

## Limites e casos de borda

- Nenhum efeito do protótipo gera recursos, recarrega Reserva ou devolve cartas ao deck. Reserva só recebe Ekhon que já existia e desconto nunca reduz um custo abaixo de 1. Convergência tem limite de uma ativação por turno. Assim, as cartas do protótipo não formam um ciclo infinito de energia.
- Um Feitiço marcado sem outro Timbre resolve somente o texto base. Neutros não acionam Convergência. Não é permitido escolher como secundário o mesmo Timbre principal.
- Se houver perda de PV por Desgaste, ela ocorre antes da cura do Feitiço. Se o pagamento seria letal, a ação é bloqueada. Uma compra por efeito pode causar fadiga e encerrar a partida.
- Uma jogada pode receber desconto ou pagar com Reserva, quando elegível. O desconto determina o custo primeiro. O jogador escolhe a divisão do pagamento depois de verificar o custo efetivo.
- As reduções de ataque de L04 e F04 terminam no início do próximo turno do controlador do efeito. A duração não depende do controlador do alvo.
- Com 1 PV, Desgaste 4 e nenhum ataque disponível, todo pagamento positivo pode ser ilegal. O jogo permite encerrar o turno e segue com compra e fadiga normalmente. Registre esses turnos sem escolha para avaliar o limiar de Desgaste.
- A duração de 5 a 8 minutos e o valor do limiar de Desgaste são hipóteses de teste. Registre iniciativa, gasto, Reserva e duração antes de ajustar números.
