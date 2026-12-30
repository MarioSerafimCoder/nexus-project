# Fase 04 — Validação do equilíbrio com jogadores

## Evidência de partida

A fase 03 mediu a iniciativa com a mesma IA nos dois lados, usando 2.000 sementes em cada ordem de início. Cada linha contém 4.000 partidas por confronto. Os resultados estão em `scripts/balance-phase3.json`.

| Regra de abertura | Primeiro vence, baralhos reais | Primeiro vence, espelho |
| --- | ---: | ---: |
| Atual | 66,10% | 65,43% |
| Segundo recebe 1 energia temporária | 53,45% | 44,98% |
| Segundo compra 1 carta extra | 52,30% | 47,30% |

A compra extra elevou as ocorrências de fadiga de 112 para 256 nos baralhos reais e de 1.393 para 2.432 no espelho. Os números vêm de partidas entre IAs e não estimam o desempenho humano. No jogo normal, o jogador humano começa sempre.

## Ensaio local

1. Convide inicialmente 8 a 12 pessoas. Registre experiência com jogos de cartas e dispositivo separadamente, sem nomes. Convide cada pessoa a jogar uma partida normal de familiarização, fora da análise.
2. Ative voluntariamente o modo de playtest local em **Testes**. Jogue as quatro condições previstas, combinando abertura atual ou compra extra com o jogador humano começando em primeiro ou em segundo. O modo de ensaio identifica a condição nos resultados. A compra extra é aplicada a quem começa em segundo.
3. Peça uma nota de justiça de 1 a 5 após cada partida, se a pessoa quiser responder. Ao final, pergunte qual abertura prefere e por quê. Registre exemplos de decisões confusas separadamente, com consentimento.
4. Exporte o CSV no próprio navegador. Os resultados ficam no dispositivo e não são enviados automaticamente. Com autorização da pessoa, compartilhe o arquivo com a equipe por um canal combinado. Confira se as quatro condições estão presentes antes de incluí-las na comparação. Evite incluir nomes ou dados pessoais nos comentários externos.
5. Compare por regra e iniciativa, separando partidas humanas de partidas simuladas. Apresente vitórias de quem começou com numerador e denominador, vitórias humanas, fadiga, duração e notas disponíveis. Analise respostas ausentes e partidas incompletas separadamente. Compare também os resultados por participante. A duração inclui pausas e recargas.

A ordem inicial é sorteada por navegador e os blocos seguintes são rotacionados. Abandonar uma partida avança a sequência. Compare blocos completos e registre a ordem e as perdas, pois a distribuição entre participantes pode continuar desigual. Exporte um arquivo por pessoa ou agrupe os arquivos por participante com consentimento. A amostra inicial é exploratória e não permite concluir equilíbrio por uma porcentagem isolada.

## Critério de decisão

A compra extra é candidata para teste, ainda não é regra de produção. Procure redução consistente da vantagem de iniciativa sem aumento problemático de fadiga, perda de clareza ou desvantagem sistemática para quem joga em segundo. Se a amostra for inconclusiva, amplie o teste. Registre a decisão e os resultados antes de alterar as regras publicadas.

A energia temporária permanece como alternativa de simulação. Seu resultado no espelho favoreceu quem começa em segundo, motivo para não adotá-la diretamente.

## Reproduzir a referência

```sh
npm run simulate -- --seeds=2000 --variant=current
npm run simulate -- --seeds=2000 --variant=second-card
npm run simulate -- --seeds=2000 --variant=second-energy
```

Os comandos alternam a iniciativa para os baralhos reais e o espelho.
