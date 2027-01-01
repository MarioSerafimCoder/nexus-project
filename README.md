# Aethra Card Game · Nexus Project

O lobby abre em **Duelo de Timbres**, o modo Aethra. Escolha o nível da IA, monte um deck no acervo e retome a partida salva neste navegador. O botão **Nexus clássico** mantém o jogo anterior disponível com seu próprio armazenamento.

No Aethra, uma unidade pronta pode atacar ao ser arrastada até um inimigo destacado. Soltar fora de um alvo válido ou cancelar o gesto não executa o ataque. Também é possível tocar na unidade e depois no alvo; o ataque ao Herói continua respeitando o bloqueio da coluna oposta.

O modo Aethra usa 16 cartas por deck, até duas cópias de cada carta e até dois Timbres. A abertura garante um Lacaio de custo 1. A Reserva acumula até 2 Ekhon e pode pagar Feitiços. A cada 5 pontos de Ekhon pagos, o jogador sofre 1 de Desgaste, desde que o pagamento não seja letal. As regras e a IA estão em `src/game/aethra/`.

Na revisão local de equilíbrio, o Contrafluxo concede 1 Ekhon adicional a quem joga em segundo nos três primeiros turnos próprios. Cenários custam 1 Ekhon.

Na revisão local de fluidez, **Opções e regras** permite escolher a velocidade das partidas e ativar o encerramento automático quando não houver outras ações legais. Durante a partida, confira a previsão de custos, Desgaste e consequências dos alvos antes de jogar. A Reserva pode ser ajustada no pagamento de cada Feitiço.

Na fase 3, a posição oposta determina se um Lacaio pode atacar diretamente o Herói. O catálogo ganhou cinco Lacaios iniciais. A Convergência pode usar outro Timbre jogado no turno ou exaurir um Lacaio aliado pronto de outro Timbre. A Ressonância recompensa a segunda carta do mesmo Timbre nos decks monocolores, e usar o desconto de um Cenário reduz o Desgaste de quem o colocou. Confira os [resultados da fase 3](scripts/balance-aethra-phase3.md).

Os resultados históricos da fase 1 estão em `scripts/balance-aethra.json`. Para medir a versão local atual, execute `npm run simulate:aethra -- --output scripts/balance-aethra-phase3.json`. O ensaio alterna a iniciativa entre os cinco decks padrão, incluindo espelhos, com IA Normal e Difícil. Use `--seeds` e `--hard-seeds` para ajustar as amostras e `--mono` para medir decks de um Timbre contra os decks padrão.

Use `npm test` para os testes do motor e `npm run test:aethra` para os ensaios das regras. O build e a publicação seguem os comandos descritos abaixo.

## Nexus clássico

Jogo de cartas por turnos em português. A Vanguarda Prisma e a Forja Rubra disputam um duelo solo contra uma IA local. A instalação como PWA e o modo offline ficam disponíveis após o primeiro carregamento do build de produção. A partida atual é salva no navegador.

O lobby abre em cada visita. Em **Jogar partida**, escolha Fácil, Normal ou Difícil e inicie o duelo. **Deck** permite montar e salvar uma lista com o acervo completo. **Opções** controla a redução de animações e a confirmação de reinício. Use **Continuar partida** para retomar o duelo salvo.

O deck aceita 16 cartas, até 4 cópias por carta e exige uma unidade de custo 1. Cartas de ambas as facções podem ser combinadas. O deck e as preferências ficam neste navegador e afetam novas partidas.

A experiência de partida é mobile-first, com arena vertical, mão de cartas na base e ações por toque. O desktop usa a mesma composição adaptada. Toque numa carta para ampliá-la e novamente na carta ampliada para jogá-la quando possível. Táticas com vários alvos exigem escolher o destino. Deslize a carta ampliada para baixo, toque fora dela ou pressione Esc para devolvê-la à mão. Em campo, unidades aparecem como miniaturas com ataque, vida e moldura de Guarda; um brilho verde indica cartas jogáveis e unidades prontas para agir no turno atual.

## Desenvolvimento

Com Node.js 22.12 ou mais recente, rode `npm ci` e `npm run dev`. Use `npm test` para verificar as regras e `npm run build` para gerar `dist/`. `npm run preview` serve esse build localmente.

Para os testes móveis automatizados, instale os navegadores com `npx playwright install chromium webkit` e rode `npm run test:e2e`.

## Simulação de equilíbrio

Execute `npm run simulate -- --seeds=2000` para comparar os baralhos reais e o espelho, alternando quem começa para cada semente. Use `--mode=real` ou `--mode=mirror` para limitar o ensaio, `--start=1` para escolher a primeira semente e `--max-actions=300` para o limite de ações.

O resultado JSON informa vitórias por iniciativa, ações inválidas e partidas interrompidas pelo limite. O ensaio usa a mesma IA nos dois lados e não estima a taxa de vitória de jogadores humanos. A referência anterior à busca de vitória está em `scripts/balance-baseline.json`, no commit `d2821cb`.

Para testar bônus de abertura apenas na simulação, use `--variant=second-energy` (1 energia temporária no primeiro turno de quem começa em segundo) ou `--variant=second-card` (uma compra extra nesse turno). A opção padrão é `current` e o jogo publicado mantém suas regras.

Os resultados da fase 03 estão em `scripts/balance-phase3.json`. A compra extra reduz a vantagem de iniciativa nas simulações e aumenta a fadiga. A decisão sobre adotá-la fica para os testes com jogadores.

## Fase 04 — Testes com jogadores

Em **Testes**, inicie voluntariamente uma partida de equilíbrio. O ensaio alterna as regras atuais e uma compra extra para quem começa em segundo, com a iniciativa distribuída entre jogador e IA. Ao terminar, use **Avaliar partida** para atribuir uma nota opcional. **Exportar CSV** gera os resultados locais para compartilhamento consentido. O jogo normal mantém as regras atuais.

O [protocolo de playtest](docs/phase-04-playtest.md) descreve a coleta e os critérios de decisão. Os resultados ficam neste navegador e não são enviados automaticamente.

No Cloudflare, o Worker de arquivos estáticos `nexus-project` está ligado à branch `main` pelo Workers Builds. O build roda `npm test && npm run build` antes de publicar. Para publicação manual com uma sessão Cloudflare autorizada, rode `npm run build` e `npx --yes cf@1.4.0 deploy ./dist`. O endereço de produção é [nexusproject.marioserafim.com.br](https://nexusproject.marioserafim.com.br/).

## Decisão de motor

O [Hearthstone.js](https://github.com/LunarTides/Hearthstone.js) separa alguns módulos de combate, eventos e cartas. `Game`, `Player`, `Card`, `attack.ts` e `ai.ts` oferecem referências conceituais para estado, turnos, recursos, baralho, mão, efeitos, seleção de alvos, decisão da IA e fim de jogo. O fluxo principal depende de prompts de terminal, do estado global `game`, de módulos de arquivos e áudio e de ferramentas Bun ou Node.js. Seu `package.json` declara GPL-3.0-or-later. Distribuir uma adaptação exige compatibilizar a licença e disponibilizar o código-fonte correspondente conforme a GPL.

O Nexus usa um motor TypeScript original. Para este escopo, modelar ações e efeitos diretamente em `src/game/` tem custo menor que isolar o runtime de terminal e adaptar o sistema de cartas existente a uma interface de navegador. Os dois baralhos de 16 cartas, as regras e a IA compartilham o mesmo catálogo e as mesmas transições.

## Estúdio

Seis perfis locais do Codex e sete skills ficam em `.codex/agents/` e `.agents/skills/`. A configuração permite até três especialistas simultâneos. Game Designer e UI Engineer usam `gpt-6.2-sol` com esforço alto. Gameplay Engineer, Balance Designer e AI Engineer usam `gpt-6.3-astra` com esforço alto. QA Engineer usa `gpt-6.3-astra` com esforço médio. A disponibilidade desses modelos e esforços foi conferida no catálogo da CLI instalada.

Para ativar a configuração e os perfis em uma sessão nova, abra este diretório como projeto confiável no Codex. A CLI usa a confiança do diretório para habilitar `.codex/config.toml`.

Os perfis e skills são textos próprios, orientados por estas referências:

| Referência | Licença declarada | Aplicação |
| --- | --- | --- |
| [GameStudio](https://github.com/bullish0x/GameStudio) | MIT | Responsabilidades de gameplay, sistemas, IA e interface |
| [Awesome GameDev Agent Skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Apache-2.0 | Regras e orçamento de poder para cartas, playtest web |
| [wshobson/agents](https://github.com/wshobson/agents) | MIT | Testes de transições em JavaScript e TypeScript |
| [game-dev-skills](https://github.com/ThiagoFdaSLopes/game-dev-skills) | MIT | Roteiro de QA e registro de evidências |

Arte provisória em `public/cards.jpg`, gerada pelo ImageGen com um atlas de seis ilustrações sci-fi de máquinas e cristais. As cartas referenciam as células do atlas pelos índices em `src/game/cards.ts`.
