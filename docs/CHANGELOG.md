# CHANGELOG — NihongoClimb

Todas as alterações notáveis deste projeto são registradas neste arquivo.

## [1.5.0] - 2026-11-02
### Jornada do módulo, Aprender redesenhada e performance
- Nova tela `/stage/[stageSlug]/module/[moduleId]` (Seu caminho até o Monte Fuji) com 6 níveis; progresso em `module_step_progress` (Aprender/Escrita) e derivado de tentativas com 0 erros (exercícios).
- Novo exercício `word` (Palavras com Vogais) e `WORDS` em `data.ts`.
- Aprender: barra superior de 112px, círculo de etapa reutilizável, pétalas, fade de módulos ao rolar.
- Performance: consultas deduplicadas e em paralelo, `loading.tsx` com esqueleto, fundo e emblema em WebP.
- Exercícios variados (clicar, escrever, montar com hiraganas, tradução), 8 palavras e Modo Tempo com ranking próprio.
- Escrita em 3 fases por caractere (siga, copie, de cabeça) com revisão e tela final; fundo único no layout raiz.
- Nível Escrita: pincel de caligrafia (`perfect-freehand`), apagar traço, limpar, desfazer/refazer (Ctrl+Z/Ctrl+Y), desenhos em SVG leve salvos no navegador e na tabela `writing_drawings`.

## [1.4.1] - 2026-11-02
### Alinhamento Estético e Animações Cinematográficas (Protótipo Nihongo Learn)
- **Fundo Noturno e Atmosfera Visual**:
  - Aplicação dos gradientes atmosféricos cinematográficos do protótipo (duplo gradiente horizontal e vertical de 90° e 180°), garantindo máxima nitidez e imersão.
  - Brilho suave animado sobre a lua vermelha (`animate-moon`).
- **Animações e Efeitos Fluidos**:
  - Adicionadas animações `@keyframes up`, `@keyframes shineSweep`, `@keyframes pulseButton`, `@keyframes ringProgress` e `@keyframes navUnderline` no design system.
  - Botão CTA "Continuar" com efeito de pulsação luminosa e varredura de brilho contínuo (`animate-shine`).
  - Barra de progresso linear e gráfico donut com animação de expansão e preenchimento fluido.
  - Indicador da aba ativa na Navbar com animação de escala centralizada e difusão de gradiente com box-shadow vermelho.
- **Transições Interativas**:
  - Cards com efeito translúcido em degradê e microinterações de hover (`hover:-translate-y-1` e `hover:border-red-500/40`).

## [1.4.0] - 2026-11-02
### Reformulação Total da Tela de Aprender & Polimento Global
- **Nova Tela "Aprender" (Grid Assimétrico de 3 Colunas)**:
  - **Coluna Esquerda (Sidebar de Etapas - ~260px)**: Card vertical translúcido (`#0f0f12]/65`, blur 8px) com item ativo Hiragana estilizado com gradiente avermelhado, borda carmesim, box-shadow e ícone de Torii exclusivo; itens bloqueados (Katakana, Vocabulário, Gramática) com ícone de cadeado.
  - **Coluna Central (Hero Banner + Módulos - ~720px)**: Emblema circular da lua de sangue com Torii (116px), badge "Etapa 1", título Hiragana 36px bold, barra de progresso linear (8.3% em `#D9383A`). Lista de módulos com card ativo "Vogais" (borda lateral vermelha, hiragana "あ", métricas de 5 caracteres e melhor tempo, CTA "Continuar") e 3 cards de módulos bloqueados com caracteres "か", "さ", "た".
  - **Coluna Direita (Seu Progresso & Seus Recordes - ~270px)**: Card alinhado verticalmente à seção de módulos com gráfico SVG Donut centralizado (8%), legenda de módulos e 3 linhas completas de estatísticas e recordes reais do usuário.
- **Barra Superior Refinada**:
  - Altura padronizada de 72px com retângulo/gradiente escurecido suave no topo (`#0a0b0e]/95` a transparente) separando a navegação do cenário.
  - Alinhamento refinado com respiro lateral de 40px (`max-w-[1440px] px-10`), espaçamento harmonioso dos 4 links centrais (`gap: 36px`), indicador ativo com brilho radial difuso e avatar circular de 36px com borda cinza e ChevronDown.
- **Fundo Noturno Aprimorado & Novo Wallpaper**:
  - Novo wallpaper de alta resolução integrado e convertido para 2K (`japanese-night-bg.png`).
  - Camada de escurecimento suave global aplicada para contraste equilibrado sem perda de saturação.
- **Efeitos Visuais e Transições**:
  - Cards com efeito translúcido em degradê (`card-sheen`), realce de bordas luminosas e transição suave ao passar o cursor (`hover:-translate-y-0.5`).
  - Animação suave de entrada de tela (`animate-page-enter`) na troca entre as abas.

## [1.3.2] - 2026-11-02
### Refinamento Visual Conforme Referência Exata
- **Fundo Nítido & Resolução 2K**:
  - Remoção da camada de gradiente escuro artificial que turvava o fundo, restaurando a nitidez do céu estrelado, da névoa e das montanhas.
  - Background noturno japonês atualizado com upscale 2K (2048x1152) e filtro de nitidez Lanczos para visualização perfeita em qualquer resolução.
- **Barra Superior Transparente e Reorganizada**:
  - Fundo 100% transparente (`bg-transparent`) e sem borda inferior, integrando-se organicamente com o céu e os galhos de sakura.
  - Navegação reposicionada à esquerda, posicionada logo após o logotipo, deixando a metade direita totalmente livre para o Monte Fuji e a lua vermelha.
  - Ícone de `Início` com preenchimento sólido carmesim (`House` com `fill-current`) quando ativo, igual à referência.
  - Ícone de `Perfil` padronizado com silhueta reta `User` (substituindo `UserRound`).
- **Posicionamento Vertical & Escrita em Japonês**:
  - Conteúdo reposicionado verticalmente mais para baixo (`pt-16 sm:pt-24 lg:pt-32 xl:pt-36`), com distribuição equilibrada no eixo vertical.
  - Escrita em japonês `おかえりなさい` ampliada (`text-lg sm:text-[22px] lg:text-[24px]`) com a listra sutil vermelha carmesim ao lado (`bg-[#B83C45]/80`).

## [1.3.1] - 2026-11-02
### Ajustes de Escala e Fidelidade Visual da Home (Dashboard)
- **Alinhamento e Escala da Home**:
  - Container do conteúdo reposicionado a ~13% da viewport (`max-w-[1600px]`, `px-6 sm:px-12 lg:px-16 xl:px-24`), eliminando o espaçamento comprimido anterior e alinhando verticalmente o logotipo do cabeçalho com o conteúdo.
  - Seção de boas-vindas com escala tipográfica expandida (`text-4xl sm:text-[52px] lg:text-[56px]`), com o nome do usuário em destaque carmesim (`#B83C45`).
  - Atualização do subtítulo motivacional para `"Continue sua jornada no japonês e seja o melhor do papo da madrugada."`.
  - Ampliação do card principal de aprendizagem para largura total de ~730px e altura proporcional, com ícone `BookOpen` maior, barra de progresso mais ampla e botão `Continuar` expandido (`w-full sm:w-[178px] h-[52px] sm:h-[58px]`).
  - Ampliação dos 3 cards inferiores de estatísticas para preencher harmonicamente os mesmos 730px, com fontes numéricas ampliadas e remoção de truncamento em "Sem classificação" para evitar corte de texto.
- **Cabeçalho Mais Espaçoso**:
  - Altura do cabeçalho aumentada para ~90px (`h-[88px] sm:h-[90px]`).
  - Logotipo `日.` e tipografia da marca aumentados.
  - Navegação central com espaçamento generoso (`gap-6 sm:gap-10`) e indicador inferior alinhado à borda inferior da barra.
  - Avatar do usuário aumentado para `w-9 h-9 sm:w-10 sm:h-10`.

## [1.3.0] - 2026-11-02
### Implementação Fiel da Tela Inicial (Dashboard)
- **Tela Inicial (Dashboard) Baseada na Referência Oficial**:
  - Composição com imagem de fundo japonesa noturna (`japanese-night-bg.png`) e overlay gradiente lateral suave (`#101114`), mantendo o Monte Fuji, a lua de sangue e a água límpidos à direita.
  - Saudação editorial `おかえりなさい ──` com título `Bem-vindo de volta,` e **nome dinâmico do usuário autenticado em vermelho carmesim** (`display_name` real com fallback para `username`, substituindo "Amigo!").
  - Card de continuidade da aprendizagem (`Hiragana — Vogais`) com ícone `BookOpen`, barra de progresso dinâmica em carmesim (`0 / 5`), e botão de ação `Continuar` com ícone `Play`.
  - Grade horizontal de 3 cards de estatísticas com dados reais do usuário:
    1. *Melhor tempo (exercícios)*: Menor tempo oficial registrado entre os speedruns (ou `--`).
    2. *Melhor resultado (desafio geral)*: Acertos máximos no desafio da etapa (ou `--`).
    3. *Sua posição (no geral)*: Classificação oficial na leaderboard da etapa (ou `Sem classificação`).
- **Navegação Superior Refinada**:
  - 4 itens lineares centrais: `Início` (`House`), `Aprender` (`BookOpen`), `Rankings` (`Trophy`) e `Perfil` (`UserRound`).
  - Indicador ativo com ícone e texto vermelhos e barra inferior carmesim `#B83C45`.
  - Dropdown interativo de perfil e encerramento de sessão no avatar do usuário.

## [1.2.0] - 2026-11-02
### Reformulado com Fidelidade Rigorosa à Referência
- **Reprodução Fiel da Tela de Login & Cadastro**:
  - Implementação precisa do card central de 414px × 497px com bordas de 23px (`#151619`, borda `#292B30`).
  - Utilização do asset oficial do logotipo caligráfico `日` com o círculo vermelho em alta fidelidade (`public/images/logo-sun.png`).
  - Tipografia unificada com Google Font `Inter` (`400`, `500`, `600`, `700`) e título oficial com `Nihongo` em `#E8E8E8` e `Club` em `#B83C45`.
  - Subtítulo `Aprenda japonês. Supere seus amigos.` em 13px e cor `#777980`.
  - Campos de entrada de 50px de altura (`#1D1F23`, raio 15px, ícones `UserRound` e `LockKeyhole` em `#85878D`) com alternador de visibilidade de senha funcional (`EyeOff`/`Eye`).
  - Botão principal `Entrar` em 44px de altura, raio 14px, cor `#B83C45` (hover `#C94A52`, active `#9E323A`).
  - Divisor `ou` com linha fina `#292B30` e texto `#65666B` em 12px.
  - Botão secundário `Criar Conta` com 44px, raio 15px, contorno `#303238` e texto `#E8E8E8`.
  - Background noturno japonês escurecido como cenário atmosférico suave atrás do card centralizado.
- **Harmonização do Sistema de Cores Global**:
  - Todas as páginas internas (Dashboard, Etapas, Flashcards, Speedruns, Desafios, Leaderboards e Perfil) sincronizadas com a paleta exata: Fundo `#101114`, superfícies `#151619`, inputs `#1D1F23`, bordas `#292B30`, texto principal `#E8E8E8`, ícones `#85878D` e carmesim `#B83C45`.

## [1.1.0] - 2026-11-02
### Adicionado & Reformulado
- **Identidade Visual Japonesa Noturna**:
  - Nova paleta inspirada no cenário noturno japonês: Fundo principal `#0B0C0F`, superfícies `#171A20`, bordas discretas `#292D35` e acento carmesim `#B8323C` (lua de sangue e carimbo Hanko).
  - Background oficial na autenticação (`public/images/japanese-night-bg.png`): Monte Fuji, Torii em silhueta, lua vermelha e sakura, com overlay atmosférico translúcido preservando os elementos centrais.
  - Tipografia japonesa com `Noto Serif JP` para títulos e caracteres em destaque, combinada com `Noto Sans JP` e `Geist`.
  - Marca e carimbo Hanko tradicional (`日`) com a tagline "Aprenda japonês. Supere seus amigos."
- **Autenticação & UX**:
  - Botão de alternância para mostrar/ocultar senha (`Eye`/`EyeOff`) em login e cadastro.
- **Integridade Competitiva**:
  - Regra de Leaderboard Speedrun: Apenas tentativas sem erros (0 erros / 100% precisão) se qualificam para o ranking. Tentativas com erros registram feedback ao usuário sem poluir a tabela.
- **Otimização de Mídia**:
  - Compressão de fotos de perfil no cliente via Canvas API (`compressImageToFitLimit`) com redução de resolução e qualidade progressiva para respeitar rigorosamente o limite de 2MB do Supabase Storage.
- **Suíte de Testes**:
  - 30 testes unitários e de integração verdes cobrindo autenticação, sessões, compressão de imagens, geradores de exercício e banco de dados.

## [1.0.0] - 2026-11-02
### Adicionado
- **Arquitetura Base**: Next.js 16 (App Router), React 19, TypeScript e Tailwind CSS com tema Dark Mode minimalista (`#101114`, `#191B20`, `#22252B`, `#A78BFA`).
- **Autenticação Segura por Username**:
  - Cadastro e login utilizando apenas `username` e `password`.
  - Hashing seguro via `scrypt` com salt aleatório e proteção contra timing attacks.
  - Sessões criptografadas com cookies HTTP-only e identificador determinístico interno `username@nihongo.local`.
- **Persistência de Dados & Storage**:
  - Suporte completo ao Supabase PostgreSQL com migrações em `supabase/migrations/20261102_initial_schema.sql` e seed em `supabase/seed.sql`.
  - Views otimizadas de Leaderboard (`view_exercise_leaderboard` e `view_stage_challenge_leaderboard`).
  - Storage para avatares com validação de formato (PNG, JPEG, WebP) e tamanho máximo de 2MB.
  - Adaptador de fallback local para desenvolvimento offline e execução imediata de testes.
- **Conteúdo Educacional (Etapa 1 — Hiragana)**:
  - Módulo 1 (Vogais: `あ`, `い`, `う`, `え`, `お`) com pronúncia autêntica e mnemônicas.
  - Modo Aprender (Flashcards visuais com navegação fluida e indicador de progresso).
  - Próximos módulos (Linhas K, S, T... e etapas Katakana/Kanji) cadastrados como bloqueados/planejados.
- **Competição Tipo 1 — Speedruns Individuais**:
  - Exercício 1: Reconhecimento de Caracteres (Romaji -> Hiragana).
  - Exercício 2: Leitura em Romaji (Hiragana -> Romaji).
  - Exercício 3: Desafio Misto (ambos os sentidos alternados).
  - Cronômetro no frontend e validação server-authoritative com cálculo de duração oficial pelo servidor.
  - Leaderboards individuais ordenadas pelo menor tempo em milissegundos.
- **Competição Tipo 2 — Desafio Geral da Etapa (3 Erros)**:
  - Modo sobrevivência com 3 vidas (*hearts/strikes*).
  - Encerramento automático no 3º erro.
  - Leaderboard geral da etapa ordenada pelo maior número de acertos.
- **Dashboard & Perfil**:
  - Visão geral dos recordes pessoais e etapas disponíveis.
  - Edição de nome de exibição e upload de fotos de perfil.
- **Testes & Deploy**:
  - 27 testes unitários e de integração passando com Vitest.
  - Build de produção verificado com sucesso (`next build`).
  - Guia completo de deploy gratuito na Vercel e Supabase em `docs/DEPLOYMENT.md`.
