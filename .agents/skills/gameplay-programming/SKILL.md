---
name: gameplay-programming
description: Implementar estado, turnos, combate e efeitos no motor independente da interface.
---

- Defina a ação e seus alvos em `legalActions`. Aplique a transição em `applyAction` sem mutar o estado de entrada. Use a mesma superfície na UI e na IA.
- Trate o caso inválido como ausência de mudança. Verifique custos, autoria do turno, posições ocupadas, resolução de efeitos e bloqueio de novas ações após o fim.
- Use uma fonte de aleatoriedade injetável para reproduzir partidas e isole efeitos do navegador no cliente.
