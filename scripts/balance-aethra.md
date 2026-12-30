# Aethra · equilíbrio dos cinco baralhos padrão

Na IA Normal, a diferença entre a melhor e a pior lista caiu de 56,94 para 3,63 pontos percentuais. O segundo jogador agora vence 54,52% no conjunto. Ainda há confrontos desiguais, como Elétrico/Vibracional contra Luminoso/Térmico, com 261 vitórias em 400 para o primeiro baralho citado.

## Registro da fase 1

O arquivo [balance-aethra.json](balance-aethra.json) registra as quatro etapas da fase 1. Na fase 3, `npm run simulate:aethra` mede a versão em desenvolvimento e `--baseline` aceita um commit local para comparação. As opções `--seeds=100` e `--hard-seeds=10` indicam os tamanhos padrão das amostras.

Cada etapa usa as sementes de 1 a 100 na Normal e de 1 a 10 na Difícil. Cada uma gera 25 pares ordenados, incluindo espelhos, com as duas iniciativas e as mesmas ordens de compra. Os dois pilotos usam o mesmo nível e o motor real. Cada lista enfrenta as outras em 1.600 jogos na Normal e 160 na Difícil. As 22.000 partidas das quatro etapas terminaram sem ação inválida ou limite de 300 ações atingido. As amostras são pareadas e compartilham sementes. Os resultados dependem da IA, dos cinco baralhos e da revisão local.

| Etapa | Mudança acumulada | Vitória de quem começa na Normal | Na Difícil | Rodadas na Normal |
|---|---|---:|---:|---:|
| baseline | Código do commit de referência | 74,08% | 79,2% | 6,90 |
| rulesOnly | Contrafluxo em três turnos e Cenários a 1, mantendo IA e demais cartas originais | 47,38% | 48,8% | 6,66 |
| beforeCardTuning | Troca para a IA atual | 48,02% | 49,6% | 7,40 |
| current | Ajuste de sete cartas | 45,48% | 49,4% | 7,78 |

As etapas intermediárias foram medidas antes do ajuste das cartas. Em `matchups`, as vitórias pertencem à primeira lista da chave, somando ambos os assentos. Em `directRate`, o denominador é o total de ataques. Para Cenários, descontos, Reserva e Convergência, `rate` indica a fração de partidas com ao menos um uso.

## Seleção dos atributos

A hipótese foi reduzir a pressão térmica e o acesso à cura, dar mais tempo em campo aos Lacaios Elétrico e Vibracional e facilitar os Feitiços de impulso e compra. Foram comparadas 20 combinações em cópias temporárias, cada uma com 1.000 duelos na Normal, sementes 1 a 20. A tabela mostra cinco delas. As taxas excluem espelhos e seguem a ordem Térmico/Cinético, Cinético/Elétrico, Elétrico/Vibracional, Vibracional/Luminoso e Luminoso/Térmico.

| Variante | H01 | H02 | H03 | H04 | H05 |
|---|---:|---:|---:|---:|---:|
| Somente F01 e F05 a custo 3 | 71,6% | 26,3% | 21,3% | 46,3% | 84,7% |
| Ajuste final com L04 2/4 e F04 a 1 | 53,4% | 53,1% | 48,8% | 40,3% | 54,4% |
| Ajuste final com L04 3/4 e F04 a 1 | 49,4% | 51,3% | 63,8% | 41,9% | 43,8% |
| Ajuste final com F04 a 1 | 45,6% | 48,4% | 58,8% | 48,4% | 48,8% |
| Ajuste final | 49,4% | 47,8% | 51,9% | 49,4% | 51,6% |

O ajuste escolhido mantém os efeitos. F01 e F05 custam 3, F02 e F03 custam 1. L01 passa a 2/2, L03 a 2/4 e L04 a 2/5. A amostra completa inclui as 20 sementes de seleção. Uma validação independente deve usar novas sementes e jogadores humanos, sobretudo nos confrontos mais desiguais e em baralhos personalizados.
