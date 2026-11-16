# Interface: preferências e padrões visuais

Regras de aparência que valem para o app inteiro. O padrão das telas de pergunta fica em [EXERCICIOS.md](EXERCICIOS.md#padrão-das-telas-de-pergunta); o visual dos duelos, em [DUELS.md](DUELS.md).

## Preferências do dono

- Seguir EXATAMENTE o print/design enviado; não "mesclar" painéis por conta própria. Fundo ÚNICO e persistente: `components/ui/AppBackground.tsx` no layout raiz (`cover center`, lua) + camada fosca `.frost` (vidro jateado: tinta + blur + grão) cuja intensidade muda por rota (`frostLevelFor`: light = jornada/aprender/início, medium = login/rankings/perfil/flashcards, heavy = exercícios/desafio/escrita). Páginas NÃO criam fundo próprio nem usam `bg-[#101114]` no wrapper. O mapa SVG da jornada usa `slice` para alinhar com o fundo. Dev: ao editar CSS global, reinicie o servidor e apague `.next` (o dev serve CSS velho).
- Sem moldura/aura escura no círculo da etapa. Sem cortes secos em brilhos.
- Imagens: sempre WebP otimizado (o PNG de 4 MB foi trocado por 110 KB).

## Cabeçalho padrão das telas (09/11/2026)

- **Cabeçalho padrão das telas (09/11/2026)**: `components/ui/PageHeading.tsx/.css` — ícone vermelho `#ef4444` à esquerda; texto japonês cinza (13px, 2px de espaçamento), título em Playfair Display Bold (`--font-title`, só peso 700 latino, 34–48px) em marfim `#f0e8e2`, descrição em Inter cinza `#b8b2b6`; sem brilho/gradiente. Usado em Quadros, Duelo e Ranking, que dividem o mesmo contêiner (`--u`, largura `104u`, centralizado, padding lateral `2,9u`) para o título ficar no mesmo lugar nas três; em Duelo e Ranking a base alinha com a margem inferior (Duelo divide o espaço que sobra entre as seções). Pendente (estudo): adotar o padrão em Hiragana (etapas) e Início.

- **Flashcards (13/11/2026)**: `/flashcards` usa o mesmo título editorial (Playfair marfim + japonês cinza ao lado), com voltar redondo à esquerda e Configurações à direita; detalhes em [FLASHCARDS.md](FLASHCARDS.md#tela-nova-janelinha-e-app-nativo-13112026). A janelinha `/flashcards/mini` continua usando o `AppBackground` (não cria fundo próprio); a rota só muda o recorte para `74% 38%` e a camada para `heavy`.

## Portão Torii no cume

- **Padrão Oficial de Módulos (Portão Torii no Cume ⛩️):** O topo do Monte Fuji em TODA jornada de módulo (`summit`, último nó da trilha) é padronizado como o Portão Torii Sagrado (`/images/torii-summit.webp`) com ancoragem de sombra suave, iluminação dinâmica carmesim e efeito sutil no hover (`scale(1.04) translateY(-3px)`). Ao clicar no portão, abre-se o seletor flutuante minimalista exatamente na posição do cursor do mouse contendo: 1) **Desafio Final** (conclusão do módulo) e 2) **Modo Tempo** (speedrun 60s, liberado exclusivamente após a conclusão do módulo). Todos os templates (`standard`, `express`, `audio_focus`, `calligraphy_focus`) e módulos futuros seguem estritamente esta arquitetura centralizada em `JourneyMap.tsx`.

## Cartões, centralização e tela do módulo

- **Cartões das telas de ensino** (introdução do módulo, prática de dakuten, fim de família, palavras e caligrafia): sem pastilha de título, fundo `bg-white/[0.04]` com contorno fino de 1px (sem gradiente nem borda colorida) e botão principal em vermelho liso `#ef4444`. As telas de resultado (`ActivityCelebration`, sucesso, e `ActivityFailure`, falha) também: selo e textos de cima iguais, cartões planos e neutros. Fracasso (14/11/2026): cabeçalho editorial (残念 cinza + título Playfair marfim), selo menor, resumo (erros | progresso | RP), "Questões que você errou" em grade com rolagem interna (sua resposta em `#f87171`, correta em `#4ade80`), jornada e ações (Tentar novamente em vermelho liso). Vermelho só nos destaques; texto mínimo de 11–13px. Usa o `useCompletionFit` da celebração. Em tela baixa (≤820px de altura) e no celular em pé a faixa da jornada some (o progresso já está no resumo); no celular em pé o selo também some e os erros viram linhas compactas. A introdução não tem mais a pastilha "Módulo — Introdução".
- **Ranking, ranking do módulo e Elo** seguem o mesmo padrão plano (`.ranking-glass`, `.elo-panel`, linhas de seleção e de revisão): fundo translúcido + contorno de 1px; só os destaques (1º lugar, revisão vencida, elo atual, aviso) usam fundo/contorno vermelho translúcido e o botão principal é vermelho liso.
- **Centralização**: as teclas de caracteres (`.choice-grid-chars`) são `flex-wrap justify-center`, com o número de colunas em `--cols`/`--cols-sm` (3 opções = 3 colunas; a última fileira incompleta fica centralizada). Evite `grid-cols-N` fixo para listas de tamanho variável.
- **Tela do módulo** (`InteractiveModuleJourney`): caixa esquerda plana (sem os botões de som; lista simples dos caracteres, ranking como botão redondo no topo) e, só em telas `lg+`, o texto "Sua jornada até o Monte Fuji" no espaço livre do mapa. No celular o texto não aparece (o mapa ocupa tudo e os detalhes ficam no quadradinho). Zoom alto do sistema (14/11/2026): o mapa encolhe com a tela, mas o painel tem tamanho fixo e cobria a Introdução. O painel calcula onde cai o primeiro nó (mesmo recorte `slice`) e, só se for encostar, recebe `data-compact="1"` (espaços e textos menores, sobe para perto da barra) ou `"2"` (espaços menores, recorde em 13px numa linha e descrição em 2 linhas com o botão "Ler mais"/"Mostrar menos", para nunca esconder texto; aberto, o painel pode cobrir o mapa). Nunca usa barra de rolagem; nas telas normais nada muda.

- **Caligrafia com zoom alto (14/11/2026)**: variante `short-desk` (`@custom-variant` em `globals.css`: largura ≥768px e altura ≤820px). Nela, a fileira de caracteres sobe para o centro da barra do `FocusScreen`, fases e dica dividem uma linha, a barra de ferramentas não quebra e o quadro (quadrado) tem largura `calc(100dvh - 266px)`, com mínimo de 300px. Telas mais altas e o celular em pé não mudam. Use `short-desk:` em outras telas que precisem caber sem rolar com zoom alto.

## Celular em pé

- **Celular em pé (só `max-sm:portrait:` / `@media (max-width:639px) and (orientation:portrait)`; computador não muda):** (1) Aprender: a barra lateral some e entra uma faixa horizontal de etapas; ordem hero → etapas → módulos (sem rolagem interna) → progresso. (2) Jornada do módulo: fundo e caminho próprios (`public/images/journey-mobile.webp`, SVG `.journey-mobile` em `JourneyMap.tsx`, âncoras `MOBILE_ANCHORS` em `geometry.ts`, mesmo recorte `slice` da imagem), rótulos grandes (sem RP escrito no mapa); o painel lateral vira só um quadradinho no canto que abre os detalhes ao tocar (`InteractiveModuleJourney`). Tablets seguem com a lista de blocos. (3) Alternativas de escolha maiores (`ChoiceFeedback.css`). (4) Caça-palavras: grade ocupa a largura (células por `cqw`), lista em 2 colunas, chip "Caça-palavras" e contador em pílula, no padrão dos fios. Largura do espaço da pergunta: `questionWidthClass()`.

## Telas e utilitários

- `src/app/stage/[stageSlug]/page.tsx` — tela Aprender (grade: Etapas | cabeçalho + módulos | Seu Progresso; progresso alinhado à linha de "Módulos").
- `src/components/ui/Navbar.tsx` (barra 112px), `Petals.tsx` (pétalas), `PageSkeleton.tsx` (usado pelos `loading.tsx`), `src/components/stage/StageEmblem.tsx` (círculo de etapa, igual para todas).
- CSS util em `globals.css`: `animate-up/fade/moon/shine/pulse-btn`, `.petal`, `.module-fade-list/.module-fade-item` (fade ao rolar, CSS puro).

## Nome do app: NihongoClimb (06/11/2026)

- O app se chama **NihongoClimb** (antes Nihongo Club) em todo texto visível: título da aba (`NihongoClimb — 日本語の頂へ`), barra superior, login/cadastro, painel admin, duelos e documentação. O nome vem do componente `components/ui/BrandName.tsx`: ao passar o mouse em "Climb" as letras viram o kanji **登** (noboru: subir, escalar), sem mudar a largura. Use `<BrandName/>` sempre que o nome aparecer com a identidade visual.
- Não foram renomeados identificadores internos: repositório/URL `nihongo-club`, chaves de localStorage (`nihongo-sfx`), cookies e eventos (`nihongo:rank-check`), nem comentários das migrações já aplicadas.

## Pré-visualização do link (06/11/2026)

- `src/app/layout.tsx` define Open Graph + Twitter (`summary_large_image`) com a imagem `public/images/og-image.png` (1200×630, 145 KB: logo 日, "NihongoClimb", "Escale o japonês até a fluência." e o Fuji com a lua), título "NihongoClimb — 日本語の頂へ", descrição e `theme-color` `#b8323c` (cor da faixa do cartão no Discord). O endereço absoluto vem de `siteUrl()`: `NEXT_PUBLIC_APP_URL` (se não for localhost) → `VERCEL_PROJECT_PRODUCTION_URL` → `https://nihongo-club.vercel.app`. Com domínio próprio, defina `NEXT_PUBLIC_APP_URL` na Vercel.
- Para trocar a imagem, gere outra 1200×630 e salve com NOME NOVO (Discord e WhatsApp guardam a antiga em cache por dias; `/images/*` também tem cache de 1 dia) e atualize `SHARE_IMAGE`. O Discord só atualiza a prévia de um link já enviado depois de um tempo; para forçar, acrescente `?v=2` ao link.

## Menu da foto e Configurações (16/11/2026)

- **Onde**: `components/ui/user-menu/` (`UserMenu`, `SettingsPanel`, `JellySlider`), usado pelo `Navbar`. A foto não se mexe ao abrir.
- **Menu** (Spring dropdown, designbookmark.com/motion#db-spring-dropdown): altura em mola (300/23), linhas caindo em cascata (0,05 s + 0,045 s por linha), destaque do hover que estica entre as linhas (borda da frente 620/36, de trás 200/20). Itens: Meu Perfil, Configurações, Painel Admin (só admin), Sair da conta.
- **Configurações**: janela que sai da linha "Configurações" como gota, no mesmo filtro goo das duas formas (desfoque 7px; separam-se a partir de ~12px, repouso a 16px). Ao lado do menu no computador; embaixo dele com menos de 640px de largura ou sem espaço. O conteúdo fica parado e é recortado pela gota (`clip-path`).
- **Conteúdo**: efeitos sonoros (botão de volume liga/desliga, slider, ícones para ouvir acerto/erro/conclusão/subida de elo), voz japonesa (liga/desliga, slider, ♀/♂ só com o acervo, ouvir) e teclado de kana. Tudo em localStorage, só neste aparelho. Senha e "Sair de todos os aparelhos" continuam em Editar perfil.
- **Slider**: Jelly slider pequeno, sem régua (molas `--slider-*` do tokens.css). Molas extras em `SPRINGS` de `kana-keyboard/springs.ts`.
- **Teclado**: Esc fecha primeiro as Configurações, depois o menu; setas ↑/↓ andam pelos itens.

## Dica de desenvolvimento

- Dica de desenvolvimento: ao mexer em CSS global ou componentes de cliente e a tela parecer antiga, pare o servidor, apague `.next` e suba de novo.
