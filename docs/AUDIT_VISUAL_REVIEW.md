# Revisão visual do Aethra

## Escopo

Revisão do Aethra em lobby, dificuldade, opções e regras, editor e acervo, batalha, leitura de cartas, seleção, pagamento, Convergência, cenário e resultado. O Nexus clássico permanece como base independente. O motor e as regras não foram alterados.

A equipe examinou capturas em Chromium com 320×640, 390×844, 844×390 e 1440×900. Os fluxos de regressão também são executados em Chromium móvel e desktop e WebKit para iPhone. As capturas da revisão ficaram fora do repositório, em `E:\Adobe_Temp\aethra-visual-qa`.

## Correções

- Miniaturas do acervo passam a ocupar a área reservada. O nome do herói selecionado fica visível e os controles do editor têm alvos de toque maiores.
- A mão em retrato usa cartas legíveis com rolagem horizontal e navegação por botões. Os avisos de seleção permanecem fora das cartas.
- Posições vazias têm números e contraste maior. Alvos válidos e cenários ativos têm destaque próprio.
- A leitura de cartas oferece um botão Fechar, restaura o foco e conserva o gesto de arrasto. O foco por teclado fica visível nas cartas ilustradas.
- A revelação de feitiços se adapta a telas horizontais baixas.
- O resultado apresenta vitória, derrota ou empate com ações para examinar a mesa e voltar ao lobby. A mão e os controles de turno desaparecem ao terminar.

## Verificação

Foram adicionados testes de interface para acervo, navegação da mão, posições, leitura, foco, telas baixas e resultado. A revisão cobre emulação de navegador. Aparelhos físicos e todas as combinações possíveis de cartas permanecem fora desta verificação.

## Editor de deck

O editor apresenta uma coleção de cartas ilustradas e o deck atual em uma faixa compacta. A aba Deck atual amplia a lista para revisão. Toque em uma carta da coleção para adicioná-la e em uma carta do deck para removê-la. Detalhes mostra o efeito completo, os atributos e os controles de edição.

Busca, filtros por tipo e Timbre e ordenação atuam sobre a coleção. O editor informa limites de cópias, compatibilidade e tamanho do deck. Desfazer recupera a última alteração, inclusive a troca de Herói ou Timbre. Salvar deck continua usando a validação do motor e a persistência local existente.

A interface foi planejada para três ou quatro colunas em telas estreitas, com uma faixa horizontal do deck. Em telas maiores, a grade aproveita a largura disponível.
