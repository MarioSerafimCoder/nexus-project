# Pipeline de arte do Aethra

As regras e os valores das cartas ficam em `src/game/aethra/cards.ts`; o registro de imagens fica em `src/aethra-visuals.ts`. Alterar ilustração, recorte ou moldura não deve alterar custo, ataque, vida, efeitos, IA ou ações legais. A origem e os prompts dos arquivos desta entrega estão em [ART_ASSETS.md](ART_ASSETS.md).

## Estrutura dos arquivos

| Pasta em `public/aethra/` | Conteúdo |
| --- | --- |
| `branding/logo.png` | Logotipo com transparência |
| `branding/back-minimal.jpg` | Verso minimalista original selecionado no Drive |
| `frames/` | Cinco molduras de Lacaio por Timbre, cinco `hero-*`, cinco `spell-*` e três `neutral-*` |
| `heroes/` | Retratos por ID, em PNG ou WebP |
| `characters/` | Lacaios por ID, em PNG ou WebP |
| `spells/` e `weapons/` | Feitiços e armas por ID |
| `worlds/` | Cenários por ID e arena temática |

A arena temática fornecida pelo proprietário é usada em `worlds/arena.webp`. O SVG anterior permanece no projeto. O build descobre automaticamente as ilustrações por ID e pasta. Cartas sem arquivo mantêm a arte SVG. As novas ilustrações são armazenadas no cache após a primeira visualização, enquanto os arquivos iniciais continuam disponíveis no cache offline.

Mantenha transparência real nos PNGs de logotipo, personagens e Heróis. As molduras precisam de transparência exterior e na janela da ilustração. A arena pode preencher todo o retângulo. Não transforme fundo quadriculado ou fundo sólido em parte da arte. Confira os PNGs sobre fundos claro e escuro antes de integrá-los.

## Adicionar ou substituir uma carta

1. Para uma carta nova, defina primeiro seu ID estável, nome, tipo, Timbre e regras no catálogo. A imagem não cria uma carta nem autoriza alterar seu equilíbrio.
2. Salve a ilustração sem textos, valores ou moldura embutidos na pasta apropriada, com nome derivado do ID. Substituir a arte de uma carta existente mantém seu ID e seus dados intactos.
3. Use o importador com uma pasta de arquivos nomeados por ID. Execute `node scripts/import-aethra-art.mjs --input <pasta> --dry-run` para conferir e retire `--dry-run` para gravar. O importador não substitui arquivos existentes. O Vite registra os arquivos PNG e WebP existentes ao iniciar ou compilar.
4. Use `fit: 'contain'` quando a silhueta inteira e a transparência forem importantes; use `'cover'` quando a composição puder preencher o recorte. Ajuste `position` como um `object-position` CSS para manter rosto, mãos ou outro ponto focal visível. Não corrija recortes alterando regras ou tipos de cartas.
5. A moldura vem de `cardFrameVisual`, que considera o tipo e o Timbre. O custo usa a posição do medalhão de cada modelo. Mantenha símbolo e cor juntos. Não use a cor como única indicação de identidade ou estado.

`cardVisual(id)` devolve a arte registrada ou `undefined`. Cartas sem entrada continuam com a ilustração SVG do protótipo; o componente também usa essa alternativa quando a imagem não carrega. Não cadastre uma imagem arbitrária só para esconder a ausência de arte final.

Para recortar figuras ou objetos opacos, instale `scripts/aethra-art-requirements.txt` em um ambiente Python isolado e execute `python scripts/remove-aethra-background.py --output <pasta-de-recortes> <imagens>`. A primeira execução baixa os pesos do modelo local IS-Net. O processamento usa CPU e preserva as origens. Revise os recortes antes de importar. O importador exige transparência para Heróis, Lacaios e Armas.

Quando existe moldura PNG, ela é o único contorno decorativo da carta na mão, leitura e clone de arrasto. Não adicionar borda CSS, anéis rígidos ou cantos ornamentais do SVG por trás. O custo é apenas texto sobre o medalhão da própria moldura. Preservar a imagem inteira e recuar a janela da ilustração, em vez de ampliar o PNG e cortar seus ornamentos. Foco e disponibilidade usam brilho. As novas molduras são armazenadas no cache após o primeiro uso.

## Valores editáveis separados da imagem

O ponto único dos dados é `src/game/aethra/cards.ts`: `name`, `kind`, `timbre`, `cost`, `attack`, `health`, `durability`, `text` e `convergence`. Nome, custo e atributos são renderizados a partir desse catálogo, sem números pintados no PNG. A arte usa o mesmo ID estável no registro visual; mudar o nome não exige renomear arquivos. Uma nova carta ainda precisa ser incluída e validada nos baralhos apropriados. Alterações de regras ou valores exigem uma etapa própria de testes de motor e equilíbrio.

Este pacote oferece uma estrutura de código para cadastrar dados e artes; não adiciona um editor administrativo dentro do jogo.

## Conferência antes de entregar

- Rode `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/aethra-visuals.test.ts` para conferir IDs, Timbres, caminhos dos arquivos e separação dos dados visuais.
- Rode o build do projeto. Abra a mão, a carta ampliada e a miniatura no campo; confirme ponto focal, transparência, sobreposição e legibilidade dos valores dinâmicos.
- Confira uma carta com arte nova e outra usando o SVG alternativo. Simule uma imagem indisponível no navegador para verificar a alternativa de erro.
- Confira pelo menos uma largura móvel de 320–430 px e um desktop; as molduras não devem cobrir custo, nome, ataque ou vida. Artes não podem interceptar gestos, alvos ou botões de leitura.

Os testes de registro não avaliam a qualidade estética, o canal alfa efetivo dos pixels nem a usabilidade em um aparelho físico. Esses pontos precisam de inspeção visual. Esta etapa de personalização não corrige os problemas de persistência registrados na auditoria e não publica automaticamente o jogo.
