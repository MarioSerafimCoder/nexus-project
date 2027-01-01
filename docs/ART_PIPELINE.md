# Pipeline de arte do Aethra

As regras e os valores das cartas ficam em `src/game/aethra/cards.ts`; o registro de imagens fica em `src/aethra-visuals.ts`. Alterar ilustração, recorte ou moldura não deve alterar custo, ataque, vida, efeitos, IA ou ações legais. A origem e os prompts dos arquivos desta entrega estão em [ART_ASSETS.md](ART_ASSETS.md).

## Estrutura dos arquivos

| Pasta em `public/aethra/` | Conteúdo |
| --- | --- |
| `branding/logo.png` | Logotipo com transparência |
| `branding/back-minimal.jpg` | Verso minimalista original selecionado no Drive |
| `frames/` | `termico.png`, `cinetico.png`, `eletrico.png`, `vibracional.png` e `luminoso.png` |
| `heroes/` | `H01.png` e `H02.png`; demais retratos pendentes |
| `characters/` | Reservada para futuras ilustrações por ID |
| `worlds/arena-prototype.svg` | Ambiente provisório existente do próprio Aethra |

A arena foi gerada na conversa do Gemini, mas o navegador interno não exportou o arquivo. Até obter o original, o jogo usa o ambiente SVG existente. H03–H05 e L06 mantêm o SVG por falta de retratos finais: o gerador integrado atingiu o limite da sessão. Nenhum caminho inexistente fica cadastrado. O build inclui automaticamente os arquivos de `public/aethra/` no cache offline e na assinatura de atualização.

Mantenha transparência real nos PNGs de logotipo, personagens e Heróis. As molduras precisam de transparência exterior e na janela da ilustração. A arena pode preencher todo o retângulo. Não transforme fundo quadriculado ou fundo sólido em parte da arte. Confira os PNGs sobre fundos claro e escuro antes de integrá-los.

## Adicionar ou substituir uma carta

1. Para uma carta nova, defina primeiro seu ID estável, nome, tipo, Timbre e regras no catálogo. A imagem não cria uma carta nem autoriza alterar seu equilíbrio.
2. Salve a ilustração sem textos, valores ou moldura embutidos na pasta apropriada, com nome derivado do ID. Substituir a arte de uma carta existente mantém seu ID e seus dados intactos.
3. Adicione a entrada do ID em `CARD_VISUALS`. Cada `ArtAsset` contém somente `src`, `fit` e `position`.
4. Use `fit: 'contain'` quando a silhueta inteira e a transparência forem importantes; use `'cover'` quando a composição puder preencher o recorte. Ajuste `position` como um `object-position` CSS para manter rosto, mãos ou outro ponto focal visível. Não corrija recortes alterando regras ou tipos de cartas.
5. A moldura vem de `TIMBRE_VISUALS`, separada da ilustração. Mantenha símbolo e cor juntos; Neutro conserva a alternativa sem moldura de imagem. Não use a cor como única indicação de identidade ou estado.

`cardVisual(id)` devolve a arte registrada ou `undefined`. Cartas sem entrada continuam com a ilustração SVG do protótipo; o componente também usa essa alternativa quando a imagem não carrega. Não cadastre uma imagem arbitrária só para esconder a ausência de arte final.

Quando existe moldura PNG, ela é o único contorno decorativo da carta na mão, leitura e clone de arrasto. Não adicionar borda CSS, anéis rígidos ou cantos ornamentais do SVG por trás. O custo é apenas texto sobre o medalhão da própria moldura. Preservar a imagem inteira e recuar a janela da ilustração, em vez de ampliar o PNG e cortar seus ornamentos. Foco e disponibilidade usam brilho; cartas Neutras sem moldura PNG conservam o contorno alternativo.

## Valores editáveis separados da imagem

O ponto único dos dados é `src/game/aethra/cards.ts`: `name`, `kind`, `timbre`, `cost`, `attack`, `health`, `durability`, `text` e `convergence`. Nome, custo e atributos são renderizados a partir desse catálogo, sem números pintados no PNG. A arte usa o mesmo ID estável no registro visual; mudar o nome não exige renomear arquivos. Uma nova carta ainda precisa ser incluída e validada nos baralhos apropriados. Alterações de regras ou valores exigem uma etapa própria de testes de motor e equilíbrio.

Este pacote oferece uma estrutura de código para cadastrar dados e artes; não adiciona um editor administrativo dentro do jogo.

## Conferência antes de entregar

- Rode `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/aethra-visuals.test.ts` para conferir IDs, Timbres, caminhos dos arquivos e separação dos dados visuais.
- Rode o build do projeto. Abra a mão, a carta ampliada e a miniatura no campo; confirme ponto focal, transparência, sobreposição e legibilidade dos valores dinâmicos.
- Confira uma carta com arte nova e outra usando o SVG alternativo. Simule uma imagem indisponível no navegador para verificar a alternativa de erro.
- Confira pelo menos uma largura móvel de 320–430 px e um desktop; as molduras não devem cobrir custo, nome, ataque ou vida. Artes não podem interceptar gestos, alvos ou botões de leitura.

Os testes de registro não avaliam a qualidade estética, o canal alfa efetivo dos pixels nem a usabilidade em um aparelho físico. Esses pontos precisam de inspeção visual. Esta etapa de personalização não corrige os problemas de persistência registrados na auditoria e não publica automaticamente o jogo.
