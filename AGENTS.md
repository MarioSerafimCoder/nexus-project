# Nexus Project

A sessão principal coordena produto e engenharia. Use os seis especialistas de `.codex/agents/` para trabalho especializado, com no máximo três threads simultâneas e um responsável por arquivo quando houver edição paralela. Os perfis apontam para as skills locais em `.agents/skills/`.

- Mantenha as regras, os baralhos e a IA em `src/game/`, independentes de React. Interface e IA devem usar as ações válidas do motor.
- Preserve o jogo solo, as cartas originais e a persistência local. Mantenha dependências pequenas e segredos fora do Git.
- Antes de entregar alterações jogáveis, execute `npm test` e `npm run build`. Verifique no navegador os fluxos de partida e layout móvel afetados.
- A publicação deste projeto usa apenas o Worker `nexus-project` e o host `nexusproject.marioserafim.com.br`.
