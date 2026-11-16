# Tipos de exercícios

Este documento descreve os exercícios e atividades implementados no código até o momento. Os exemplos são ilustrativos; as questões são geradas a partir dos caracteres e palavras disponíveis em cada módulo.

## Formas de responder

- **Múltipla escolha:** selecionar uma alternativa entre as apresentadas. No computador, as teclas 1–9 escolhem a alternativa daquela posição (0 é a décima); vale em toda tela de pergunta, inclusive duelos.
- **Digitação:** escrever a resposta e confirmá-la. A correção ignora diferenças de maiúsculas, acentos, certos sinais de pontuação e espaços excedentes. Para significados, também são aceitos os sinônimos cadastrados para a palavra. Depois de um erro, a resposta certa fica 2,2 s na tela; nos exercícios da jornada, na revisão e no treino dos erros, Enter segue antes disso.
- **Montagem:** tocar nos caracteres do teclado virtual na ordem correta e confirmar. É possível apagar, limpar e repetir caracteres. A sequência deve corresponder exatamente à resposta esperada.
- **Conexões:** encontrar quatro pares de hiragana e romaji em um tabuleiro 4×4 com peças extras. Pode haver mais de quatro pares válidos; qualquer conjunto de quatro conexões corretas é aceito. A posição das peças permanece fixa. Clicar novamente numa peça selecionada desmarca; tocar num par ou em uma de suas peças desfaz a conexão e libera sua cor. Limpar seleção fica no canto inferior esquerdo.

O tabuleiro só é conferido ao completar a meta. Conexões erradas são destacadas e liberadas após 1,8 segundo; as corretas permanecem. O primeiro tabuleiro errado registra um erro na questão, mesmo que o aluno a refaça corretamente: refazer é uma oportunidade de aprendizagem, sem apagar a penalidade da avaliação. No modo tempo, esse erro segue a regra já existente de encerrar a partida. O exercício não adiciona cronômetro nem botão de embaralhar.

## Questões com caracteres

| Tipo | O que o aluno faz | Exemplo |
| --- | --- | --- |
| Caractere → romaji | Vê um hiragana e escolhe ou digita sua leitura. | あ → `a` |
| Áudio → romaji | Ouve um caractere e escolhe sua leitura. | Som de か → `ka` |
| Romaji → caractere | Vê uma leitura em romaji e escolhe o hiragana correspondente. | `ki` → き |
| Áudio → caractere | Ouve um som e escolhe o hiragana correspondente. | Som de う → う |
| Sequência em romaji → caracteres | Lê uma sequência em romaji e monta os hiraganas na ordem correta. | `aoi` → あおい |
| Sequência de caracteres → romaji | Vê uma sequência de hiraganas e digita a leitura completa. | あおい → `aoi` |
| Áudio de sequência → romaji | Ouve uma sequência e digita sua leitura completa. | Som de あおい → `aoi` |
| Conexões de caracteres | Encontra quatro pares de hiragana e romaji entre as peças do tabuleiro. | か ↔ `ka` |

### Sequências sorteadas com resposta única (15/11/2026)

As três questões de sequência sorteiam kana que não formam palavra, então a resposta precisa ser deduzível só do estímulo. `src/lib/exercises/ambiguity.ts` confere isso de forma genérica (sem lista de casos), e o gerador (`singleAnswerChain`, também no Modo Tempo) sorteia de novo o 2º e o 3º kana até a sequência ter uma só resposta.

- **Áudio de sequência → romaji** (`isAmbiguousToHear`): recusa quando outra grafia em letras, montável com os kana conhecidos, soa igual. Hoje isso é a vogal longa: e + い/え soa *ee* (とけい × とけえ) e o + う/お soa *oo* (こう × こお, お + を, きょう). Kana diferentes com o mesmo romaji (かな × かんあ, じ × ぢ) não contam, porque a resposta digitada é igual.
- **Sequência em romaji → caracteres** (`isAmbiguousToSpell`): recusa quando o romaji se divide em kana de mais de um jeito. O romaji dessas sequências segue o Hepburn (`joinRomaji`): ん antes de vogal ou y vira `n'` (か+ん+あ = `kan'a`, かな = `kana`), o que já resolve o caso do ん. A digitação ignora o apóstrofo.
- **Sequência de caracteres → romaji**: os kana estão na tela, não há ambiguidade.
- Palavras de verdade não passam por esse filtro: a grafia (とけい = `tokei`) faz parte do que se aprende.
- Kana novos (katakana, ー) entram sozinhos na conferência por segmentação; se mudarem o som, acrescente a regra em `soundKey` (ex.: ー alonga a vogal anterior). Testes em `ambiguity.test.ts`, incluindo a varredura de todas as combinações de 3 kana do conteúdo.

## Questões com palavras

| Tipo | O que o aluno faz |
| --- | --- |
| Palavra → leitura | Vê a palavra em hiragana e escolhe ou digita sua leitura em romaji. |
| Palavra → significado | Vê a palavra em hiragana e escolhe ou digita seu significado em português. |
| Significado → palavra | Vê o significado em português e monta a palavra em hiragana. |
| Romaji → palavra | Vê a leitura em romaji e monta a palavra em hiragana. |
| Áudio → significado | Ouve a palavra e escolhe seu significado. |
| Áudio → leitura | Ouve a palavra e digita sua leitura em romaji. |
| Áudio → palavra | Ouve a palavra e monta sua escrita em hiragana. |
| Conexões de palavras curtas | Encontra quatro pares de palavras de dois ou três hiraganas e suas leituras em romaji, limitadas a seis letras. |

Nas questões específicas de áudio, a interface apresenta o botão de áudio em vez do enunciado visual com a resposta. Algumas questões visuais de caracteres também oferecem o botão **Ouvir som** como apoio. Quando o som é a própria resposta (ver o kana e escolher ou digitar a leitura), o botão só aparece no treino dos erros: em exercícios, desafios, revisões e duelos ele some.

## Atividades da jornada

A jornada padrão dos módulos contém as seguintes etapas, em ordem. A configuração pode ser alterada no painel administrativo.

1. **Aprender caracteres:** apresentação dos caracteres e seus sons, com recursos de apoio à memorização.
2. **Perguntas e respostas:** treino de leitura de caracteres em romaji, incluindo seleção, digitação e reconhecimento por áudio.
3. **Escrita dos caracteres:** prática com pincel em três fases para cada caractere: traçar sobre o modelo, copiar o modelo ao lado e escrever de memória. Há ferramentas para apagar, desfazer e refazer. Desde 07/11/2026 basta pelo menos um traço em cada fase (ver "Caligrafia"); não há avaliação automática da forma nem da ordem dos traços.
4. **Romaji para caractere:** reconhecimento inverso, com escolha de hiragana, montagem de sequências e questões de áudio.
5. **Prática guiada de palavras:** apresenta palavras e sua decomposição em caracteres; depois propõe montagem com modelo e exercícios progressivos de vocabulário, sem cronômetro.
6. **Palavras contra o tempo:** rodada cronometrada com questões de leitura, significado, montagem e áudio de palavras.
7. **Desafio final:** exercício misto e progressivo com caracteres, sequências e palavras. Na configuração padrão são 32 questões para vogais, 40 para a linha K e 48 para a linha S.

Na apresentação de Palavras, passar o mouse ou navegar com Tab até um trecho da frase ou até seu item em **Vocabulário da frase** aplica um fundo suave só a esse par. Clicar, tocar ou ativar qualquer um dos dois pelo teclado reproduz o trecho e alterna seu destaque fixo. O botão de som ao lado da frase reproduz a frase inteira. Ao ouvir partículas isoladas, は, へ e を são lidas como *wa*, *e* e *o*. As setas ← e → navegam entre os cards. Na última palavra, use **Praticar com ajuda** para iniciar a prática.

## Dificuldade e seleção do conteúdo

Os níveis de dificuldade orientam a geração e a ordenação das questões e aparecem no catálogo administrativo. Não são exibidos nas telas dos alunos, incluindo treinos, desafios, revisões e prática guiada.

As questões são classificadas em quatro níveis: **reconhecimento** (alternativas), **memória** (recordar ou digitar, além de algumas questões de áudio), **aplicação** (montagem, sequências e interpretação de áudio) e **domínio** (transcrição ou montagem a partir de áudio). Nos exercícios com perfil progressivo, a dificuldade avança ao longo da rodada, conforme os tipos disponíveis.

O conteúdo pode ser cumulativo: o gerador considera caracteres e palavras do módulo atual e dos módulos anteriores da mesma etapa. Nos treinos, prioriza o módulo atual; a disponibilidade de palavras e as regras específicas da rodada influenciam o sorteio. As questões são embaralhadas e podem variar a cada tentativa.

As duas versões de Conexões são classificadas como difíceis (nível 3). Nos perfis progressivos entram a partir da segunda metade; nas rodadas equilibradas são reservadas para os 40% finais. A versão de palavras curtas aparece no máximo uma vez por rodada. A versão com caracteres aparece no máximo uma vez a cada dez questões (arredondando para cima). A geração exige pelo menos quatro leituras distintas disponíveis e garante a solução antes de adicionar peças extras; em alfabetos pequenos, símbolos podem se repetir e cada peça só pode ser usada uma vez. A meta e a quantidade de peças são parametrizáveis por `connections.requiredPairs` (2–8) e `connections.tileCount` (até 24) nas opções do gerador. A prática guiada inicial de palavras e a sobrevivência mantêm seus formatos anteriores.

## Cronômetro dos exercícios

Nos exercícios da jornada, incluindo Palavras contra o tempo e Desafio final, o cronômetro da tela começa quando o navegador carrega as questões e para na última resposta. O visor mostra segundos com duas casas decimais, no mesmo formato do ranking. O tempo oficial competitivo começa quando o servidor registra a tentativa, após preparar as questões, e termina na última resposta aceita pelo servidor. O envio de finalização e o feedback visual da última resposta ficam fora dessa duração. A entrega das questões e das respostas ainda depende da rede, incluindo a fila de respostas pendentes. Tentativas já finalizadas conservam o tempo gravado.

No exercício de fios, completar o último par correto confirma o tabuleiro imediatamente. Ao refazer um tabuleiro, os fios corretos são mantidos e o primeiro erro continua registrado.

## Resultado dos exercícios

A barra de desempenho mostra tempo oficial, acertos, precisão e posição no ranking da etapa. Os tempos da barra são exibidos em segundos com duas casas decimais, inclusive acima de um minuto. O primeiro lugar usa o troféu dourado e as demais posições usam o prateado. **Melhor tempo** é o tempo do líder quando o resultado é emitido. **Recorde pessoal** marca o primeiro tempo válido para o ranking ou uma melhora no próprio tempo. O cartão do ranking abre o placar da etapa. No celular, tempo e acertos ficam lado a lado e o cartão do ranking ocupa a linha seguinte.

## Treino dos erros

Na tela de falha de um exercício, **Treinar meus erros** repete só as questões erradas naquela tentativa. Não tem relógio, não vale ranking nem RP e nada vai ao servidor. Quem erra de novo vê a resposta certa e a questão volta para o fim da fila; o treino termina quando todas foram acertadas uma vez. Conexões, fios e caça-palavras contam como feitos ao serem resolvidos. A tecla R não recomeça o exercício durante o treino. Ao terminar, a pessoa refaz o exercício ou volta à jornada. Como não abre tentativa no servidor, o treino não entra em **Exercícios** no gráfico de atividade ([ATIVIDADE.md](ATIVIDADE.md)); o tempo de estudo continua contando.

## Desafios e revisões

- **Desafio geral de sobrevivência:** questões de múltipla escolha sobre caracteres; a partida termina após três erros.
- **Modo tempo:** questões de diferentes formatos durante até 60 segundos; o primeiro erro encerra a partida. Há modos associados aos módulos implementados. No resultado (`ChallengeResult`), acertos, tempo de jogo, ritmo e precisão aparecem como texto direto no painel de desempenho, em duas colunas no celular e quatro nas telas maiores, com quebra de linha onde faltar espaço.
- **Revisão de módulo:** reaproveita as questões do exercício final com conteúdo acumulado. Pode ser curta ou completa, conforme o estado da revisão; a revisão completa usa progressão de dificuldade.

## Referências no código

- Gerador e tipos de questão: `src/lib/exercises/generator.ts` e `src/lib/exercises/difficulty.ts`.
- Correção das respostas: `src/lib/exercises/answers.ts`.
- Atalhos e treino dos erros: `src/components/exercises/use-choice-shortcut.ts`, `QuestionAnswer.tsx` (`onSkipReveal`), `ErrorPractice.tsx` e `soundRevealsAnswer` em `src/lib/exercises/difficulty.ts`.
- Etapas padrão: `src/lib/journey/steps.ts`.
- Prática de palavras e escrita: `src/lib/words/tutorial.ts` e `src/components/writing/WritingPractice.tsx`.
- Desafios e conteúdo inicial: `src/lib/content/data.ts` e `src/lib/content/linha-s.ts`.
- Revisões: `src/lib/reviews/service.ts` e `src/lib/reviews/config.ts`.

## Padrão das telas de pergunta

- **Padrão das telas de pergunta (vale para todo módulo de exercício, atual e futuro):** use sempre `components/exercises/QuestionStage.tsx`; nunca monte instrução/resposta à mão com `<QuestionAnswer>` (o teste `question-standard.test.ts` falha se alguém fizer isso; não há exceções: revisão, tutoriais e a arena de duelos também usam o padrão). Desde 06/11/2026 NÃO há mais cartão grande em volta do enunciado: uma área única, mais integrada ao fundo. (1) instrução grande o bastante para ser lida (19px celular / 23px computador), só a ação em vermelho negrito, (`question-meta.ts` → `EMPHASIS`); (2) o conteúdo japonês solto e grande, com o selo ⇄ de conversão logo ABAIXO (só símbolos; nos de áudio, abaixo do botão de som, com ondas ao lado); (3) respostas logo em seguida: botões planos (fundo translúcido + contorno fino de 1px, sem brilhos), palavras em 1–2 colunas numeradas, caracteres em teclas quadradas; (4) Digitação no computador é lateral (caractere à esquerda, instrução+campo à direita, botão Responder embutido no campo); no celular empilha e o botão vem abaixo; Montagem tem a faixa da palavra, teclado e ações (Apagar/Limpar à esquerda, Confirmar à direita; no celular Confirmar ocupa a linha); (5) acerto = verde com ✓, erro = vermelho com ✕ e a resposta certa em verde, o resto esmaece (`ChoiceFeedback.css`, atributos `data-state`/`data-dim`); em tabuleiros o `invalid` faz o enunciado tremer; (6) sem linha de título (só `sr-only`); a página nunca rola (`ViewportFit`; a Digitação usa `fill={false}`). **Moldura das telas de exercício** (`components/ui/FocusScreen.tsx`, usada por exercício, desafio/Modo Tempo e revisão): cobre a tela inteira (a barra do site fica por baixo, sem aparecer), com barra fina de progresso no topo, a logo no mesmo lugar sem o texto, botão de voltar só com a seta (no canto esquerdo, centralizado na altura, em telas lg+; ao lado da logo nas menores), cronômetro crescente grande ao centro (no desafio: contagem regressiva ou vidas), contagem de questões grande à direita, e a pergunta centralizada na tela. O `ViewportFit` mede o espaço pela própria área (`.focus-content`) e nunca passa de escala 0,6 (rola em vez de sumir). Digitação fica lateral a partir de `md`. As telas de ensino (introdução do módulo, estudo dos caracteres, prática de dakuten, caligrafia e Palavras: vocabulário e **prática com ajuda**) usam a mesma moldura `FocusScreen`, sem a barra do site e com o voltar só com seta. Todo vocabulário de palavra usa `VocabularyScreen` (`components/words/VocabularyCard.tsx`): sem cartão central, composição, exemplo de uso, vocabulário da frase e dica soltos na tela, encolhendo só se faltar altura. Botão de vidro "Pular para a prática" no topo à direita pula direto para a prática com ajuda. Os trechos do exemplo destacam e tocam em sincronia com a lista de vocabulário. Veja [EXERCICIOS.md](EXERCICIOS.md#atividades-da-jornada). Os dois modelos (vocabulário e prática com ajuda) são sempre esses, para qualquer módulo, porque vêm do mesmo `WordsTutorial`. Na prática com ajuda o modelo (palavra + sons) fica numa coluna à esquerda a partir de `lg` e a questão segue centralizada na tela; abaixo disso o modelo vem acima. Fios e caça-palavras também ficaram sem cartão: o selo ⇄ fica sob a instrução (caça-palavras não tem selo), a mecânica de conexão (círculos/portas, arrasto, cápsulas) não mudou, só o estilo (peças planas, sem brilho vermelho). Ao criar um novo tipo de questão, registre-o em `QUESTION_DIFFICULTY`, `DIRECTIONS` e `EMPHASIS`. As conexões em grade (`ConnectionsAnswer`) também seguem o padrão: sem cartão nem cabeçalho próprio, instrução + selo ⇄ do `QuestionStage`, peças planas em grade 4x4 e lista de pares enxuta ao lado (abaixo no celular).
- **Feedback das alternativas:** acerto "estoura" em verde, erro treme em vermelho e mostra a resposta certa em verde ao lado (usa `acceptedHashes`; em duelos, sem hashes, não revela). Etapa 6 da jornada chama-se **Velocidade** (ícone de raio); tooltip dos nós mostra o RP (`stepRewardsFor`). Aprender em notebooks: colunas `minmax(0,1fr)`.

## Regras de leitura

Tipos de questão dos módulos de Vogais longas, Partículas e っ pequeno (15/11/2026). Todos usam `QuestionStage` e os formatos que já existem; são gerados em `src/lib/exercises/rules.ts` e listados em `RULE_QUESTION_KINDS` (`difficulty.ts`), porque o gerador geral não os monta.

| Tipo | Formato | Nível | O que pede |
|---|---|---|---|
| `romaji-choice-spelling` | escolha | 1 | A grafia certa entre opções quase iguais (おかあさん × おかさん, きって × きつて, わたしは × わたしわ). |
| `phrase-choice-reading` | escolha | 1 | A leitura de um trecho com は/へ (わたしは = watashi wa), contrastando com palavras em que は/へ são lidos ha/he. |
| `word-choice-beats` | escolha | 1 | Quantas batidas a palavra tem (vogal longa e っ contam uma cada). |
| `gap-choice-kana` | escolha | 2 | O kana da lacuna: a vogal longa (おか＿さん) ou a partícula (ほん＿ よみます). |
| `audio-choice-spelling` | áudio | 2 | Ouvir e escolher a grafia: pares mínimos (とり × とおり, きて × きって) ou a frase com partículas escritas certo. |
| `meaning-tiles-sentence` | montagem | 3 | Montar a frase com peças de palavra inteira e partículas, a partir da tradução (há uma partícula sobrando). |

- Palavras curtas só em kana nas alternativas usam teclas grandes, como os caracteres; peças de montagem com mais de dois kana ficam mais largas (três colunas no celular). Enunciados que são frases (kana com 8+ caracteres ou tradução em `meaning-tiles-sentence`) usam fonte menor para caber na largura.
- No desafio final do módulo, a dificuldade cresce e cada tipo disponível aparece pelo menos uma vez; nos treinos os tipos se alternam. Duas questões seguidas nunca tratam do mesmo item.
- O laboratório do admin gera esses tipos a partir dos módulos de regra.

## Fios

- **Exercício de fios** (`char-wires`, `word-wires`, `word-meaning-wires` — nível 2; `meaning-word-wires` — nível 3, pois lembrar a palavra em japonês é mais difícil): quatro itens à esquerda ligados à mão a quatro à direita (hiragana→romaji, palavra→romaji, palavra→significado em português e significado→palavra; `wiresSides()` em `question-meta.ts` define o que fica em cada coluna), por clique ou arrasto, em `components/exercises/WiresAnswer.tsx`. Usa o mesmo tabuleiro/validação das conexões (`format: 'connections'`, 4 pares em 8 peças, sem extras), mas segue o padrão `QuestionStage` (instrução, selo ⇄, ícone de fios dentro do cartão); não tem botão Confirmar nem cronômetro próprio: ao ligar o quarto fio confere sozinho, os fios errados somem, só os certos ficam e o primeiro erro continua sendo a resposta oficial. Aparece com moderação (fios de caracteres ≤ 1 a cada 10 questões; de palavras ≤ 1 por rodada). `usesBoardLayout()` (em `question-meta.ts`) separa o layout próprio das conexões em grade.

## Caça-palavras

- **Caça-palavras (`word-search`, nível 4 — difícil):** grade 5x5 com 4 palavras escondidas em qualquer das 8 direções (também de trás para frente); `lib/exercises/word-search.ts` monta a grade (cada palavra aparece exatamente uma vez; palavras de 2–5 kana simples com significado; precisa de ≥4 palavras compatíveis, então Vogais não o recebem). Formato `search`; a resposta é a cadeia canônica das palavras (`wordSearchAnswer`), enviada quando a última é achada. UI em `WordSearchAnswer.tsx` (arrastar ou tocar começo e fim; lista com leitura e significado à direita), dentro do `QuestionStage`, sem selo ⇄, sem cronômetro, sem embaralhar. Fora do Modo Tempo e dos duelos (`wordSearch: false`).

## Gerador e cobertura dos modelos

- `src/lib/exercises/*` — gerador com múltiplos tipos em quatro formatos: `choice`, `typed`, `tiles` e `connections`; `answers.ts` normaliza e corrige respostas. UI compartilhada: `components/exercises/QuestionAnswer.tsx`. Atividades educacionais ainda usam verificadores locais; duelos usam DTO próprio sem gabaritos nem hashes e `serverOnly` para conexões.
- **Cobertura garantida por modelo:** os 7 modelos de questão (`QUESTION_MODELS` em `difficulty.ts`: escolha, digitação, peças, áudio, conexões, fios, caça-palavras; `questionModel(kind)`) aparecem em toda rodada com `count >= modelos disponíveis` (desafio final, revisões longas), por mais aleatório que seja o sorteio: `generateExerciseQuestions` troca uma repetição de um modelo já presente pelo modelo ausente (mesmo nível quando possível) e, no progressivo, reordena por dificuldade. As variações dentro de um modelo continuam sorteadas, sem obrigação de aparecerem todas; modelos que o conteúdo não comporta (ex.: caça-palavras em Vogais) não são exigidos. Teste: `final-coverage.test.ts`. Ao criar um modelo novo, acrescente-o a `QUESTION_MODELS`/`questionModel`.
- **Gerador (correção de 06/11/2026)**: o caça-palavras da rodada era descartado se as 40 tentativas rápidas de montar o tabuleiro falhassem (~0,1% das rodadas), e a rodada ficava sem o modelo "caça-palavras" apesar da garantia de cobertura (era a causa do teste `final-coverage` instável). Agora, se as rápidas falham, tenta mais 400 antes de desistir. A troca de itens que evita questões iguais em sequência só aceita itens que o formato de destino aceitaria sortear e mantém a primeira parte da rodada só com conteúdo do módulo ativo.

## Atalhos de teclado

- **Tecla R nos exercícios (09/11/2026)**: `components/exercises/useRestartShortcut.ts` — em `SpeedrunRunner` (exercícios) e `ChallengeRunner` (desafio final/Modo Tempo), R ou Shift+R recomeça do zero, durante a tentativa ou na tela final, para tentar várias vezes por um bom tempo. Não age dentro de `input`/`textarea`/`select`/área editável, com Ctrl/Cmd/Alt, tecla segurada, composição (IME) ou enquanto carrega. No `SpeedrunRunner` cada recomeço incrementa `runRef` e cancela os temporizadores pendentes (`pendingTimers`), então respostas/envios da tentativa esquecida são ignorados; o `useChallengeRun` já tinha essa proteção por geração. Testes: `useRestartShortcut.test.tsx`, `speedrun-restart.test.tsx`.
- **Ritmo dos exercícios (12/11/2026)**: teclas 1–9/0 escolhem a alternativa em toda tela de pergunta (`use-choice-shortcut.ts`, dentro do `QuestionAnswer`; as teclas de caracteres mostram o número só com mouse/teclado); Enter pula os 2,2 s do gabarito depois de um erro de digitação (`onSkipReveal`, ligado em exercício, revisão e treino); o botão "Ouvir som" some quando o som é a resposta (`soundRevealsAnswer`), menos no treino (`studyAid` do `QuestionStage`); e a tela de falha ganhou **Treinar meus erros** (`ErrorPractice.tsx`, só no navegador). Regras em [EXERCICIOS.md](EXERCICIOS.md#treino-dos-erros). Ao criar uma tela de pergunta nova, decida se ela é de estudo (`studyAid`) e se o gabarito pode ser pulado (`onSkipReveal`).

## Toques rápidos (07/11/2026)

- **Problema**: nos fios (e peças pequenas em geral) toques/cliques rápidos se perdiam ou só o segundo valia. Causas: o navegador só gera `click` se apertar e soltar caírem no MESMO elemento (mão tremendo, peça que encolhe com `active:scale`, peças coladas); o limite antigo de 6 px transformava um toque tremido em arrasto e engolia o clique; e a lógica lia estado de render anterior quando dois eventos vinham seguidos.
- **Regra nova**: em peças de toque rápido o toque vale ao **soltar o ponteiro** (`components/exercises/use-pointer-tap.ts`: até 16 px de folga, ou soltar na mesma peça) e o `click` que vem depois é ignorado; clique sem ponteiro (teclado, leitor de tela, testes) continua pelo `onClick`. Usado em **conexões em grade** (`ConnectionsAnswer`) e no **teclado da montagem** (`TilesAnswer`). Os **fios** (`WiresAnswer`) têm lógica própria no mesmo princípio (soltar sobre o mesmo item = toque, mesmo tremido; arrastar até o outro lado liga; o 2º toque tremido NÃO apaga a escolha do 1º; captura do ponteiro para soltar fora não travar o estado).
- A lógica lê `useRef` espelhando o estado (`wiresRef`/`pendingRef`, `pairsRef`/`pendingRef`), atualizado na hora junto com `setState`: dois toques no mesmo ciclo de renderização nunca enxergam o estado "de antes".
- `globals.css`: `touch-action: manipulation` em botões e links (sem zoom de toque duplo no celular, que atrasava/engolia o 2º toque). Testes: `wires-fast-clicks.test.tsx`, `fast-taps.test.tsx`; verificado também em Chrome real (cliques com a mão tremendo e arrasto). Ao criar um novo exercício de toques em peças pequenas, use `usePointerTap`.

## Palavras, Modo Tempo e tela de resultado

- Nível Palavras: antes do exercício cronometrado há `/module/[id]/words` (`components/words/WordsTutorial.tsx`, `lib/words/tutorial.ts`): 1) apresenta as 8 palavras com os hiraganas e sons de cada, 2) prática guiada (monta com o modelo à vista; depois escolhe o significado sem ajuda), 3) leva ao exercício. O progresso do tutorial não é gravado (só orienta o aluno). Exercícios: 8/8/10/12 perguntas.
- Modo Tempo (`challenge-vogais-tempo`): 60 s, primeiro erro encerra, relógio no servidor; abre ao concluir o Desafio final (`isChallengeUnlocked`); ranking em Rankings (mesma tabela de tentativas de desafio).
- **Tela de resultado do Modo Tempo (07/11/2026)**: `components/challenge/ChallengeResult.tsx/.css` (usada pelo `ChallengeRunner` só quando há `timeLimitMs`; o desafio de 3 erros mantém o cartão antigo). Reaproveita `completion-*` de `ActivityCelebration.css` e o hook `completion/use-completion-fit.ts` (ajuste de tela extraído da celebração); no emblema vai um `Timer` no lugar do kana. Mostra acertos, tempo de jogo, ritmo (s/acerto), precisão, posição no ranking e recorde pessoal (barra atual × recorde anterior). A rota `answer` devolve `previousBest` (lido ANTES do commit) e `isNewRecord` (`lib/challenges/record.ts#beatsRecord`: ≥1 acerto e mais acertos ou mesmos acertos em menos tempo). Som: relógio esgotado ou novo recorde → `complete`; erro sem recorde → `fail`.

## Aprovação no desafio final (90%)

- **Aprovação** (avançar na jornada, abrir o próximo módulo, ganhar o RP do desafio final e o bônus do módulo): pelo menos **90% de acerto** no desafio final (`summit`), `correct * 10 >= question_count * 9` (56 questões → 51 acertos, 5 erros no máximo). Regra em `lib/journey/pass.ts` (`passesFinal`, `finalMinCorrect`), espelhada no banco por `20261107000000_final_pass_90.sql` (`sync_module_rp` aceita o summit com 90%; `on_learning_rp` avalia tentativas com erro só de desafios finais; a migração é idempotente e paga o que faltava). As **etapas de treino continuam exigindo 100%**.
- **Ranking de tempo e recordes continuam exigindo 100%**: `view_exercise_leaderboard`, `getUserPerfectBests`, `claim_rp_record` e `rp_record_participant_count` não mudaram; a recuperação de RP numa revisão (`on_final_review_recovery`) também segue exigindo o final completo com 100%. Quem passa com 90% a 99% vê "Você passou! O ranking de tempo só aceita tentativas com 100% de acerto."
- No código: `getUserPassedFinals(userId)` (db/index.ts, finais = exercícios `mixed`, uma consulta por renderização) alimenta `getCompletedSteps` (summit), `isModuleUnlocked`, a tela Aprender e `completedExerciseIds`; `POST /api/exercises/[id]/finish` devolve `passed` e `finalRequirement`; `SpeedrunRunner` mostra sucesso quando `passed` e `ActivityFailure` explica "pelo menos 90% de acerto (N acertos)" no final. `qualifiesForLeaderboard` continua sendo 0 erros.

## Regras de tempo e ranking

- Speedrun: menor tempo; só tentativas com 0 erros entram no ranking da atividade. O tempo competitivo termina na última resposta aceita pelo servidor. Veja [EXERCICIOS.md](EXERCICIOS.md#cronômetro-dos-exercícios). Desafio: mais acertos; desempate por tempo e data.
- Servidor carimba `started_at`/`completed_at`.

## Sons de acerto e erro

- **Sons de acerto/erro (correção de 06/11/2026)**: também tocam na prática de palavras com ajuda (`WordsTutorial`), na prática de dakuten (`DakutenPractice`) e nas revisões do Elo (`ReviewRunner`, julgando pelos hashes que a pergunta já traz; a correção oficial segue sendo a do servidor ao final). No Modo Tempo o som de acerto acompanha o contador de acertos. Ao criar uma nova tela de prática com acerto/erro, ligue `playSfx('correct' | 'wrong')`.

## Caligrafia

- `src/lib/writing/` (pincel `perfect-freehand`, histórico desfazer/refazer, apagador, SVG seguro) e `components/writing/WritingPractice.tsx`: nível Escrita em `/module/[id]/write` com 3 fases por caractere (一 siga o traço, 二 copie, 三 de cabeça), revisão por caractere (Passar / Fazer de novo) e tela final com todos (refazer qualquer vogal); desenhos em `writing_drawings` (chave com `phase`, SVG leve sanitizado) + rascunho no localStorage. O servidor só conclui `writing` com todos os caracteres nas 3 fases (`stroke_count`, em `data.ts`). Não reconhece a forma.
- **Caligrafia livre (07/11/2026)**: não há mais quantidade de traços exigida (`WritingPractice` e `journey/service.ts#hasAllDrawings` pedem só ≥ 1 traço por fase; o contador "traços: N / M" saiu). Espessura do pincel ajustável (controle na barra de ferramentas, `BRUSH_MIN`..`BRUSH_MAX` em `lib/writing/brush.ts`, padrão 8 em vez de 14, lembrada em `nihongo-brush-size`); o contorno é calculado ao terminar o traço e guardado em `d`, então mudar a espessura não altera o que já foi desenhado.
- Caligrafia: o contorno do pincel (`lib/writing/brush.ts`) só é afinado em traços longos (> 60 pontos); antes, traço curto/rápido ficava sem largura.

## Teclado de kana (15/11/2026)

Componente `src/components/kana-keyboard/` (`KanaKeyboard.tsx`/`.css`), **aplicado nas questões de montar** no lugar da grade que só crescia. Testes isolados em `/kana-keyboard-lab` (teclado sozinho), `/kana-keyboard-lab/questoes` (dentro do `QuestionStage` real, com predefinições por módulo) e `/kana-keyboard-lab/colecao` (sessão de 12 questões reais geradas pelo gerador com o conteúdo até a Linha T, 3 de cada tipo de montagem, sem gravar nada); nenhuma tela do app tem link para elas. **Só existem em desenvolvimento**: `src/app/kana-keyboard-lab/layout.tsx` responde 404 a toda a pasta quando `NODE_ENV === 'production'` (decisão do dono, 15/11/2026: telas de teste não vão para produção).

- **Onde vale**: `format: 'tiles'` cujas peças são só hiragana de até 2 letras: Sequência em romaji → caracteres (`romaji-tiles-chars`), Áudio → palavra (`audio-tiles-word`), Significado → palavra (`meaning-tiles-word`) e Romaji → palavra (`romaji-tiles-word`), nos exercícios, desafios, revisões, Modo Tempo e duelos (tudo passa por `TilesAnswer`). O formato da questão não muda: a faixa da palavra montada, Limpar e Confirmar são os mesmos (só some o botão Apagar, porque o teclado tem o ⌫).
- **Fica na grade antiga**: frases (peças longas, `rules.ts`), a montagem guiada do tutorial de Palavras, katakana e qualquer questão sem `keyboard`. Múltipla escolha e digitação não mudam.
- **Dados**: o gerador põe `keyboard` (todos os kana do módulo, sem repetir) nas quatro montagens; `toClientQuestion`, `toCompetitiveQuestion` e `publicQuestion` (duelos) o repassam. As peças em `options` podem ser só uma amostra em módulos grandes, e nas primeiras questões de cada rodada o gerador usa só os kana do módulo atual como peças; por isso `keyboard` vem de `Source.learned` (tudo que o aluno já viu), e não das peças.
- **Liberado e bloqueado**: linhas sem kana liberado ficam apagadas, e no leque os kana ainda não aprendidos aparecem apagados no lugar onde estarão, sem resposta ao toque. ゛゜ e 小 só ficam ativas se alguma peça precisa delas (`learned.ts`: が libera ゛゜; っ, ゃ ゅ ょ liberam 小 e o kana "inteiro" de onde vêm).
- **Voltar ao formato antigo**: Perfil → Editar perfil → "Teclado de kana" (`KanaKeyboardSettings`). Preferência em `localStorage` (`nihongo-kana-keyboard`, ligada por padrão), só neste aparelho, como os sons; vale na hora, até com a questão aberta.
- **Interação**: no PC o realce vermelho viaja entre as teclas (Morph tooltip); o tooltip só existe no 小 ("Pequeno っ ゃ") e no わ ("wa · wo · n") e nas bolhas (romaji). Tocar/clicar numa linha abre o leque (Goo menu); tocar de novo na mesma tecla fecha. Aperte e deslize até o kana e solte (flick), ou toque na tecla e depois no kana. Teclado físico: Enter/Espaço abre, setas movem, Esc fecha.
- **Moldura**: `ViewportFit` encolhe o conteúdo com `transform: scale`, então o teclado mede tudo em pixels locais (divide pela escala). O leque da primeira fileira sobe sobre a faixa da palavra (a moldura recorta o que passar do topo do conteúdo).
- **Regras de digitação** (`kana-input.ts`): ゛゜ gira か → が, は → ば → ぱ → は; 小 alterna つ ↔ っ, や ↔ ゃ; apagar segurado repete. Molas das referências (`springs.ts`), exceto a abertura do leque, que é mais rápida (mola 520/26 e 18 ms entre bolhas, contra 230/15 e 45 ms da referência) por causa das questões de velocidade: assenta em ~0,36 s em vez de ~0,6 s; o laço dorme quando tudo está parado e respeita "reduzir movimento".
- **Pendente**: katakana e ー quando o módulo existir; avaliar se a escolha em dois toques atrapalha o Modo Tempo e os duelos.
