# Aethra · resultados da fase 3

O simulador executou 8.000 partidas com as cartas finais, sem ações inválidas ou partidas interrompidas. Mistos usaram 100 sementes na Normal e 10 na Difícil, com início em 121. Mono contra misto usou 40 na Normal e 10 na Difícil, também a partir de 121. Cada semente cobre os 25 pares ordenados com ambas as iniciativas. A fase 1 usa outra faixa de sementes. O ajuste dos valores usou pilotos em sementes anteriores à amostra final.

| Mistos | Fase 1 Normal | Fase 3 Normal | Fase 3 Difícil |
|---|---:|---:|---:|
| Vitória de quem começa | 45,48% | 48,16% | 48,80% |
| Faixa de vitórias por lista, sem espelhos | 48,56%–52,19% | 47,50%–53,00% | 44,38%–54,38% |
| Ataques diretos ao Herói | 65,57% | 45,23% | 45,39% |
| Média de rodadas | 7,78 | 10,36 | 10,15 |
| Partidas com Convergência por exaustão | — | 48,50% | 34,60% |

O maior resultado de um confronto misto foi 60% na Normal e 67,5% na Difícil. Ao menos um lado sofreu fadiga em 64,82% e 57,40% dos duelos mistos, respectivamente. A partida mais defensiva durou em média cerca de duas rodadas e meia a mais na Normal.

Nos ensaios de mono contra misto, os monocolores venceram 59,85% na Normal e 67% na Difícil. Vibracional obteve 72,5% e 82%, respectivamente. A Ressonância esteve presente em 44,7% e 50,8% das partidas desse ensaio. Como as listas mudam junto com a regra, o teste mede o conjunto das escolhas de construção e da Ressonância. A vantagem monocolor e a frequência de fadiga são pontos prioritários para testar com jogadores na fase 04.

```sh
npm run simulate:aethra -- --start=121 --output scripts/balance-aethra-phase3.json
npm run simulate:aethra -- --mono --start=121 --seeds=40 --hard-seeds=10 --output scripts/balance-aethra-phase3-mono.json
```

[Mistos](balance-aethra-phase3.json) · [Mono contra misto](balance-aethra-phase3-mono.json) · [Histórico da fase 1](balance-aethra.md)
