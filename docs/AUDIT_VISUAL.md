# Auditoria visual — Aethra

## Situação após a produção visual

As 35 cartas do catálogo têm ilustrações disponíveis no projeto. A integração local usa PNG ou WebP por ID, com alternativa SVG quando o arquivo estiver indisponível. H01/H02 foram preservados. H03–H05, L01–L15, F01–F05, A01–A05 e C01–C05 receberam as 33 artes restantes. Os destinos reais estão no [inventário](VISUAL_ASSET_INVENTORY.csv).

| Elemento | Situação local |
| --- | --- |
| Arena | A imagem fornecida foi otimizada em `public/aethra/worlds/arena.webp` e integrada ao lobby e à mesa. O SVG anterior permanece como referência. |
| Molduras | Cinco modelos de Lacaio por Timbre, cinco de Herói, cinco de Feitiço e três bases Neutras. A seleção considera tipo e Timbre. O custo usa a posição do medalhão de cada modelo. |
| Acervo | Miniaturas reutilizam as ilustrações por ID. |
| Equipamento e Cenário | A arte aparece no equipamento e no resumo do Cenário ativo. |
| Compra | A animação reutiliza o verso minimalista existente. |
| Carregamento | Artes novas são armazenadas após a primeira visualização. Os arquivos iniciais continuam no cache offline. |

A revisão visual dos arquivos conferiu composição, distinção entre IDs e transparência. L10 recebeu uma variante mais distinta de L09. C01 apresenta calor residual discreto e os ecos de C04 são sutis. As artes são propostas visuais para os nomes e regras existentes, sem alterar o cânone.

### Acabamentos que permanecem na fila

- Refinar ícones de navegação e dificuldade, recursos e selos de mecânicas, preservando rótulos e contraste.
- Harmonizar slots, botão de turno, estados de ação, mira e painéis de pagamento e Convergência.
- Refinar efeitos de ataque, feitiço, dano, cura e morte com variantes de movimento reduzido.
- Completar a composição de vitória, derrota e empate e revisar os ícones instalados e estados vazios.
- Revisar recortes em aparelhos físicos e observar as artes em miniatura após a publicação.

## Registro histórico da auditoria inicial

As seções seguintes preservam o levantamento anterior à produção. Seus estados e contagens descrevem aquela versão e foram superados pela situação registrada acima.

Base: commit `2a5ad71829252978346e65997675c502d99cc883`, publicado em https://nexusproject.marioserafim.com.br/. Objetivo: mapear o trabalho de arte e acabamento temático do app atual. Esta auditoria registra propostas; não gera imagens nem muda regras, código de interface ou produção. Nexus clássico fica fora desta personalização.

## Resultado principal

O catálogo tem **35 cartas**: 5 Heróis, 15 Lacaios, 5 Feitiços, 5 Armas e 5 Cenários. H01/H02 têm ilustração própria integrada. **Faltam 33 ilustrações de cartas**: 3 Heróis + 15 Lacaios + 5 Feitiços + 5 Armas + 5 Cenários. Os símbolos SVG atuais são uma alternativa funcional, mas repetem a identidade do Timbre e não identificam individualmente essas cartas.

Além das ilustrações, faltam acabamentos de molduras por tipo, componentes da mesa, símbolos de recursos, menus, diálogos, efeitos e resultado. Grande parte deve ser feita por SVG/CSS ou reaproveitamento; não representa novas gerações de imagem.

**A arena anexada já existia.** O anexo fornecido pelo proprietário tinha 1248×832, RGB opaco, proporção 3:2. Na versão auditada, sua integração e enquadramento responsivo estavam pendentes.

## Cobertura existente

| Elemento | Situação comprovada | Ação |
| --- | --- | --- |
| Logo principal | PNG transparente integrado | Reaproveitar; ajustar escala/legibilidade no cabeçalho |
| Verso minimalista | JPG integrado em decks/mão adversária | Reaproveitar também durante animação de compra |
| H01/H02 | PNGs registrados e visíveis no jogo/seleção/leitura | Preservar identidade; derivações do mesmo master |
| Molduras dos cinco Timbres | Cinco PNGs extraídos do modelo LACAIO | Reaproveitar; separar linguagem por tipo |
| Símbolos de Timbres/Neutro | Seis alternativas SVG em AethraSigil | Harmonizar com os medalhões fornecidos; não estão ausentes |
| Ícone instalado/favicon | SVG/PNGs do protótipo já presentes | Conferir coerência com o Ícone Minimalista do Drive |
| Ícone Minimalista e verso detalhado do Drive | Referências existentes, não integradas como novos assets | Extração/adaptação se escolhidos; não regenerar marca |
| Arena enviada agora | PNG disponível fora do projeto | Organizar em worlds/, registrar, escurecer por CSS e testar recorte |
| Fundo atual | SVG do protótipo, ainda utilizado | Substituição pela arena disponível |

No celular, o logotipo completo fica pequeno no cabeçalho. Avaliar a marca compacta já fornecida para a mesa e manter o wordmark completo no lobby; não é necessário criar outra identidade.

## Inventário completo das cartas

O [CSV](VISUAL_ASSET_INVENTORY.csv) contém uma linha por carta, com ID, nome, Timbre, afinidade, status, prioridade, destino sugerido e brief. As composições abaixo são propostas visuais baseadas nos nomes/regras, sem criar biografias, regiões, espécies ou novos poderes canônicos.

| ID | Carta | Tipo | Timbre / afinidade | Estado | Brief de produção |
| --- | --- | --- | --- | --- | --- |
| H01 | Condutor da Brasa | Herói | Térmico | Integrada | Retrato pronto; preservar identidade e usar recortes do mesmo master. |
| H02 | Vetor de Marcha | Herói | Cinético | Integrada | Retrato pronto; preservar identidade e usar recortes do mesmo master. |
| H03 | Vigia do Pulso | Herói | Elétrico | Falta gerar | Sentinela vertical e angulosa, pulsos violeta discretos e metal dourado. |
| H04 | Escuta do Eco | Herói | Vibracional | Falta gerar | Figura concentrada, formas circulares e anéis âmbar; distinguir de fogo. |
| H05 | Farol da Vigília | Herói | Luminoso | Falta gerar | Sentinela marfim e ouro, clarão controlado e rosto legível. |
| L01 | Guardião da Brasa | Lacaio | Térmico | Falta gerar | Guardião sólido e brasa dirigida, silhueta robusta. |
| L02 | Batedor de Passo | Lacaio | Cinético | Falta gerar | Batedor em movimento e espiral turquesa orientada a um aliado. |
| L03 | Leitor de Faíscas | Lacaio | Elétrico | Falta gerar | Figura observadora decifrando padrões de faíscas violetas, sem palavras. |
| L04 | Distorcedor de Ecos | Lacaio | Vibracional | Falta gerar | Figura com ondas âmbar desviando um contorno adversário. |
| L05 | Sentinela do Clarão | Lacaio | Luminoso | Falta gerar | Sentinela com foco marfim restaurador, leitura de proteção. |
| L06 | Batedor de Trilha | Lacaio | Neutro | Falta gerar | Viajante leve, capa curta e equipamento prático; sem aura de Timbre. |
| L07 | Explorador de Margem | Lacaio | Neutro | Falta gerar | Explorador com equipamento de travessia e observação; distinto de L06. |
| L08 | Guia de Caravana | Lacaio | Neutro | Falta gerar | Guia estável com equipamento de viagem; sem símbolos mágicos. |
| L09 | Patrulheiro de Rocha | Lacaio | Neutro | Falta gerar | Patrulheiro robusto junto a rochas; sem inventar poder de pedra. |
| L10 | Vigia de Passagem | Lacaio | Neutro | Falta gerar | Vigia alto/largo junto a limiar genérico; sem novo lugar canônico. |
| L11 | Faísca Errante | Lacaio | Térmico | Falta gerar | Figura de brasa instável com contorno quebrado. |
| L12 | Corredor de Vetores | Lacaio | Cinético | Falta gerar | Corredor inclinado e linhas turquesa de movimento lateral. |
| L13 | Condutor Menor | Lacaio | Elétrico | Falta gerar | Condutor menor concentrando pequeno pulso violeta. |
| L14 | Sussurro Instável | Lacaio | Vibracional | Falta gerar | Figura sutil e ondas âmbar irregulares, leitura de perturbação. |
| L15 | Sentinela da Aurora | Lacaio | Luminoso | Falta gerar | Sentinela leve com luz marfim crescente, distinta de L05/H05. |
| F01 | Fenda de Calor | Feitiço | Térmico | Falta gerar | Fissura incandescente focalizada, brasa laranja sobre escuro. |
| F02 | Impulso Dirigido | Feitiço | Cinético | Falta gerar | Vetores e espiral turquesa concentrados numa direção. |
| F03 | Leitura de Pulso | Feitiço | Elétrico | Falta gerar | Rede de pulsos violetas revelados; sem palavras ou números. |
| F04 | Onda de Desvio | Feitiço | Vibracional | Falta gerar | Onda âmbar desviando fluxo ou contorno adversário. |
| F05 | Refração de Luz | Feitiço | Luminoso | Falta gerar | Luz marfim refratada em planos suaves, leitura de restauração. |
| A01 | Lâmina de Trilha | Arma | Neutro | Falta gerar | Lâmina prática de viagem em diagonal. |
| A02 | Machado de Margem | Arma | Neutro | Falta gerar | Machado de silhueta clara, metal envelhecido. |
| A03 | Martelo de Passagem | Arma | Neutro | Falta gerar | Martelo compacto e pesado, cabeça distinta. |
| A04 | Lança de Vigília | Arma | Neutro | Falta gerar | Lança esguia, ponta legível e margem segura. |
| A05 | Sabre de Caravana | Arma | Neutro | Falta gerar | Sabre curvo de viagem; foco no objeto principal. |
| C01 | Vale de Cinzas | Cenário | Neutro / Térmico | Falta gerar | Vale escuro com cinzas e calor residual nas bordas. |
| C02 | Passagem de Correntes | Cenário | Neutro / Cinético | Falta gerar | Passagem com fluxos curvos sugerindo deslocamento turquesa. |
| C03 | Campo de Descargas | Cenário | Neutro / Elétrico | Falta gerar | Terreno amplo e descargas violetas controladas. |
| C04 | Câmara de Ecos | Cenário | Neutro / Vibracional | Falta gerar | Câmara de arcos repetidos e ondas âmbar. |
| C05 | Terraço de Claridade | Cenário | Neutro / Luminoso | Falta gerar | Terraço aberto com luz marfim e centro limpo. |

Todas as Armas são **Neutras**. Todos os Cenários também são **Neutros**; `affinity` é um campo separado. O acento visual da afinidade não pode transformar o Timbre mecânico da carta. Heróis atuais não têm habilidade ativa; não pintar um novo poder como se fosse regra.

## Mapa de elementos por superfície

| Superfície | O que falta para completar o tema | Como produzir / reaproveitar | Prioridade |
| --- | --- | --- | --- |
| Lobby | Fundo final e composição da chamada principal; hierarquia mais clara da marca | Integrar arena existente; banner próprio é opcional, uma composição de ambiente reaproveitável | P0 integração / P2 banner |
| Ações do lobby | Ícones consistentes para jogar, deck, opções, continuar, voltar | Um conjunto SVG; substituir glifos genéricos sem esconder rótulos | P2 |
| Dificuldade | Medalhões/insígnias coerentes para Fácil, Normal, Difícil e seleção | Três variantes vetoriais; um painel compartilhado | P2 |
| Acervo e deck | Miniatura individual de carta, Heróis completos e visual do deck escolhido | Reutilizar cada ilustração; hoje as linhas mostram sigilo, nome e texto, sem ilustração | P1 |
| Opções e regras | Cabeçalhos, divisores e recursos ilustrados com o mesmo vocabulário | Mesmo kit de painel e ícones; diagramas SVG pequenos quando ajudarem a explicar | P2 |
| Mesa de batalha | Arena final, separação dos dois lados, posições vazias e ornamentação dos slots | Arena fornecida + bordas vetoriais/CSS; não pintar slots/controles no fundo | P0/P1 |
| Retrato do Herói | Três retratos faltantes e aro coerente com estado de alvo/pronto | Arte H03–H05 + um componente de aro com estados; não gerar avatares duplicados | P0 |
| Lacaios no campo | Quinze identidades próprias; bases e encaixes de ataque/vida coerentes | Novas ilustrações; mesmos recortes usados em mão/leitura/campo | P1 |
| Mão e carta ampliada | Imagens individuais, molduras por tipo, base Neutra, encaixes dos valores | Novas artes + extrações dos templates; nome/texto/custo/atributos continuam em HTML | P1 |
| Recursos | Acabamento consistente de Ekhon, Reserva, Desgaste, ataque, vida, durabilidade | Kit SVG; energia já tem cristais, não está sem representação | P1 |
| Turno e estado de ação | Botão de turno integrado ao tema e marcas de pronto/gasto/selecionado/bloqueado | CSS/SVG. Já existem indicação de turno, brilhos e bloqueios; falta harmonização, não lógica nova | P1 |
| Ataque por toque/arrasto | Mira, linha, halo e indicação de coluna com linguagem do Aethra | Refinar SVG/CSS existentes e preservar contraste de alvo válido/inválido | P1 |
| Arma equipada | Exposição temática do equipamento e durabilidade | Reutilizar A01–A05 em um componente de equipamento; depende também de UI, não só de PNG | P1/P2 |
| Cenário ativo | Imagem, emblema de afinidade e apresentação clara de dono/duração | Reutilizar C01–C05 em faixa/miniatura; hoje o painel central é principalmente textual | P1/P2 |
| Pagamento e Convergência | Painéis com recursos/selos e miniatura de quem será exaurido | Um kit de modal compartilhado + ícones + artes existentes; preservar previsões textuais | P2 |
| Animação de compra | Consistência visual entre verso estático e carta em voo | Reutilizar o verso integrado na animação; sem novo verso obrigatório | P1 |
| Invocação/ataque/feitiço | Identidade por Timbre nos efeitos e rastro; leitura clara do efeito | Cinco presets de cor/forma sobre partículas/SVG/CSS existentes | P2 |
| Dano/cura/morte | Marca gráfica coerente e alternativa com movimento reduzido | Refinar números/anéis/partículas e símbolo de morte atuais; sprites opcionais | P2 |
| Contrafluxo/Convergência/Ressonância | Selos distintos e consistentes, sem depender só da cor | Três símbolos vetoriais reutilizáveis; efeitos de Convergência não exigem uma segunda arte de cada Feitiço | P2 |
| Vitória/derrota/empate | Composição temática de encerramento | Um fundo de painel reutilizável e três medalhões SVG; hoje o resultado é predominantemente texto | P2 |
| Estados vazios/sem resultados | Mensagem e emblema discretos coerentes com o acervo | Um símbolo/pequena vinheta reutilizável; não pedir uma pintura por estado | P3 |
| Falha/carregamento de imagem | Fallback com identidade e dimensões consistentes | Manter SVG funcional; skeleton/ícone discreto por CSS/SVG | P2 |
| Instalação/PWA | Harmonia entre ícone instalado, marca e paleta final | Adaptar fonte do Drive e gerar tamanhos 192/512/máscara; identidade já existe | P2 |

Achados concretos: o pagamento usa painel verde genérico; o resumo de Cenário ocupa uma camada pequena/translúcida sobre a mesa; o botão de turno mantém o verde intenso herdado. No Cenário, a opacidade `.65` de `.in-match .midline` em `src/style.css` também afeta o popover inteiro, reduzindo a leitura. Corrigir esse acabamento por CSS, em uma etapa própria, independe de gerar a imagem C01. A nova arte precisa se estender a esses componentes com contraste e hierarquia, preservando a indicação distinta de ações legais. A classe `draw-card-back` ainda desenha um verso verde por CSS, enquanto os decks estáticos usam o JPG fornecido. A revelação de Feitiço também precisa receber o sistema visual final; gerar mais arquivos não resolve essa diferença de integração.

## Molduras: o que precisa ser extraído e o que precisa ser desenhado

As folhas do Drive contêm cinco tipos: Feitiço, Lacaio, Arma, Cenário e Herói. O app usa cinco recortes de **Lacaio** genericamente por Timbre, inclusive em outros tipos. Hoje o registro só distingue `Timbre`, não `kind` para escolher a moldura.

- **Já prontas:** cinco molduras coloridas de Lacaio.
- **Extrair dos materiais existentes:** cinco molduras de Herói e cinco de Feitiço, para os tipos coloridos presentes no catálogo. São **10 extrações**, não 10 novas ilustrações.
- **Desenhar/adaptar:** três bases Neutras para Lacaio, Arma e Cenário. Uma base Neutra universal pode atender a primeira entrega; três variantes dão identidade aos tipos. Não há folha Neutra comprovada no material inspecionado.
- **Adaptação de interface:** aro circular do Herói, medalhão de custo, encaixes de ataque/vida/durabilidade, nome e descrição. Usar vetores/bordas que se adaptem ao espaço em vez de deformar todo o PNG.
- **Futuro opcional:** molduras de Arma e Cenário coloridas restantes nas folhas. As Armas/Cenários atuais são Neutros; não entram no mínimo necessário para vestir o catálogo atual.

Com a opção de três Neutras, o sistema do catálogo atual passa de 5 para **18 molduras**: 5 Lacaio + 5 Herói + 5 Feitiço + 3 Neutras. Isso não significa 18 gerações: cinco já existem, dez vêm de extração e três são desenho/adaptação.

## Kits reutilizáveis de UI e efeitos

| Kit | Itens a desenhar/refinar | Meio indicado |
| --- | --- | --- |
| Navegação | Jogar, deck, opções, continuar, voltar, ler e cancelar | SVG; mesmas formas em todos os tamanhos |
| Recursos e mecânicas | Ekhon, Reserva, Desgaste, ataque, vida, durabilidade, Contrafluxo, Convergência e Ressonância | Nove símbolos; aproveitar o cristal e as formas já fornecidas |
| Cartas e mesa | Slots, aro do Herói, equipamento, medalhão de custo, encaixes de valores, indicação de Cenário | Componentes SVG/CSS com valores dinâmicos |
| Estados | Normal, disponível, indisponível, selecionado, pronto, gasto, alvo válido, inválido, coluna bloqueada, foco de teclado | Variantes do mesmo componente, com rótulo/forma além da cor |
| Painéis | Tela, modal, faixa de turno e resultado | Um vocabulário comum de bordas/adornos; evitar uma imagem inteira por tela |
| Efeitos | Cinco Timbres + Neutro, dano, cura, invocação, compra, morte, Convergência/Ressonância | Presets SVG/CSS/partículas; sprites transparentes apenas se necessários |

Não são necessários novos mapas políticos, novos mundos, personagens de menu, vídeos, música, raridades ou facções para concluir a aparência do app atual. Esses itens seriam expansão de escopo. Não criar ícones de raridade que o catálogo não possui.

## Especificações para a fila de arte

- **Heróis/Lacaios:** master vertical 2:3, PNG com alfa real para figuras isoladas, sem nomes/valores/moldura. Rosto e silhueta dentro de margem segura; validar círculo e janelas horizontais antes de aprovar. H01/H02 estabelecem o estilo, não devem ser regenerados.
- **Armas:** objeto isolado com alfa, composição diagonal e extremidades protegidas; `contain` quando o corte perder informação. Mesmo master para carta e equipamento.
- **Feitiços:** efeito legível em miniatura, com foco central. Alfa quando isolado; fundo opaco é aceitável se fizer parte da cena. Não embutir estatísticas nem uma segunda versão só para Convergência.
- **Cenários:** ambiente opaco panorâmico com foco aproveitável em cartão; usar Gemini conforme a divisão de produção já pedida. Reutilizar a mesma imagem na carta e na faixa de Cenário.
- **Heróis e personagens:** gerador integrado, conforme a preferência do proprietário. Para molduras, começar pelos materiais já fornecidos.
- **PNG de moldura:** interior/exterior transparentes, encaixes vazios e borda fina. Ícones e ornamentos pequenos em SVG para não perder leitura no celular.
- **Versões otimizadas:** manter master e exportar derivados leves por tamanho, sem um novo desenho para cada miniatura. O pacote atual soma ~14,6 MB; acrescentar 33 PNGs grandes e colocar tudo no precache aumenta muito a primeira carga. Definir orçamento, carregamento sob demanda e cache por uso antes de ampliar.
- **Integração:** `CARD_VISUALS` por ID; `TIMBRE_VISUALS` precisa evoluir para seleção por tipo quando receber as novas molduras. Dados e regras continuam em `src/game/aethra/cards.ts`. `affinity` permanece diferente de Timbre.
- **Interação:** nenhum adorno deve capturar eventos, esconder números ou alterar anchors de toque/arrasto. Garantir contraste sobre a arena e alternativa com movimento reduzido.

## Ordem sugerida de produção

1. Integrar arena já entregue; definir orçamento de imagens e completar H03/H04/H05.
2. Produzir L06–L10 e L11–L15; dar prioridade às cartas iniciais e frequentes na mesa.
3. Completar L01–L05, base Neutra e componentes da mesa/recursos.
4. Produzir F01–F05 e A01–A05; extrair molduras de Herói e Feitiço.
5. Produzir C01–C05 e apresentar Cenário/equipamento ativo usando as mesmas artes.
6. Concluir menus, diálogos, resultados, presets de efeitos e ícones instalados.

As prioridades organizam produção visual; não substituem a [auditoria funcional guardada](AUDIT_BACKLOG.md). Um mapa completo pode ser produzido em lotes, sem exigir todas as imagens antes de melhorar o tema.

## Evidência e limites

Fontes: catálogo/registro, AethraShell, AethraGame, AethraMotion, AethraSigil, CSS, manifest e arquivos locais; templates e Ícone Minimalista do Drive inspecionados; arena anexada inspecionada. A revisão de telas em navegador é registrada abaixo. Não confundir item inexistente com acabamento provisório já funcional.

Revisão no HTTPS publicado, Chromium em contextos isolados: **390×844 e 1440×900**. Capturados lobby, dificuldade, opções/regras, editor, partida, leitura de carta, pagamento, Convergência, Cenário e vitória — **20 capturas**. Estados específicos foram preparados por fixtures de partida em localStorage nesses contextos; isso não equivale a percorrer todas as combinações de jogo. Não foram usados dados pessoais do navegador habitual.

Os dois retratos integrados carregaram nas duas larguras; nenhum 404 registrado. Um círculo aparentemente vazio na primeira captura era apenas momento anterior ao carregamento: as imagens finais foram refeitas esperando os arquivos. Não foi classificado como ilustração ausente ou bug confirmado.

Evidências locais do ambiente da auditoria:

- `audit-visual-{390,1440}-{lobby,dificuldade,opcoes-regras,editor,partida,leitura,pagamento,convergencia,cenario,vitoria}.png`.
- `audit-visual-superficies.json`: viewports, erros e retratos carregados.

Exemplos capturados incluíram pagamento móvel, Cenário móvel e acervo desktop. As capturas não fazem parte deste repositório.

Derrota/empate foram mapeados pelo código que compartilha o mesmo componente de resultado; não receberam capturas próprias nesta auditoria. PWA/efeitos transitórios foram complementados pela leitura do código. Não houve teste em aparelho físico, nova validação offline ou repetição funcional completa neste trabalho de inventário. O relatório é um mapa de produção visual, não garantia de ausência de bugs.
