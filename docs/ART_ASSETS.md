# Primeiro pacote visual do Aethra

Os pontos da auditoria estão em [AUDIT_BACKLOG.md](AUDIT_BACKLOG.md), adiados a pedido do proprietário. Esta etapa altera apresentação e arquivos visuais, mantendo o catálogo, regras, IA e gestos. Nexus clássico permanece como base.

## Origem e arquivos

Referências fornecidas pelo proprietário: [09. Direção de Arte no Drive](https://drive.google.com/drive/u/0/folders/1_POu4qn286LQ7lUYBmUKgNkIdnwRNji3). Os originais no Drive foram apenas lidos.

| Arquivo em public/aethra | Origem e tratamento |
| --- | --- |
| branding/logo.png | Logo Principal.jpg; extração do logotipo completo pelo gerador integrado, com fundo transparente |
| branding/back-minimal.jpg | Verso da Carta (Minimalista).jpg; cópia do original |
| frames/termico.png | Templates de Cartas (Timbre Térmico - Final).jpg |
| frames/cinetico.png | Templates de Cartas (Timbre Cinético) (2).jpg |
| frames/eletrico.png | Templates de Cartas (Timbre Elétrico).jpg |
| frames/vibracional.png | Templates de Cartas (Timbre Vibracional) (2).jpg |
| frames/luminoso.png | Templates de Cartas (Timbre Luminoso) (3).jpg |
| frames/hero-*.png e frames/spell-*.png | Molduras de Herói e Feitiço extraídas das folhas originais do Drive |
| frames/neutral-*.png | Bases Neutras adaptadas dos modelos metálicos de Lacaio, Arma e Cenário |
| heroes/H01.png | Condutor da Brasa; personagem original gerado no modo integrado |
| heroes/H02.png | Vetor de Marcha; personagem original gerado no modo integrado |
| worlds/arena.webp | Arena do Gemini fornecida pelo proprietário, otimizada para WebP |
| worlds/arena-prototype.svg | Ambiente SVG anterior preservado |

As cinco molduras são extrações adaptadas por geração de imagem, baseadas no segundo modelo (LACAIO) de cada folha. Não são recortes pixel a pixel. Letras, números e preenchimentos foram removidos; textos e valores continuam em HTML. O registro visual permite reutilizar a moldura por Timbre sem duplicar atributos de combate.

Os retratos são propostas visuais iniciais, sem introduzir biografias ou novos poderes no cânone. As novas ilustrações são geradas no Gemini, recortadas localmente quando necessário e exportadas para WebP. A origem de cada carta é identificada pelo seu ID no nome do arquivo.

## Gemini

Foi gerada uma arena circular vista de cima, navy/verde-petróleo, ouro antigo e cinco focos de energia nas bordas, com centro livre para cartas. [Conversa da arena](https://gemini.google.com/app/5870b8923a19dc40).

O proprietário forneceu a imagem original da arena em 1248×832. O arquivo otimizado está em `worlds/arena.webp` e é usado no lobby e na mesa. O [mapa de produção visual](AUDIT_VISUAL.md) registra os briefs e a auditoria inicial.

Prompt enviado: Gere uma imagem original para o fundo de batalha do jogo Aethra Card Game. Arte de ambiente de fantasia arcana, pintura digital detalhada, arena circular de pedra antiga vista de cima, metal dourado envelhecido e inscrições abstratas nas bordas, ambiente azul-grafite escuro e verde-petróleo com névoa discreta. Cinco pequenos focos de energia nas bordas: brasa laranja, turquesa, violeta elétrico, âmbar e luz marfim. Centro escuro, amplo e limpo para cartas e interface. Sem personagens, cartas, números, letras, texto, logotipos ou interface pronta. Composição panorâmica 1536x1024 com recorte vertical funcional. Apenas ambiente visual, sem criar fatos de cânone.

## Prompts do gerador integrado

Logo: background-extraction. Preservar o logotipo AETHRA CARD GAME completo e os cinco medalhões do original; remover céu, luas e partículas; fundo alfa real; sem redesenhar letras.

Molduras: background-extraction. Extrair apenas o segundo quadro da esquerda, LACAIO, em PNG vertical 2:3. Preservar contorno fino, medalhão de custo superior esquerdo e encaixes inferiores vazios. Remover todos os textos, números, outras molduras, fumaça e preenchimento. Interior e exterior transparentes. Sem nova ilustração; contorno perto das bordas com pequena margem. Paletas: Térmico bronze/brasa; Cinético prata/turquesa; Elétrico ouro/violeta; Vibracional ouro/âmbar; Luminoso prata/marfim.

### H01

Original Aethra Card Game character concept: Condutor da Brasa. A mature broad-shouldered dark-skinned man with close-cropped hair, navy cloak, aged golden armor details, hands channeling contained orange embers. Premium painterly fantasy trading-card illustration, precise face and hands, elegant restrained energy, graphite navy and aged gold art direction. Isolated single waist-up character portrait, 2:3 canvas, head fully visible and face near upper central third, ample safe margin, arms within canvas. Strong distinct silhouette readable on mobile. Truly transparent background including outside silhouette, no scenery, no ground, no vignette rectangle, no text, no symbols, no frame, no numbers. New original character, not based on any existing franchise.

### H02

Original Aethra Card Game character concept: Vetor de Marcha. An athletic woman with olive skin and swept-back dark hair, advancing elongated silhouette, navy armor, flowing cape ribbons and a turquoise kinetic spiral. Premium painterly fantasy trading-card illustration, precise face and hands, elegant restrained energy, graphite navy and aged gold art direction. Isolated single waist-up character portrait, 2:3 canvas, head fully visible and face near upper central third, ample safe margin, arms within canvas. Strong distinct silhouette readable on mobile. Truly transparent background including outside silhouette, no scenery, no ground, no vignette rectangle, no text, no symbols, no frame, no numbers. New original character, not based on any existing franchise.

### Extração de molduras

Use case: background-extraction. Edit the attached Aethra card template sheet. Extract ONLY the SECOND frame from the left (LACAIO). Deliver ONE straight-on isolated portrait 2:3 PNG frame. Preserve its thin [palette] outline, empty upper-left cost medallion and two empty lower corner stat sockets. Remove ALL letters, words, headings, numbers, other frames, sheet background, smoke and interior fill. Both the large interior opening (including description area) and everything outside the selected frame MUST be truly transparent alpha, not a checkerboard or solid backdrop. Keep outline thin, sharp and close to canvas edges with tiny safe margin, so it can overlay separate character art and live HTML name/description/stats. No new illustration, no labels, no numbers. Preserve original frame identity.

Palette: silver gunmetal and turquoise (Cinético); aged gold bronze and violet (Elétrico); antique gold and amber resonance circles (Vibracional); silver platinum and ivory light (Luminoso). Térmico usa o mesmo pedido de extração com bronze e brasa.

## Conferência

Leitura do canal alfa por System.Drawing: logo e retratos com canto alfa 0; cinco molduras com canto e centro alfa 0. Molduras e retratos em 1024x1536; logo em 1544x1019. Essas amostras confirmam transparência real nos pontos lidos, sem substituir inspeção visual completa.

Validação local: 71 testes aprovados; build aprovado; suíte móvel 45 aprovados e 13 não aplicáveis; os 7 casos de ataque touch foram repetidos após o ajuste final de altura do retrato e passaram. Inspeção em 320x568, 390x844 e 1440x900 sem 404 nem overflow horizontal, com retratos e valores visíveis. Teste de erro forçado mantém o SVG; cache offline contém os dez arquivos e o lobby abriu após recarregar sem rede. Testes móveis usam emulação; não foi testado aparelho físico.

Arquivos organizados por função e ID; instruções para inserir novas artes e editar dados em [ART_PIPELINE.md](ART_PIPELINE.md). Nenhum serviço, assinatura ou recurso pago novo foi criado.

Os dez arquivos originais somavam 14.620.916 bytes (~14,6 MB). As novas ilustrações de cartas são exportadas em WebP e carregadas sob demanda, preservando o alfa quando necessário. As novas molduras também são armazenadas após o primeiro uso.

A publicação usa o pipeline já existente do Worker nexus-project, sem novos bindings ou serviços. Conferido em 01/01/2027: o limite de minutos do build não foi atingido; arquivos são servidos diretamente. [Static Assets: armazenamento e solicitações gratuitos](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).
