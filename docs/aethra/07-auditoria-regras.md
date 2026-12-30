# Auditoria de regras — Nexus atual e proposta Aethra

Esta auditoria registra a versão anterior à decisão de garantir um Lacaio de custo 1 na mão inicial. O GDD atualizado incorpora a garantia.

## Estado da implementação

A referência atual é o código local em `src/game/`, especialmente `engine.ts`, `cards.ts` e `decks.ts`. A proposta está em `01-nucleo-mecanico.md` e no CSV piloto. O motor não incorpora as regras Aethra. A coluna Aethra descreve o protótipo de papel proposto.

## Comparação

| Regra | Nexus atual | Aethra proposto |
| --- | --- | --- |
| Vitória | Reduzir o núcleo adversário de 18 a 0 PV | Reduzir o Herói adversário de 18 a 0 PV |
| Baralho | 16 cartas, até 4 cópias por ID | 16 cartas, até 2 cópias por ID, mais 1 Herói fora do deck |
| Construção | Cartas das duas facções podem ser misturadas. Exige unidade de custo 1 | Herói define Timbre principal. Até 1 secundário e Neutros. Exige Lacaio de custo 1 |
| Abertura | 4 cartas, com unidade de custo 1 garantida. No modo normal, humano começa com 1 energia e não compra uma carta adicional no primeiro turno | Na proposta anterior, 4 cartas sem garantia. A regra atual garante um Lacaio de custo 1 nas 4 cartas. Ambos compram no início do primeiro turno próprio |
| Recursos | Energia cresce 1 por turno próprio até 7 e é reposta no início do turno. Saldo não usado não é guardado | Ekhon cresce 1 por turno próprio até 10. No fim do turno, até 2 do saldo vão à Reserva, que só paga Feitiços |
| Desgaste | Sem custo de PV por gastar energia | A cada 4 Ekhon efetivamente pagos, perde 1 PV. O resto persiste. Pagamento letal é rejeitado antes do efeito |
| Campo e mão | 4 unidades por lado, mão de 7 | 4 Lacaios por lado, mão de 7, 1 Arma por Herói e 1 Cenário global |
| Cartas | Unidades e táticas de dano, cura ou compra | Heróis, Lacaios, Feitiços, Armas e Cenários. Piloto com 30 IDs |
| Combate | Unidade ataca a partir do próximo turno próprio. Contra unidade, ambos trocam dano. Guarda obriga ataques a mirar uma unidade com Guarda | Lacaio também espera o próximo turno próprio. Herói equipado pode atacar uma vez por turno, gastando durabilidade e recebendo retaliação contra Lacaio. O GDD ainda precisa decidir sobre Guarda |
| Alvos e efeitos | Táticas de dano miram inimigos, inclusive núcleo. Cura mira aliados feridos. Compra exige deck não vazio. Guarda restringe ataques e não o dano de táticas | Feitiços seguem alvos próprios. F01 mira Lacaio inimigo e pode causar 1 de dano adicional ao Herói por Convergência. Cura pode mirar aliado com vida cheia. Compra com deck vazio gera fadiga |
| Ambiente | Sem Cenário ou desconto | Um Cenário global substitui o anterior, expira no início do segundo turno próprio subsequente do dono e favorece ambos os lados. Primeiro Lacaio ou Feitiço elegível custa 1 a menos, mínimo 1 |
| Sinergia | Sem Timbres ou Convergência | Timbre individual permanente. Feitiços marcados recebem bônus com outro Timbre aliado em campo ou jogado no turno. Máximo 1 ativação por turno próprio |
| Compra e fadiga | Mão cheia descarta a compra. Deck vazio causa fadiga crescente | Mesma regra geral. Compras por efeito são resolvidas uma a uma |
| Respostas | Sem janela de reação manual | MVP também não tem janela manual. Preparos automáticos ficam para outro ensaio |

O teste experimental de abertura do Nexus pode conceder compra extra ao segundo lado. Essa condição fica em **Testes** e não é a regra da partida normal. A proposta Aethra usa uma abertura própria.

## Exemplos práticos

### Guardar recursos

No Nexus, terminar com 3 de energia deixa esse saldo sem uso no turno seguinte. A capacidade aumenta no próximo turno próprio. Em Aethra, com 3 Ekhon disponíveis e Reserva 1, terminar sem gastar eleva a Reserva a 2 e descarta os outros 2. A Reserva pode pagar parte de um Feitiço futuro.

### Pagar com Desgaste

Em Aethra, com resto de Desgaste 3, pagar um Feitiço de custo efetivo 2 consome 2 recursos, perde 1 PV e deixa resto 1. Se essa perda fosse letal, a jogada seria inválida mesmo que o Feitiço curasse. No Nexus, gastar a energia não retira PV.

### Cooperar

Em Aethra, um Lacaio Cinético seguido de F01 Térmico contra Lacaio inimigo pode ativar Convergência. F01 causa 3 ao alvo e acrescenta 1 ao Herói inimigo, se ainda for possível resolver o bônus. O Nexus não verifica Timbres. Um segundo Feitiço Térmico sozinho não ativa a Convergência proposta.

### Pressão do Desgaste e abertura

Se o jogador gastar toda a capacidade nos sete primeiros turnos próprios, terá pago 1 + 2 + 3 + 4 + 5 + 6 + 7 = 28 Ekhon. Isso representa 7 PV perdidos por Desgaste, antes de combate e cura. O cálculo supõe ausência de descontos e de outras mudanças no gasto.

No piloto há apenas um ID de Lacaio de custo 1. Com duas cópias em 16 e cinco cartas vistas até a primeira ação, a chance de encontrar ao menos uma é de 54,17%, supondo embaralhamento uniforme. Com uma cópia, é de 31,25%. O Nexus garante uma unidade de custo 1 na mão inicial.

A capacidade máxima 10 só difere do teto atual 7 a partir do oitavo turno próprio. A duração e o gasto real precisam ser medidos em partidas.

## Riscos e decisões abertas

1. **Guarda** existe no Nexus e não foi definida no piloto Aethra. Decidir se permanece, com quais cartas e como interage com ataques do Herói.
2. **Abertura** agora garante a unidade na mão. L06 é o único ID de custo 1 do piloto e se torna obrigatório na construção. Avaliar a variedade de aberturas em futuras listas.
3. **Desgaste** pode bloquear pagamentos com 1 PV e resto 3. Cura não apaga o resto. Comparar limiares 4 e 5 em ensaio separado se o bloqueio aparecer com frequência.
4. **Cenário** beneficia os dois lados. Medir custo, descontos aproveitados e vantagem líquida. Trocar Cenário não recupera a marca de desconto já usada naquele turno.
5. **Convergência** no cânone admite cooperação de Timbres iguais ou distintos. O piloto restringe o bônus a distintos. Os sintomas específicos de cada Timbre estão representados de forma abstrata, sem penalidades fisiológicas individuais completas.
6. **Sobrecarga e Preparos** foram especificados como alternativas futuras. A interação defensiva no turno adversário continua limitada no MVP. A meta de 5–8 minutos ainda precisa de teste.

## Evidências e próximos passos

- [Motor](../../src/game/engine.ts) · [Catálogo](../../src/game/cards.ts) · [Validação de decks](../../src/game/decks.ts)
- [Núcleo Aethra](01-nucleo-mecanico.md) · [Matriz](02-matriz-identidade.md) · [Cartas](03-cartas-piloto.csv) · [Plano de playtest](04-plano-playtest.md)
- [Ensaios do Nexus](../phase-04-playtest.md) documentam a vantagem de iniciativa nas simulações. A compra extra permanece experimental.

No ensaio documentado da fase 03, o primeiro jogador venceu 66,10% das simulações com os baralhos reais e 65,43% no espelho. A IA jogou dos dois lados. Esses números não medem o equilíbrio humano nem o Aethra proposto.

A IA atual escolhe ações legais em três níveis. Para Aethra, precisará considerar Reserva, Desgaste, Cenário, Timbres, Convergência e equipamento. A interface precisará mostrar custo efetivo, perda prevista de PV, divisão do pagamento e duração do Cenário. A seleção por toque pode ser preservada.

Antes de integrar, fechar a decisão sobre Guarda e criar testes próprios de custo, Reserva, Desgaste, Cenário, Convergência, ataque de Herói e abertura. Adaptar a IA e a interface às ações legais do novo motor. Preservar o modo Nexus e seus saves durante o ensaio.
