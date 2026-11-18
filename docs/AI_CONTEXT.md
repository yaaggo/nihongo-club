# AI CONTEXT — NihongoClimb

Plataforma web (Next.js 16, React 19, Tailwind 4, Supabase) para amigos aprenderem japonês, com speedruns, rankings e duelos. Este arquivo é só o índice: ache o assunto na tabela, abra o documento da área e leia o trecho que precisa. Detalhe novo vai para o documento da área; aqui entra no máximo uma linha com o link.

## Estado

- Hiragana completo: 29 módulos (Vogais até Combinações), sete atividades cada; os três de regra de leitura (Vogais longas, Partículas, っ pequeno) têm jornada curta com Lição. Katakana, Vocabulário, Gramática, Kanji e Compreensão aparecem bloqueados. Veja [CONTEUDO.md](CONTEUDO.md).
- Quatro modos de duelo (Perguntas e respostas, Karuta, Cabo de guerra, KanaClimb), ranking com RP e elos, revisões de módulo, flashcards de palavras e quadros colaborativos.
- Sequência e gráfico de atividade no cabeçalho das telas autenticadas. Veja [ATIVIDADE.md](ATIVIDADE.md).
- Banco: as 51 migrações de `supabase/migrations` constam no histórico do Supabase vinculado (conferido em 13/11/2026, após aplicar `20261113233900_flashcard_answers_activity.sql`). O que ainda falta validar da estabilização de 10/11/2026 está em [IMPLEMENTACAO_2026-11-10.md](IMPLEMENTACAO_2026-11-10.md) e [ROADMAP.md](ROADMAP.md).
- Troca de 35 palavras da Linha H em diante, aplicada localmente; a migração remota está pendente: [ESTUDO_VOCABULARIO_2026-11-15.md](ESTUDO_VOCABULARIO_2026-11-15.md).
- Módulos de regra de leitura (Vogais longas, Partículas, っ pequeno): implementados localmente, migração remota pendente. Estudo em [ESTUDO_MODULOS_COMPLEMENTARES_2026-11-15.md](ESTUDO_MODULOS_COMPLEMENTARES_2026-11-15.md), estado em [CONTEUDO.md](CONTEUDO.md#módulos-de-regra-de-leitura-15112026).
- Teclado de kana nas questões de montar (substitui a grade de peças; dá para voltar em menu da foto → Configurações): [EXERCICIOS.md](EXERCICIOS.md#teclado-de-kana-15112026). Testes isolados em `/kana-keyboard-lab`.
- Menu da foto de perfil (Spring dropdown) com janela de Configurações conectada por goo: sons, voz e teclado de kana. Veja [UI.md](UI.md#menu-da-foto-e-configurações-16112026).
- Ideias de produto e UX em aberto: [PLANO_MELHORIAS_2026-11-12.md](PLANO_MELHORIAS_2026-11-12.md).

## Como trabalhar

- **Commit local** após cada alteração verificada, só com as mudanças da tarefa; push e produção só com pedido. Veja [DEPLOYMENT.md](DEPLOYMENT.md#commits-locais).
- Antes de escrever código Next.js, leia o guia pertinente em `node_modules/next/dist/docs/` (regra do [AGENTS.md](../AGENTS.md)).
- Testes: `npm test -- src` (com restrição a workers, `--maxWorkers=2`). Tipos: `npx tsc --noEmit`. Lint: `npm run lint`. Build: `npm run build`. Dev: `npm run dev`.
- Auth: username + senha, cookie HTTP-only. Banco: Supabase; sem variáveis de ambiente usa store em memória (`globalThis`), que some ao reiniciar.
- Ao mexer em CSS global ou componentes de cliente e a tela parecer antiga, pare o servidor, apague `.next` e suba de novo.
- Ao mudar comportamento, registre o estado final no documento da área (tabela abaixo).

## Regras que valem em toda tarefa

- **Design**: seguir exatamente o print enviado, sem reorganizar painéis. Fundo único (`AppBackground` + `.frost`); páginas não criam fundo próprio. Veja [UI.md](UI.md).
- **Telas de pergunta**: sempre `QuestionStage`, nunca `<QuestionAnswer>` direto (o teste `question-standard.test.ts` falha). Tipo de questão novo: registrar em `QUESTION_DIFFICULTY`, `DIRECTIONS`, `EMPHASIS`, `KIND_CATALOG` e, se for modelo novo, `QUESTION_MODELS`. Veja [EXERCICIOS.md](EXERCICIOS.md#padrão-das-telas-de-pergunta).
- **Celular**: ajustes só em tela pequena em pé (`max-sm:portrait:`); o computador não muda. Conferir sempre os dois, sem rolagem nem corte. Veja [UI.md](UI.md#celular-em-pé).
- **Imagens**: WebP otimizado; ao trocar uma imagem use nome novo (`/images/*` tem cache de 1 dia).
- **Competição**: o servidor carimba o tempo e corrige. Ranking de tempo só com 0 erros; etapas de treino exigem 100% e o desafio final aprova com 90%. Veja [EXERCICIOS.md](EXERCICIOS.md#aprovação-no-desafio-final-90).
- **Rankings**: toda consulta nova filtra `p.role = 'student'` além dos nomes admin. Veja [PERFIL.md](PERFIL.md#cargo-de-professor-06112026).
- **Banco**: o conteúdo mora no Supabase; migração aditiva, criada pela CLI e aplicada antes do deploy do código. Veja [DATABASE.md](DATABASE.md) e [DEPLOYMENT.md](DEPLOYMENT.md).
- **Desempenho**: `cache` do React não deduplica em rotas de API; leia em lote. Veja [ARCHITECTURE.md](ARCHITECTURE.md#desempenho).
- **Toque e som**: peças pequenas de toque rápido usam `usePointerTap`; tela de prática com acerto/erro liga `playSfx('correct' | 'wrong')`.

## Onde está cada assunto

| Assunto | Documento |
|---|---|
| Tipos de questão, padrão das telas de pergunta, fios, caça-palavras, atalhos (R, 1–9, Enter), treino dos erros, cronômetro, resultado, Modo Tempo, aprovação de 90%, caligrafia, tutorial de Palavras | [EXERCICIOS.md](EXERCICIOS.md) |
| Níveis de dificuldade, perfil progressivo, janela de conteúdo e pesos do vocabulário | [DIFFICULTY.md](DIFFICULTY.md) |
| Módulos de Hiragana, submódulos de Dakuten e Combinações, regras de japonês, RP por módulo, migrações de conteúdo | [CONTEUDO.md](CONTEUDO.md) |
| Duelos e KanaType: regras, modos, treino de digitação, sincronização, desempate e resultado | [DUELS.md](DUELS.md) |
| RP, elos, Top 3, tela de Ranking, ranking do módulo, subida e descida de elo | [RANKING.md](RANKING.md) |
| Revisões de módulo: suspensão e recuperação de RP, selo e bolinha em Aprender | [MODULE_REVIEWS.md](MODULE_REVIEWS.md) |
| Flashcards de palavras, repetição espaçada, janelinha flutuante (modo de confiança) e app nativo em Rust (`desktop/`: rolagem, teclado de hiragana, menus em mola, Mais erradas) | [FLASHCARDS.md](FLASHCARDS.md) |
| Quadros colaborativos: sala, tempo real, motor, quadros salvos | [QUADROS.md](QUADROS.md) |
| Efeitos sonoros, voz japonesa e acervo de MP3 pré-gerado (VOICEVOX) | [AUDIO.md](AUDIO.md) |
| Perfil: senha, tempo de estudo, cargo de professor | [PERFIL.md](PERFIL.md) |
| Sequência de dias e gráfico de atividade no cabeçalho | [ATIVIDADE.md](ATIVIDADE.md) |
| Preferências visuais do dono, cabeçalho padrão, Torii no cume, cartões, celular em pé, nome do app, prévia do link | [UI.md](UI.md) |
| Painel admin, laboratório de exercícios | [ADMIN.md](ADMIN.md) |
| Arquitetura, mapa de código, desempenho, dívidas conhecidas | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Tabelas, migrações e permissões | [DATABASE.md](DATABASE.md) |
| Ambiente, publicação, storage, manutenção | [DEPLOYMENT.md](DEPLOYMENT.md) |
| Auditoria de 10/11, plano e estado por ticket | [AUDITORIA](AUDITORIA_2026-11-10.md), [PLANO_ACAO](PLANO_ACAO_2026-11-10.md), [IMPLEMENTACAO](IMPLEMENTACAO_2026-11-10.md) |
| Prioridades e experimentos | [ROADMAP.md](ROADMAP.md) |

## Mapa de código

- Conteúdo: `src/lib/content/` (`data.ts`, um arquivo por linha, `repository.ts`).
- Persistência: `src/lib/db/index.ts`.
- Jornada: `src/lib/journey/` (`steps.ts`, `service.ts`, `config.ts`, `pass.ts`); tela em `src/app/stage/[stageSlug]/module/[moduleId]/page.tsx` e `components/journey/`.
- Exercícios: `src/lib/exercises/` (gerador, respostas, dificuldade) e `components/exercises/` (`QuestionStage`, `SpeedrunRunner`, `ErrorPractice`); desafio e Modo Tempo em `components/challenge/`; revisão em `components/elo/`.
- Aprender: `src/app/stage/[stageSlug]/page.tsx`, `components/stage/`, `components/learn/`, `components/words/`, `components/writing/`.
- Duelos: `src/lib/duels/` e `components/duels/`. Ranking: `src/lib/ranking/` e `components/leaderboard/`.
- Flashcards: `src/lib/flashcards/` e `components/flashcards/` (janelinha em `components/flashcards/mini/`); app nativo em Rust em `desktop/` (`cargo build --release`). Quadros: `src/lib/boards/` e `components/boards/`.
- Perfil e presença: `src/lib/profile/` e `components/profile/`. Áudio: `src/lib/audio/`.
- Moldura e navegação: `components/ui/` (`Navbar`, `FocusScreen`, `PageHeading`, `AppBackground`).
