# Auditoria Aethra após ataque por arrasto

Status: pendente. Pontos guardados a pedido do proprietário para corrigir depois da personalização visual. Esta lista não significa que as correções já foram implementadas.

Versão: 02ff1d929368be1b8fd6bfe608a079c12c1baa3f. Site auditado: https://nexusproject.marioserafim.com.br/. Análise somente leitura; nenhuma alteração no jogo.

## Método e limites

Revisão em três frentes: UI/QA, Gameplay/IA e Design/Balanceamento. Verificações isoladas em contextos novos de navegador, sem dados pessoais existentes. Chromium móvel emulado, 320×568, 390×844 e 844×390: entrada normal em partida sem erros de JavaScript ou overflow horizontal. Não foi usado aparelho físico. Não repetimos a suíte inteira já validada para o mesmo commit; os diagnósticos abaixo são adicionais.

## Prioridades

### 1. Recuperação de save inválido — corrigir primeiro

Confirmado no navegador publicado em contexto isolado. Uma partida com ID de carta válido, mas modifiers:null em um Lacaio, é oferecida em Continuar partida. Ao continuar, aparece erro `Cannot read properties of null (reading 'reduce')`; a arena desaparece e o corpo fica vazio. Origem: validação parcial em src/AethraShell.tsx:45–56; restoreMatch em src/game/aethra/engine.ts não valida todos os campos antes de renderizar.

Melhoria: validar estrutura, tipos e limites; migrar formatos antigos explicitamente e oferecer nova partida/recuperação com mensagem, sem tela branca. Não é evidência de falha em todo save normal.

### 2. Aviso de salvamento indisponível

Confirmado no navegador com Storage.setItem lançando QuotaExceededError. O lobby oferece Continuar partida em memória; após reload o botão desaparece e o save é null. Nenhum aviso de persistência. Origem: writeLocal ignora falhas (src/AethraShell.tsx:59–60) e save atualiza setSaved mesmo sem gravação (:137–140).

Melhoria: resultado explícito de sucesso/falha e aviso persistente enquanto a partida estiver apenas em memória. Exportar/importar partida pode ser uma evolução posterior.

### 3. Informações essenciais das cartas e arma

Editor de deck: código src/AethraShell.tsx:104–111 mostra custo/tipo/Timbre/nome/texto, mas omite ataque, vida e durabilidade, armazenados separadamente no catálogo. Evidência estática forte.

Arma equipada: confirmado em navegador móvel com Lâmina de Trilha e durabilidade restante 1. O HUD não mostra nome, ataque ou durabilidade restante; Ler no Herói abre a ficha do Herói, não a arma. Core está em src/AethraGame.tsx:199–218; leitura em :503–515.

Melhoria: mostrar atributos nas fichas do acervo e estado atual da arma perto do Herói. Depois, curva de custos e composição resumida do deck.

### 4. Leitura e acessibilidade no celular

Confirmado por medidas DOM em 390×844: Ler unidade 19×19px, Ler Herói 16×16px, Atacar com arma 22×22px (src/aethra-game.css:39–65). Estão perto de controles de ataque. Aumentar área tocável sem necessariamente aumentar o ícone.

Confirmado: unidade Patrulheiro de Rocha visível com ataque/vida 3/3, mas aria-label contém apenas nome/posição. A prévia também omite esses atributos do nome acessível. Completar descrição com ataque, vida e prontidão; dados de arma igualmente acessíveis. Evidência: auditoria-ui-pos-ataque.json e auditoria-pos-ataque-weapon.png.

### 5. Orientação e feedback das ações

Melhoria de usabilidade por inspeção: ensinar o ataque por arrasto e a alternativa por toque na primeira partida. Quando uma soltura falha por coluna bloqueada, atacante indisponível ou destino inválido, informar o motivo de forma breve, sem mudar regras. O fluxo atual cancela a seleção sem explicação específica em dropAttack.

### 6. Resumo pós-partida e equilíbrio

Adicionar resumo local enxuto de rodadas, PV finais e razão da derrota quando os dados existirem; atalhos jogar novamente e ajustar deck. Não requer contas ou servidor.

Simulações históricas do mesmo motor sugerem investigar vantagem dos monocolores/Vibracional e frequência de fadiga (scripts/balance-aethra-phase3.md:10–15). São resultados IA contra IA, não taxas humanas nem diagnóstico causal. Fazer playtest humano com decks fixos e iniciativa alternada antes de alterar atributos, Ressonância ou Desgaste.

## Continuidade e documentação

docs/aethra/README.md ainda afirma que motor, IA e interface precisam ser implementados, embora já estejam integrados. Atualizar esse estado em uma futura alteração documental.

O service worker não oferece aviso de nova versão; um mecanismo de atualização no lobby, preservando o save, reduziria a necessidade de instruir o usuário a fechar abas. Não forçar recarga durante uma partida.

## O que está sólido nesta revisão

Ataque por arrasto e toque usam legalActions e validação final de applyAction; não encontramos novo caminho para ataque ilegal por turno/prontidão/coluna. Dedo dono e cancelamento foram protegidos. Nexus clássico não foi alterado. Nenhuma necessidade identificada de multiplayer, banco, conta ou serviços pagos para resolver os achados.

## Evidências

- auditoria-persistencia.jsonl: tela branca com save inconsistente e perda de progresso quando gravação é bloqueada.
- auditoria-layout.jsonl e capturas auditoria-layout-*.png: dimensões e erros dos três viewports.
- auditoria-ui-pos-ataque.json e auditoria-pos-ataque-weapon.png: informações ausentes, rótulos e tamanhos dos controles.
- Logs da entrega anterior do mesmo commit: 68 testes unitários, 45 testes móveis e 14 testes online aprovados; multitouch CDP não é validação em Safari físico.
