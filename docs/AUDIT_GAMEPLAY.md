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

## Ajustes de apresentação

- O painel identifica a ação da IA, a carta ou atacante, o alvo e as mudanças públicas de PV, ataque, equipamento, Reserva e efeitos de turno. A regra de armas e cenários aparece junto da jogada. Outras regras ficam disponíveis ao abrir o detalhe da carta.
- A próxima ação aguarda uma janela de leitura proporcional ao texto. A janela normal vai de 1,3 a 4,5 segundos e a rápida de 0,85 a 2,2 segundos. A animação ocorre dentro dessa janela sempre que possível. O movimento reduzido mantém o tempo de leitura.
- O jogador pode pausar e retomar a IA. O histórico conserva os oito eventos mais recentes e acompanha a partida salva. Ao retomar um turno da IA, a última ação pública recebe uma nova janela de leitura. Cartas ocultas não são identificadas no histórico.
- A retomada de uma partida evita repetir a distribuição inicial. As regras, os valores das cartas e a escolha de ações da IA permanecem iguais.

## Verificação e limites

Os testes automatizados cobrem explicações de ataques e ações sem dano, sequência, pausa, retomada e informações ocultas. As verificações de interface incluem Chromium desktop e móvel e WebKit iPhone emulado. As telas foram inspecionadas em dimensões móveis e desktop.

Nesta revisão, `npm test` passou com 79 testes e `npm run build` concluiu sem erros. A suíte Playwright passou com 194 testes e 19 casos ignorados conforme a configuração dos projetos.

As janelas são estimativas de leitura. A velocidade adequada para diferentes pessoas ainda precisa ser avaliada em partidas com jogadores reais, especialmente em celulares e com leitores de tela.
