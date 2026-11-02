# Jornada do módulo — "Seu caminho" até o Monte Fuji

Data: 2026-11-02 · Subprojeto B (depende do C: escrita com pincel) · Design de origem: `Nihongo Roadmap.dc.html` (Claude Design).

## Objetivo
Cada módulo (começando por Vogais) ganha uma tela de jornada: o aluno percorre 5 níveis em ordem e chega ao topo do Monte Fuji, onde faz o teste final do módulo. Todos os níveis são funcionais, ligados às funções existentes, com as lacunas criadas.

## Sucesso
- "Continuar" de um módulo desbloqueado na tela Aprender abre `/stage/[stageSlug]/module/[moduleId]`.
- Os 5 nós + o cume funcionam de ponta a ponta e o progresso persiste (Supabase ou memória).
- Só o nó atual é clicável; concluir um nó libera o seguinte e acende a trilha.
- Visual idêntico ao design: cartão do módulo à esquerda, "Seu caminho", nós em zigue-zague, pétalas, lua pulsando, botão "Começar etapa N" com pulso e reflexo.
- O Monte Fuji do fundo é o destino: a trilha sobe até o cume.

## Níveis
| # | Nó | Implementação | Concluído quando |
|---|----|---------------|------------------|
| 1 | Aprender | Flashcards existentes (`/learn/[moduleId]`) | Chegar ao último cartão |
| 2 | Perguntas e Respostas | Exercício `char_to_romaji` existente | Tentativa concluída com 0 erros |
| 3 | Escrita | Prática de traçado com pincel SVG (subprojeto C) | Todos os caracteres traçados e confirmados |
| 4 | Romaji | Exercício `romaji_to_char` existente | Tentativa concluída com 0 erros |
| 5 | Palavras | Exercício novo, tipo `word` | Tentativa concluída com 0 erros |
| ⛰ | Cume do Fuji | Desafio Misto do módulo (`mixed`, 10 perguntas) | Tentativa concluída com 0 erros |

Regra de desbloqueio: o nó N só abre se o N−1 estiver concluído; o cume só abre com os 5 concluídos. O módulo seguinte só desbloqueia com o cume concluído (hoje só Vogais está disponível; o desbloqueio do próximo fica registrado, sem alterar `is_available`).

## Dados e funções
- Migração `supabase/migrations/…_module_step_progress.sql`: tabela `module_step_progress(user_id, module_id, step, completed_at, best_duration_ms)` com chave `(user_id, module_id, step)`.
- `src/lib/db/index.ts`: `getModuleProgress(userId, moduleId)` (com `cache`), `markStepComplete(userId, moduleId, step, durationMs?)`, versão em memória no `localDb`.
- `src/lib/journey/steps.ts` (pura, testada): lista de passos, `computeStepStates(progress)` → `completed | current | locked`, `isModuleComplete`.
- API `POST /api/modules/[moduleId]/steps/[step]/complete`: valida sessão e a regra de desbloqueio no servidor; para os passos com exercício, o servidor confere a tentativa concluída com 0 erros (cliente não declara conclusão sozinho). Para Aprender e Escrita o cliente envia a conclusão e o servidor valida a ordem.
- `src/lib/content/data.ts`: `WORDS` (id, module_id, kana, romaji, significado). Vogais: あい (ai, amor), いえ (ie, casa), うえ (ue, em cima), あお (ao, azul), おい (oi, sobrinho). Exercício `ex-hiragana-vowels-words`.
- `src/lib/exercises/generator.ts`: tipo `word` (mostra o kana da palavra, 4 opções de romaji; ou o inverso).
- Os exercícios existentes, ao terminar, chamam `markStepComplete` no servidor (em `finish`), sem mudar o ranking.
- `getAllUserStats`/Aprender: "Melhor tempo" e "caracteres" saem dos cartões da lista de módulos (já feito) e passam a aparecer no cartão do módulo da jornada ("Etapas concluídas", "Tempo estimado", "Melhor tempo").

## Tela
- Server component `module/[moduleId]/page.tsx` + `loading.tsx`; reutiliza Navbar, Petals, fundo WebP e `StageEmblem`.
- Componente cliente `JourneyMap` (SVG): 5 nós + cume, trilha tracejada animada (`march`), nó atual com halo, cartões de texto por nó, botão "Começar etapa N" que leva ao passo correto. Posições vêm de dados (array), não de números mágicos no JSX.
- Respeita `prefers-reduced-motion`. Em telas estreitas, o mapa vira lista vertical.

## Fora de escopo
Etapas além de Hiragana, módulos Linha K em diante, conteúdo de palavras fora das vogais.

## Riscos
- O nó Escrita depende do C: o B só é entregue completo depois dele.
- Reconhecer 0 erros no servidor exige ler a tentativa (`finishExerciseAttempt`); reutilizar o que já calcula o ranking.

## Testes
- Unidade: `computeStepStates`, desbloqueio, gerador `word`.
- Integração (padrão de `src/__tests__/integration.test.ts`): concluir passos fora de ordem é recusado; concluir na ordem libera o cume.
- Visual: conferir no navegador a 1672×941 contra o design.
