# Aethra Card Game

Pacote inicial de design para um protótipo de papel. As regras, nomes e valores são propostas de teste e precisam de validação do autor e de playtest.

1. [Núcleo mecânico](01-nucleo-mecanico.md) — regras, duas assinaturas do MVP e especificação das alternativas.
2. [Matriz de identidade](02-matriz-identidade.md) — cinco Timbres, Neutros e dez pares.
3. [Cartas piloto](03-cartas-piloto.csv) — 30 IDs com custos, atributos e efeitos.
4. [Plano de playtest](04-plano-playtest.md) — listas, variantes, métricas e casos de borda.
5. [Direção visual](05-direcao-visual.md) — referências consultadas e requisitos para uma futura interface móvel.
6. [Cartas para impressão em PDF](06-cartas-impressao.pdf) e [HTML](06-cartas-impressao.html) — folhas A4 para recortar. Imprima em escala 100%. Para regenerar o HTML após editar o CSV, execute `python docs/aethra/gerar-cartas.py` na raiz do projeto. Abra o HTML e use a impressão em PDF para atualizar o PDF.
7. [Auditoria de regras](07-auditoria-regras.md) — comparação do motor Nexus com a proposta Aethra e decisões pendentes.
8. [Resultados dos ensaios](09-relatorio-ensaios.md) — Desgaste, Reserva e abertura, com [dados reproduzíveis](08-resultados-ensaios.json).
9. [Ensaio integrado atualizado](11-ensaio-integrado.md) — limiar 5, Reserva 2 e abertura garantida, com [dados](10-resultados-integrados.json).

O pacote permanece separado do motor Nexus. A integração digital ainda exige implementar as regras, a IA e a interface, com testes próprios. As cartas do jogo existente permanecem preservadas.
