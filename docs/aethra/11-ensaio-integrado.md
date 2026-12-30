# Ensaio integrado — limiar 5, Reserva 2 e abertura garantida

## Decisão de abertura

A abertura com pelo menos um Lacaio de custo 1 nas quatro cartas iniciais passa a ser regra do Aethra. Vale para ambos os lados. O deck deve conter um Lacaio elegível. A carta é retirada do próprio deck embaralhado e as outras três são distribuídas do topo restante.

A compra normal no início do turno próprio continua valendo. A garantia não obriga o jogador a baixar o Lacaio. O GDD foi atualizado.

## Método

Foram usados 5.000 embaralhamentos com semente 20261230. Cada embaralhamento foi aplicado às três variantes com o mesmo deck piloto de 16 cartas, limitado a dois Timbres e duas cópias por ID. Os testes usam os custos de Lacaios e Feitiços do CSV.

| Variante | Desgaste | Reserva | Abertura |
| --- | --- | --- | --- |
| Controle | 1 PV por 4 Ekhon | Máximo 2 | Garantida |
| Candidato | 1 PV por 5 Ekhon | Máximo 2 | Garantida |
| Comparação de abertura | 1 PV por 5 Ekhon | Máximo 2 | Livre |

O ensaio acompanha 10 turnos próprios. O piloto escolhe primeiro o maior custo pagável e usa a Reserva para Feitiços. Uma posição de Lacaio é liberada por pressão externa a cada turno após o primeiro. F01 tem alvo externo disponível e F02 exige um Lacaio aliado. Efeitos das cartas, combate, Cenários e Convergência ficam fora do modelo.

## Resultados

| Medida média | Limiar 4 garantido | Limiar 5 garantido | Limiar 5 livre |
| --- | --- | --- | --- |
| Lacaio de custo 1 nas 4 iniciais | 100% | 100% | 45,20% |
| Jogada no primeiro turno | 100% | 100% | 54,44% |
| PV ao fim | 10,54 | 12,00 | 12,00 |
| Ekhon pagos | 31,47 | 31,47 | 31,48 |
| Ekhon gastos da Reserva | 2,91 | 2,91 | 2,84 |
| Jogadas | 14,00 | 14,00 | 14,00 |
| Turnos bloqueados por Desgaste | 0 | 0 | 0 |

O limiar 5 preservou em média 1,46 PV a mais que o limiar 4 neste modelo. O cenário de 1 PV e resto 4 ainda bloqueia o pagamento de 1 Ekhon, inclusive quando pago pela Reserva. Esse caso foi testado separadamente.

As verificações confirmaram que a Reserva nunca ultrapassa 2 e que o Ekhon pago, descartado ou armazenado corresponde ao total disponibilizado. A transferência para Reserva não causa Desgaste.

## Limites e decisão

O limiar 5 fica como candidato para o próximo protótipo jogável. O ensaio não mediu vitórias, duração, pressão real de combate ou vantagem de iniciativa. A ausência de bloqueios no modelo não elimina o risco em partidas completas. A garantia de abertura passa a ser regra de design.

O motor Nexus e a versão publicada permanecem sem alterações. Ainda é necessário testar o limiar 5 em partidas completas com dano, cura e decisões reais.

## Reprodução

```sh
npm run test:aethra
npm run experiment:aethra:combined -- 5000 20261230
```

Os dados estão em [10-resultados-integrados.json](10-resultados-integrados.json). Para atualizar esse arquivo, execute `npm run experiment:aethra:combined -- 5000 20261230 --save`.
