# Plano de playtest — Aethra Card Game

Versão 0.1 · plano de validação, ainda sem resultados

## Perguntas e hipóteses

1. Reserva e Cenários criam decisões de timing? O jogador deve ter motivos observáveis para guardar ou gastar Ekhon e para substituir o Cenário.
2. A Convergência recompensa a cooperação? O jogador deve identificar uma sequência válida e antecipar seu bônus sem consultar um menu.
3. O defensor consegue planejar enquanto espera? A ausência de respostas manuais deve preservar o ritmo. A interação defensiva durante o turno adversário é uma hipótese ainda não resolvida pelo MVP.
4. Um iniciante entende a economia e os limites? Verifique leitura de custo, Reserva, Desgaste, Cenário e Convergência em tela pequena.

## Preparação do protótipo de papel

- Use o GDD 01 como árbitro de regras e o CSV 03 para imprimir as cartas. Use verso idêntico, fichas de PV e marcadores de Ekhon, Reserva, resto de Desgaste, desconto e Convergência. Marque os turnos próprios para expirar Cenários.
- Separe um Herói fora do baralho e 16 cartas com até 2 cópias por ID. Use uma lista registrada e embaralhe com uma sequência anotada. Retire um Lacaio de custo 1 do deck embaralhado e complete a mão inicial com 3 cartas. Sorteie a iniciativa na primeira partida e alterne nas seguintes.
- O PDF 06 traz uma cópia de cada ID. Imprima as cópias adicionais exigidas pelas listas de cada lado. Para dois baralhos espelhados com 2 cópias de cada ID, bastam quatro impressões das folhas necessárias.
- Exemplo de lista legal Térmico/Cinético. H01 fora do deck, 2× L01, 2× L02, 2× F01, 2× F02, 2× L06, 1× L07, 2× L08, 1× A02, 1× C01 e 1× C02. H02 pode usar a mesma lista com Cinético principal e Térmico secundário.
- Para os demais pares, substitua L e F pelas cartas dos respectivos Timbres e os Cenários pelos correspondentes. Preserve a contagem e os limites. Registre qualquer mudança no inventário antes da sessão.
- Na lista de exemplo, o controle sem Cenários pode trocar C01 por L07 e C02 por A01. As substituições são neutras, custam 2 e respeitam o limite de cópias.
- Um mediador registra escolhas e dúvidas sem sugerir a jogada. Treine primeiro uma sequência com desconto, uma com pagamento por Reserva e uma com Convergência.

## Comparação controlada

Faça uma rodada exploratória com 12 iniciantes e 12 jogadores habituados a card games, em duplas. Registre experiência prévia. Cada dupla joga quatro partidas medidas, com ordem das variantes alternada entre duplas e iniciativa alternada. Se houver aprendizado ou abandono, registre a ordem e o motivo. A amostra serve para detectar problemas, sem sustentar conclusões estatísticas definitivas.

| Variante | Reserva e Cenários | Bônus de Convergência | Uso |
| --- | --- | --- | --- |
| A | Desligados | Desligado | Controle operacional |
| B | Ligados | Desligado | Efeito da economia e do ambiente |
| C | Desligados | Ligado | Efeito da cooperação |
| D | Ligados | Ligado | MVP proposto |

Mantenha os mesmos Heróis e listas entre variantes. Em A e C, Cenários podem ser trocados por cartas neutras de custo igual, registrando a troca. Desative a Reserva e os descontos. O controle ainda permite dois Timbres para isolar o bônus. Alterne os lados e use listas espelhadas quando possível. Para comparar com a base Nexus publicada, faça uma rodada adicional e registre as diferenças de regras e listas.

## Medidas e critérios iniciais

Os limites abaixo são metas de produto para revisão após o primeiro ensaio.

| Medida | Como registrar | Meta inicial |
| --- | --- | --- |
| Duração | Do início da distribuição ao resultado, incluindo animações no digital. Pausas externas separadas | Mediana de 5–8 min. Relatar percentis 25 e 75 |
| Escolhas significativas | Em cada turno próprio, contar pontos com pelo menos duas ações legais de consequências distintas, incluindo guardar recursos quando relevante. Excluir encerramento obrigatório e escolhas cosméticas | D superar A em pelo menos 1 escolha por turno mediano |
| Tempo morto do defensor | Do fim do turno próprio até a próxima oportunidade de decisão relevante. Separar tempo de animação, espera e reações automáticas | Redução de 15% de D frente a A. Se não ocorrer, investigar Preparos |
| Aprendizado | Após uma explicação de até 3 min, pedir que o iniciante identifique custo efetivo, Reserva, risco e bônus em quatro situações | Pelo menos 80% acertam 3 de 4 sem ajuda na segunda partida |
| Economia | Registrar Ekhon gasto, transferido, descartado, Reserva utilizada, desconto por lado e PV perdido por Desgaste | Zero geração indevida. Investigar Cenários que beneficiem mais o rival |
| Abertura e iniciativa | Registrar primeira jogada possível, turnos sem ação e vitórias por jogador inicial | Investigar diferença acima de 10 pontos percentuais, considerando tamanho da amostra |
| Bloqueio por Desgaste | Contar turnos sem pagamento legal, PV, resto de Desgaste e duração do bloqueio | Qualquer bloqueio repetido exige teste isolado do limiar |
| Clareza móvel | Em 320–430 px, observar erros de toque, leitura sem zoom e corte de cartas | Nenhuma carta cortada. Pelo menos 90% das tarefas de leitura sem ajuda |

Registre vitória, empate, desistência e motivo. Compare A–D por dupla e por experiência, incluindo diferenças de iniciativa. Uma meta de tempo morto não atingida pode indicar que a frente de Preparos merece substituir uma assinatura do MVP em um ensaio posterior.

## Casos de borda

1. Com Desgaste 3 e 1 PV, tente pagar 1. A ação deve ser rejeitada sem alterar o estado. Encerrar o turno continua permitido.
2. Pague um Feitiço com combinações de Ekhon e Reserva. Verifique o mesmo custo total e o Desgaste correspondente. Tente uma divisão inválida.
3. Substitua um Cenário após usar seu desconto. A troca não recupera a marca no mesmo turno.
4. Jogue um Lacaio de outro Timbre, retire-o do campo e jogue um Feitiço marcado. Verifique a memória do turno e o limite de uma Convergência.
5. Com mão cheia e deck vazio, resolva F03 e sua eventual compra adicional. Verifique fadiga em sequência e término por derrota.
6. Preencha as quatro posições de Lacaio. Confirme que jogar outro é inválido e que Feitiços ainda seguem suas próprias condições.
7. Verifique o Cenário substituído, sua expiração e o limite de 2 na Reserva. Nenhuma sequência deve recuperar Ekhon além da transferência do saldo já existente.

## Rodada de ajuste

Compare os limiares 4 e 5 mantendo a Reserva 2 e a abertura garantida. A abertura com Lacaio de custo 1 é regra. Se a dependência de L06 limitar os decks, teste uma segunda opção de custo 1 em uma revisão separada. Se Cenários pouco compensarem, teste duração ou custo, uma variável por vez. Não acrescente Sobrecarga ou Preparos ao mesmo ensaio das duas assinaturas.

Para um futuro protótipo digital, registre eventos locais de início e fim, variante, turno, ação legal escolhida, custo efetivo, divisão do pagamento, Desgaste, Cenário e Convergência. Use identificadores de sessão sem dados pessoais. Colete apenas com consentimento. A IA deve avaliar informação pública e a própria mão, sem ler a ordem do deck adversário.

## Registro de sessão

Use uma linha por partida com sessão, experiência, variante, ordem, iniciativa, duração, resultado, escolhas por turno, tempo morto, erros e observações. Guarde a sequência de compra e o estado exato de qualquer falha para reprodução.
