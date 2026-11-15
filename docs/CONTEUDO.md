# Conteúdo de Hiragana

Módulos, submódulos, regras de japonês e estado das migrações de conteúdo. Dificuldade e pesos do vocabulário ficam em [DIFFICULTY.md](DIFFICULTY.md); os tipos de exercício, em [EXERCICIOS.md](EXERCICIOS.md).

As notas de publicação abaixo trazem a data em que foram escritas. Os avisos "preparada, não aplicada" que aparecem abaixo já foram cumpridos: as 50 migrações de `supabase/migrations` constam no histórico do Supabase vinculado (conferido em 13/11/2026).

## Estado e publicação

- Hiragana ativo localmente: os 12 módulos cadastrados, de Vogais até Combinações, estão disponíveis, sete níveis cada (Aprender, Perguntas, Escrita, Romaji, Palavras, Palavras contra o tempo, Desafio final). Conteúdo/jornadas são persistidos no Supabase; identificadores preservados.
Os módulos restantes de Hiragana foram implementados localmente com 15 palavras por módulo e finais de 56 questões. A migração `20261105040306_hiragana_linha_t.sql` precisa ser aplicada no banco antes de publicar a Linha T. Supabase CLI integrado: `npm run db:push` (ou GitHub Actions `.github/workflows/supabase-migration.yml`) aplica migrações e seed automaticamente (`20261102120300_initial_schema.sql`, `20261102120500_module_step_progress.sql`, `20261102152600_writing_drawings.sql` e `20261102153800_writing_drawings_phase.sql`).

## Linha S

- Ativada em `20261104123755_hiragana_linha_s.sql`: さ・し・す・せ・そ, 18 palavras (shiso e suso removidas em `20261107020000_remove_linha_s_words.sql`), 12/12/24/48 questões e Modo Tempo de 60 segundos.
- Mesmos sete níveis, escrita trace/copy/memory, desbloqueio após os finais de Vogais e Linha K, orçamento de 150 RP.
- As migrações de revisões e de recordes contestados foram aplicadas com sucesso no Supabase.

## Linha T

- Conteúdo local: た・ち・つ・て・と; 15 palavras com cards, exercícios de 12/12/24/56 questões, sete níveis e Modo Tempo de 60 segundos.
- Migração aditiva `20261105040306_hiragana_linha_t.sql` preparada localmente; aplicação remota e deploy não realizados nesta implementação.
- Vocabulário: a partir da Linha T, preparar 15 palavras por módulo e exemplos simples com variedade de construções, evitando repetir frases de existência.

## Linhas N a W/N

- Linhas N, H, M, Y, R, W/N, Dakuten/Handakuten e Combinações implementadas localmente, cada uma com sete atividades e 15 palavras. As migrações aditivas `20261105044842_hiragana_linha_n.sql` a `20261105050554_hiragana_combinacoes.sql` foram preparadas, mas não aplicadas remotamente.
- W/N distingue a grafia を (wo) de sua pronúncia o; testes sonoros não oferecem grafias homófonas simultaneamente. ぢ/じ e づ/ず recebem o mesmo cuidado. As combinações usam segmentação em unidades como きょ, inclusive nos cards e teclados.
- Os exercícios limitam alternativas e peças em alfabetos grandes, preservando as unidades da resposta e suas repetições. A caligrafia dos grupos especiais tem três fases por unidade.

## Dakuten e Handakuten: submódulos por família

- Cinco submódulos independentes (`hiragana-dakuten-g/z/d/b/p`, ordem 11–15), cada um com mapa completo de 7 etapas, 5 caracteres, 7 palavras, exercícios 8/8/16/30 e Modo Tempo próprio (`challenge-dakuten-<g|z|d|b|p>-tempo`). Combinações passou para a ordem 16; o módulo único `hiragana-dakuten` fica oculto (ordem 99, indisponível) preservando histórico e RP. Quem já tinha progresso nele recomeça pelos submódulos e mantém o RP ganho.
- RP: 300 no total, 60 por submódulo (etapas 2/6/8/8/6/8/14 + 8 de conclusão), via `rp_modules.module_budget` (override do orçamento da trilha); trilha Hiragana passa a 16 módulos planejados (`DAKUTEN_FAMILY_*` em `src/lib/ranking/config.ts`).
- Conteúdo em `src/lib/content/dakuten-family.ts` e `dakuten-family-words.ts` (regra: cada família só usa dakuten da própria linha e das anteriores). Só o submódulo G abre com a introdução conceitual (estilo Vogais); os demais, só a explicação da família. A lista de módulos mostra um rótulo "Dakuten e Handakuten" e cinco cartões iguais aos demais módulos. Migração: `20261105190000_dakuten_family_submodules.sql` (preparada; NÃO aplicada no remoto, deve ir depois das migrações anteriores pendentes e antes do deploy do código).

## Combinações: 11 submódulos de três sons

- `hiragana-combinacoes-ky/sh/ch/ny/hy/my/ry/gy/j/by/py` (ordem 16–26), cada um com mapa de 7 etapas, 3 caracteres, 3 palavras (uma por som), exercícios 6/6/9/20 e Modo Tempo próprio (`challenge-combinacoes-<id>-tempo`). O módulo único `hiragana-combinacoes` fica oculto (ordem 100, indisponível) com histórico e RP preservados; quem tinha progresso recomeça pelos submódulos.
- RP: 400 no total, 36 por submódulo (etapas 1/4/5/5/4/5/8 + 4 de conclusão) e 40 no último (conclusão 8). Trilha Hiragana passa a 26 módulos planejados (`COMBO_SUB_*` em `src/lib/ranking/config.ts`).
- Conteúdo em `src/lib/content/combinacoes-sub.ts` e `combinacoes-sub-words.ts`; grupos em `src/lib/journey/combinacoes.ts`. Regra: cada grupo só usa combinações do próprio grupo e dos anteriores. Sons raros (みゅ, びゅ, ぴゃ, ぴゅ) só têm onomatopeias. Só o submódulo KY abre com a introdução conceitual.
- Tela de Hiragana: `components/stage/SubmoduleGroup.tsx` (acordeão genérico) renderiza "Dakuten e Handakuten" e "Combinações" como módulos únicos; o botão vermelho abre os submódulos. Migração `20261105200000_combinacoes_submodules.sql` (preparada; NÃO aplicada; depende da migração de Dakuten `20261105190000`).

## Combinações: regras de japonês (revisão de 06/11/2026)

- **O par se lê numa batida só**: き+ゃ=きゃ (kya), nunca ki-ya; só as colunas do い combinam (き し ち に ひ み り ぎ じ び ぴ). O kana pequeno vai menor, ao lado, na mesma linha. Texto do curso: `comboMnemonic()` (`content/combinacoes.ts`), introdução em `ModuleIntroduction.tsx` e explicação por grupo em `learn/[moduleId]/page.tsx` (compara ひや × ひゃ; `COMBO_GROUPS` tem `baseRomaji`).
- **Nunca quebrar o par em duas linhas**: toda tela que mostra combinação usa `white-space: nowrap` e fonte proporcional ao tamanho do texto (escolha em grade larga `data-wide`, teclas da montagem, enunciado, cartão do Aprender com `data-long`, guia e lousa da Caligrafia, pastilhas, lista do caça-palavras). A fonte reserva uma casa inteira para o ゃゅょ; `font-feature-settings:"palt"` (classe `.kana-tight`) aproxima o par nos textos grandes.
- **Exemplos**: `COMBO_EXAMPLES` (`content/examples.ts`) dá 1–2 palavras reais para cada um dos 33 sons (a tela Aprender não fica mais sem exemplos).
- **Digitação**: `romajiVariants()` (`exercises/kana.ts`) aceita sya/tya/cya/zya/jya além de Hepburn (sha/cha/ja) nas perguntas de digitar romaji; a resposta mostrada continua Hepburn. Macron (ū, ō) NÃO é aceito ainda.
- **Frases**: número e contador se escrevem juntos (ひゃくえんです), sem espaço. O teste `combinacoes-language.test.ts` confere kana↔romaji de caracteres, palavras e frases, a regra de cada grupo só usar combinações do próprio grupo e dos anteriores, e a cobertura dos 33 sons. Qualquer texto novo do módulo deve passar nele.
- **Banco**: o conteúdo mora no Supabase. A migração `20261106130000_combinacoes_language_review.sql` atualiza dica, pronúncia e três frases (aditiva, só texto). Aplicar com a CLI antes do push do código (`npm run db:push:dry`, depois `npx supabase db push --remote --yes`); não existe mais ação do GitHub para isso.

## Módulos de regra de leitura (15/11/2026)

- Três módulos curtos ensinam a ler o que já se conhece: **Vogais longas** (`hiragana-vogais-longas`, ordem 11), **Partículas は, へ, を** (`hiragana-particulas`, 12) e **っ pequeno** (`hiragana-sokuon`, 18). Por isso Dakuten passou para 13–17 e Combinações para 19–29; a trilha Hiragana tem 29 módulos planejados. Nenhum aluno tinha passado da Linha H, então a nova ordem não trancou ninguém.
- Conteúdo, lição, pares mínimos, batidas, lacunas, frases e RP ficam em `src/lib/content/regras.ts` (`RULES`). Regra de sempre: cada módulo só usa kana ensinado até ele. Vogais longas e Partículas não têm caracteres próprios (o cartão usa `moduleSymbol`); o っ é um caractere com Caligrafia.
- Jornada curta, sem Velocidade nem Modo Tempo: Vogais longas = Lição → Ouvir a diferença → Palavras → Desafio (16); Partículas = Lição → Reconhecer → Completar frases → Desafio; っ = Lição → Caligrafia → Ouvir a pausa → Palavras → Desafio. Os nós usam pontos do caminho da montanha e o Desafio fica sempre no cume. Cada módulo vale 40 RP (32 pelas etapas + 8 de conclusão).
- A etapa `learn` desses módulos é a **Lição** (`components/learn/RuleLesson.tsx`): uma ideia por tela, exemplos com áudio, pares lado a lado e uma verificação que precisa ser acertada para seguir; a tela encolhe com `ViewportFit` para caber sem rolagem.
- Os exercícios usam gerador próprio (`src/lib/exercises/rules.ts`, chamado por `module-questions.ts` na rota de início e nas revisões) com seis tipos novos, todos na tela padrão `QuestionStage` (veja [EXERCICIOS.md](EXERCICIOS.md#regras-de-leitura)).
- **っ não tem leitura própria**: fica fora das perguntas de caractere de todos os módulos (`readableCharacters`), mas continua no teclado de montagem para não denunciar as palavras com pausa. No tutorial de palavras, っ dobra a consoante seguinte (きって = ki-t-te) e o は final de expressão se lê wa (こんにちは, palavra do módulo de Partículas).
- Com o っ ensinado antes, o grupo PY trocou ぴゃあぴゃあ por はっぴゃく (oitocentos).
- Migração `20261115083200_reading_rule_modules.sql` (idempotente): módulos, nova ordem, っ, palavras, exercícios, jornadas, RP, quadros de recorde e a troca do PY.

## Revisão de vocabulário da Linha H em diante (15/11/2026)

- 35 palavras pouco úteis foram trocadas por palavras de comunicação (はい, すみません, ありがとう, いま, なまえ, ともだち, しんぱい…). こんにちは ficou de fora: o romaji de cada palavra precisa ser a soma do romaji de seus kana, e o は final se lê wa. A lista completa e os motivos estão em [ESTUDO_VOCABULARIO_2026-11-15.md](ESTUDO_VOCABULARIO_2026-11-15.md). Antes da troca, ninguém tinha progresso nem flashcard nesses módulos.
- Palavras estrangeiras que se escrevem em katakana (パン, ペン) não entram no hiragana.
- Migração `20261115065218_vocabulary_review_h_onwards.sql`: apaga os 35 IDs antigos e grava os novos com o texto local; é idempotente. Os testes de persistência das Linhas H a W/N e de Combinações aplicam essa migração e comparam o banco com o conteúdo local, incluindo os exemplos.
- Família Z: as frases não podem ter です, porque o で é da família D. Use a forma simples (しずかな へや, ああ、ざんねん).

## Desafios finais e vocabulário

- Teto de 56 questões a partir do quarto módulo. Janela aproximada 50% atual / 30% dois anteriores / 20% antigos, usando a ordem persistida.
- Vocabulário priorizado por utilidade cotidiana em `src/lib/exercises/sampling.ts` (pesos editoriais 4/2/1, revisar ao criar palavras). Treinos progressivos de palavras também usam esses pesos. Detalhes: `docs/DIFFICULTY.md`.
