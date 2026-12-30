---
name: typescript-testing
description: Verificar regressões do motor TypeScript com testes Node deliberadamente pequenos.
---

- Use `node:test` e `node:assert/strict`. Prefira estados pequenos e sementes fixas. Teste transições observáveis e ações rejeitadas.
- Rode `npm test` e `npm run build`. Ao alterar regras, cubra pelo menos a regressão observada e confirme que partidas ainda chegam a um resultado.
