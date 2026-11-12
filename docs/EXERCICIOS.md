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

A jornada padrão dos módulos de vogais, linha K e linha S contém as seguintes etapas, em ordem. A configuração pode ser alterada no painel administrativo.

1. **Aprender caracteres:** apresentação dos caracteres e seus sons, com recursos de apoio à memorização.
2. **Perguntas e respostas:** treino de leitura de caracteres em romaji, incluindo seleção, digitação e reconhecimento por áudio.
3. **Escrita dos caracteres:** prática com pincel em três fases para cada caractere: traçar sobre o modelo, copiar o modelo ao lado e escrever de memória. Há ferramentas para apagar, desfazer e refazer. O progresso considera a quantidade de traços registrada; isso não implica avaliação automática da forma ou da ordem dos traços.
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

Na tela de falha de um exercício, **Treinar meus erros** repete só as questões erradas naquela tentativa. Não tem relógio, não vale ranking nem RP e nada vai ao servidor. Quem erra de novo vê a resposta certa e a questão volta para o fim da fila; o treino termina quando todas foram acertadas uma vez. Conexões, fios e caça-palavras contam como feitos ao serem resolvidos. A tecla R não recomeça o exercício durante o treino. Ao terminar, a pessoa refaz o exercício ou volta à jornada.

## Desafios e revisões

- **Desafio geral de sobrevivência:** questões de múltipla escolha sobre caracteres; a partida termina após três erros.
- **Modo tempo:** questões de diferentes formatos durante até 60 segundos; o primeiro erro encerra a partida. Há modos associados aos módulos implementados.
- **Revisão de módulo:** reaproveita as questões do exercício final com conteúdo acumulado. Pode ser curta ou completa, conforme o estado da revisão; a revisão completa usa progressão de dificuldade.

## Referências no código

- Gerador e tipos de questão: `src/lib/exercises/generator.ts` e `src/lib/exercises/difficulty.ts`.
- Correção das respostas: `src/lib/exercises/answers.ts`.
- Atalhos e treino dos erros: `src/components/exercises/use-choice-shortcut.ts`, `QuestionAnswer.tsx` (`onSkipReveal`), `ErrorPractice.tsx` e `soundRevealsAnswer` em `src/lib/exercises/difficulty.ts`.
- Etapas padrão: `src/lib/journey/steps.ts`.
- Prática de palavras e escrita: `src/lib/words/tutorial.ts` e `src/components/writing/WritingPractice.tsx`.
- Desafios e conteúdo inicial: `src/lib/content/data.ts` e `src/lib/content/linha-s.ts`.
- Revisões: `src/lib/reviews/service.ts` e `src/lib/reviews/config.ts`.
