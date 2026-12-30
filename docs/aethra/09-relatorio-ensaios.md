# Ensaios de Desgaste, Reserva e abertura

Registro da rodada anterior. A decisão posterior de garantir um Lacaio na abertura e testar o limiar 5 está no [relatório 11](11-ensaio-integrado.md).

## Resultado

Os modelos isolados passaram nos 19 testes automatizados. O Nexus continua com suas regras atuais. Os ensaios avaliam as propostas Aethra antes da implementação do motor.

Os resultados completos e reproduzíveis estão em [08-resultados-ensaios.json](08-resultados-ensaios.json). Os modelos usam as regras do [GDD](01-nucleo-mecanico.md), com hipóteses reduzidas para cada ensaio.

## Desgaste

Foram comparados limiares de 4 e 5 Ekhon pagos por 1 PV perdido, partindo de 18 PV. Os custos são sequências fixas de pagamento. O ensaio não inclui combate, cura, descontos ou Reserva.

| Política | Ekhon pagos | Limiar 4 | Limiar 5 |
| --- | --- | --- | --- |
| Gasto integral em 10 turnos próprios | 55 | 5 PV, resto 3 | 7 PV, resto 0 |
| Gasto moderado em 10 turnos próprios | 31 | 11 PV, resto 3 | 12 PV, resto 1 |
| Gasto intermitente em 10 turnos próprios | 30 | 11 PV, resto 2 | 12 PV, resto 0 |

Com 1 PV e resto 3 no limiar 4, pagar 1 Ekhon foi rejeitado sem alterar o estado. A rejeição ocorre antes do efeito, inclusive cura. O limiar 5 reduz a perda nas trajetórias testadas e também pode bloquear pagamentos em estados de vida baixa.

O ensaio exaustivo verifica conservação do Desgaste e dos recursos em 555.984 combinações pequenas. O custo efetivo inclui a parcela paga com Reserva.

## Reserva

O teste verifica transferência até 2, descarte do excedente e uso exclusivo em Feitiços. Nenhum pagamento válido cria Ekhon. O exemplo pareado oferece as mesmas oportunidades por 3 turnos.

| Resultado do exemplo | Sem Reserva | Com Reserva |
| --- | --- | --- |
| Jogadas pagas | 2 | 3 |
| Oportunidades perdidas | 2 | 1 |
| Ekhon pagos | 5 | 6 |
| Ekhon descartados | 1 | 0 |
| Turnos sem jogada | 1 | 1 |

Também foram geradas 5.000 sequências pareadas de 6 turnos para cada frequência de Feitiços. A ordem de prioridade é a mesma nos dois lados. O modelo usa a maior parcela possível da Reserva ao pagar Feitiços.

| Frequência sintética de Feitiços | Jogadas médias sem | Jogadas médias com | Sequências com mais jogadas |
| --- | --- | --- | --- |
| 0% | 4,3846 | 4,3846 | 0 de 5.000 |
| 35% | 4,5796 | 4,8300 | 1.195 de 5.000 |
| 80% | 4,8036 | 5,1638 | 1.743 de 5.000 |

A demanda é sintética, com oportunidades que expiram no turno. O ensaio assume cartas e alvos disponíveis, sem combate, compra ou valor estratégico. O número médio de turnos sem jogada permaneceu igual entre as variantes em cada frequência. Os resultados demonstram acesso adicional em algumas sequências e ainda não medem vantagem competitiva.

## Abertura

Foram simulados 100.000 pares de mãos por variante, com semente 20261230. As probabilidades exatas vêm da distribuição sem reposição. A medida é encontrar ao menos um Lacaio de custo 1 até a primeira ação própria.

| Variante | Probabilidade exata |
| --- | --- |
| Nexus com unidade inicial garantida | 100% |
| Aethra com 1 cópia de L06, sem garantia | 31,25% |
| Aethra com 2 cópias de L06, sem garantia | 54,17% |
| Aethra com unidade inicial garantida | 100% |

Com duas cópias, a chance nas 4 cartas distribuídas é 45%. A compra do primeiro turno eleva a chance para 54,17%. Cada lado compra no primeiro turno próprio na proposta. A garantia é uma variante experimental e altera a distribuição das mãos.

O ensaio mede disponibilidade de Lacaio inicial. Não mede taxa de vitória nem vantagem de iniciativa.

## Recomendação

1. Levar o limiar 5 de Desgaste como candidato ao próximo ensaio, mantendo 4 como controle. Medir bloqueios e perda de PV durante partidas completas.
2. Manter Reserva máxima 2 em teste. Avaliar o valor de guardar recursos frente à perda de presença em campo e à frequência real de Feitiços.
3. Testar a garantia de um Lacaio de custo 1 na abertura. Comparar com a distribuição livre e medir vantagem de iniciativa com combate e listas completas.

Ainda faltam partidas completas para validar duração de 5–8 minutos, equilíbrio e decisões significativas. Os modelos isolados não implementam o motor Aethra.

## Reprodução

Execute na raiz do projeto

```sh
npm run test:aethra
npm run experiment:aethra
```

Para atualizar o JSON registrado, execute `node scripts/aethra-experiments/report.mjs --save`. Os testes do Nexus continuam em `npm test`.
