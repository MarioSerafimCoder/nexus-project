# Auditoria de gameplay do Aethra

## Diagnóstico

O fluxo anterior misturava a espera da IA com a duração dos efeitos visuais. Na velocidade Normal, a primeira ação aguardava 500 ms e as seguintes 280 ms antes da animação. Na velocidade Rápida, eram 240 ms e 120 ms. Com movimento reduzido, o combate podia terminar em 180 ms.

A interface mostrava impactos de PV e a entrada de unidades, mas melhorias de atributos, equipamentos, cenários, compras e efeitos de fim de turno nem sempre tinham uma explicação legível. Efeitos transitórios não ofereciam uma forma de recuperar o lance perdido. A retomada de uma partida também podia reproduzir a compra inicial.

## Amostra de simulação

O comando abaixo compara 20 partidas por dificuldade, com sementes de 1 a 20 e alternância de iniciativa. Os dois lados são agentes. A amostra descreve a densidade de ações, sem medir a compreensão de jogadores humanos.

~~~powershell
node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/aethra-flow-audit.mjs
~~~

Na versão auditada, a IA Normal realizou 436 ações em 148 turnos encerrados. As ações incluem as de um eventual turno final sem encerramento. Houve 160 cartas jogadas sem alteração imediata de PV dos dois Heróis ou dos Lacaios do jogador. Essa medida inclui efeitos úteis em outros atributos e no campo da IA. A maior sequência chegou a 7 ações na dificuldade Normal e 8 na Difícil.

## Apresentação atual

- A arena mantém a arte visível, com posições vazias discretas e destaques na origem e no alvo. Ataques usam trajetória e impacto, e feitiços mostram um selo breve. Os valores alterados aparecem junto à peça.
- O histórico e a pausa ficam em controles opcionais. O status acessível mantém os detalhes disponíveis para leitores de tela.
- O intervalo mínimo por ação varia com o tipo e a quantidade de efeitos. Na velocidade normal, vai de 850 a 1.305 ms e na rápida de 520 a 815 ms. Animações mais longas ainda precisam terminar antes da próxima ação.
- No celular, a mão forma um leque. Quando as cartas excedem a largura disponível, a mão pode ser deslizada ou navegada pelos controles.
- Em retrato, a arena usa a ilustração vertical fornecida. A barra da mão mantém a altura durante a seleção e as previsões ficam fora dos retratos.
- Os controles de pausa e histórico da IA ficam acima do campo em retrato, deixando os Lacaios adversários acessíveis ao toque.
- A retomada preserva a partida e o histórico. As regras, os valores das cartas e a escolha de ações da IA permanecem iguais.

## Verificação e limites

Os testes cobrem sequência, pausa, retomada, informações ocultas, alvos e a mão móvel. A interface foi verificada em Chromium e WebKit emulados e em desktop. A percepção de fluidez em aparelhos físicos ainda precisa de avaliação com jogadores.

## Auditoria de iOS

| Cenário | Defeito reproduzido | Correção |
| --- | --- | --- |
| WebKit em retrato, 320 × 480, com oito cartas, unidades e cenário ativo | O tamanho mínimo da mesa forçava rolagem e tirava o cabeçalho e o acesso ao lobby da área visível ao entrar no combate. | A mão e os retratos ocupam menos altura nessas telas. Alvos, lobby e botão de turno ficam acessíveis. |
| WebKit com arrasto em curso e evento de ocultação da página | A mira ou representação da carta podia permanecer ativa e aceitar uma soltura após a interrupção. | A interface cancela o gesto ao ocultar a página, sair dela, perder o foco ou girar a tela. |
| WebKit com partida salva e resposta HTTP 503 ao recarregar | A tela de erro impedia retomar a partida armazenada. | O service worker já ativo abre a versão em cache em caso de falha de rede ou resposta 5xx. |
| Toque prolongado sobre o nome ou a descrição da carta | O usuário relatou que o Safari selecionava texto durante a tentativa de arrastar. | A área de combate bloqueia seleção de texto e menus de toque prolongado. O teste de arrasto com pausa antes da soltura passou no Chromium móvel. |

O Playwright em Windows exercita o motor WebKit e toques simples. Os testes de interrupção usam eventos de ponteiro e simulam a ocultação. Arrasto nativo no Safari de um iPhone físico, suspensão do app pelo iOS e abertura pelo ícone da tela inicial precisam de verificação no próprio aparelho.
