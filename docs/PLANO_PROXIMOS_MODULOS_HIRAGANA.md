# Plano de desenvolvimento — próximos módulos de Hiragana

Este documento reúne o comportamento observado no projeto e uma proposta de implementação. Não considera módulos ainda bloqueados como prontos nem altera dados ou regras de produção. Consulte também `DIFFICULTY.md`, `EXERCICIOS.md`, `RANKING.md`, `MODULE_REVIEWS.md` e `DUELS.md`.

## Situação atual e sequência

Vogais, Linha K e Linha S são os três módulos disponíveis. A sequência cadastrada é:

| Ordem | Módulo | Conteúdo principal | Observações para implementação |
| --- | --- | --- | --- |
| 4 | Linha T | た・ち・つ・て・と | Destacar chi e tsu; primeiro módulo com final de 56 questões. |
| 5 | Linha N | な・に・ぬ・ね・の | Conferir diferenças visuais entre caracteres e as palavras acumuladas. |
| 6 | Linha H | は・ひ・ふ・へ・ほ | Explicar fu e distinguir pronúncia de は e へ como partículas. |
| 7 | Linha M | ま・み・む・め・も | Ampliar vocabulário usando apenas símbolos já ensinados. |
| 8 | Linha Y | や・ゆ・よ | Três caracteres básicos; não presumir cinco ou inventar yi/ye. |
| 9 | Linha R | ら・り・る・れ・ろ | Explicar o som japonês com cuidado, sem prometer equivalência perfeita ao português. |
| 10 | Linha W e N | わ・を・ん | Tratar o uso de を como partícula e o comportamento de ん. |
| 11 | Dakuten e Handakuten | Marcas e séries sonoras | Definir recorte, ordem e tratamento de formas especiais antes de publicar. |
| 12 | Combinações | Sons contraídos como きゃ・しゅ・ちょ | Definir o conjunto, o ゃ・ゅ・ょ pequeno e a representação das combinações antes de publicar. |

Os nove itens já estão cadastrados como indisponíveis. A recomendação é lançar um módulo de cada vez, começando pela Linha T, e validar a experiência antes de replicar o processo. Y, W/N, dakuten e combinações precisam de atenção específica: contagens, escrita, geração, palavras e áudio não podem pressupor cinco caracteres simples por módulo.

## Regras atuais da jornada

Cada módulo padrão tem sete atividades, configuráveis pelo administrador:

1. **Introdução — 5 RP:** apresenta caracteres, leituras, pronúncia e mnemônicas.
2. **Quiz de caracteres — 15 RP:** leitura e reconhecimento, incluindo formatos e áudio disponíveis.
3. **Caligrafia — 20 RP:** para cada caractere, traçar sobre modelo, copiar e escrever de memória. O sistema verifica registros e quantidade de traços, mas não reconhece a forma nem garante a ordem correta dos traços.
4. **Romaji — 20 RP:** associação inversa, sequências e áudio, com conteúdo cumulativo quando aplicável.
5. **Palavras — 15 RP:** apresentação dos cards e prática guiada sem cronômetro, seguida de atividades progressivas; a conclusão dessa etapa é registrada.
6. **Quiz de palavras — 20 RP:** leitura, significados, montagem e áudio em exercício cronometrado.
7. **Desafio final — 35 RP:** avaliação mista e progressiva. Ao concluir todas as etapas, há ainda **20 RP de conclusão**. Total padrão: **150 RP por módulo**, uma única vez por atividade e bônus.

Para liberar o módulo seguinte, a regra atual verifica a existência de uma tentativa perfeita no desafio final de cada módulo anterior da mesma etapa. As atividades da jornada são sequenciais para estudantes. Nas atividades avaliadas, erros impedem que aquela tentativa libere a etapa ou entre no ranking de tempo; progresso e recompensas já obtidos em tentativas anteriores continuam preservados. A contagem de tempo e a correção oficiais são do servidor.

A jornada usa o mesmo mapa, torii no cume e seletor com **Desafio Final** e **Modo Tempo**. O Modo Tempo fica disponível após o desafio final: dura até 60 segundos, termina no primeiro erro e possui ranking próprio. Ele é diferente do quiz de palavras cronometrado. Os dados dos módulos devem funcionar também na apresentação em lista e no celular.

## Exercícios, vocabulário e dificuldades

- Os exercícios usam seleção, digitação, montagem e conexões; áudio deve ser iniciado pelo aluno, e questões só de áudio não devem exibir a resposta visualmente.
- Alternativas, teclados e palavras do exercício devem respeitar o conjunto ensinado até o módulo, sem introduzir acidentalmente símbolos futuros.
- A dificuldade progressiva passa por reconhecimento, memória, aplicação e domínio, com adaptação quando um tipo não existir no exercício. Esses rótulos não precisam aparecer para o aluno.
- Em conexões, o primeiro tabuleiro errado já registra erro na questão, ainda que o aluno corrija os pares para prosseguir.
- Os desafios finais atuais têm 32, 40 e 48 questões. Do quarto módulo em diante, o teto é **56**, inclusive Linha T e os seguintes.
- Nos novos finais, a distribuição aproximada é **50% módulo atual, 20% anterior, 10% penúltimo e 20% mais antigos**, calculada separadamente para caracteres e palavras, com normalização quando faltar conteúdo. Para Linha T: T, S, K e Vogais, respectivamente. É uma meta de amostragem, não garantia exata em cada sorteio.
- A partir da Linha T, selecionar **15 palavras por módulo**, priorizando utilidade para iniciantes e frases simples com construções variadas; evitar repetir excessivamente frases de existência. Os pesos 4/2/1 são editoriais, não uma medição de frequência. Conferir a adequação de palavras, sentidos, sinônimos, leitura e áudio; não confundir homófonos.
- Para cada card de palavra, preparar kanji adequado ao sentido ou `null` quando a forma habitual for kana; exemplo curto e natural, frase em hiragana, romaji, tradução, decomposição ordenada do vocabulário e partículas, e dica correta. No romaji da frase, tratar は como *wa*, を como *o* e へ como *e* quando forem partículas. Validar os campos locais e sua migração, conforme a habilidade `create-word-card`.
- **Quantidade dos exercícios ainda precisa de decisão:** a Linha S usa 12/12/24/48 questões nos dois quizzes de caracteres, quiz de palavras e final. A criação administrativa padrão gera 8/8/16 e o final calculado. Para Linha T, manter 56 no final e definir explicitamente as outras quantidades antes de cadastrar; não presumir que 28 palavras seja uma regra aprovada.

## RP, ranking, revisões e duelos

- RP por etapa e conclusão depende de evidências persistidas, é idempotente e não pode ser concedido novamente ao refazer. O ranking global usa RP base; bônus temporários do Top 3 são calculados separadamente. Administradores continuam fora da competição real. Os bônus de recordes permanecem desativados conforme o estado documentado.
- Quando o módulo completo é registrado, inicia-se o agendamento de revisão: após **24 horas**, 35 RP do desafio final ficam suspensos até recuperação. A revisão curta pede pelo menos **80%** de acertos e usa metade das questões do final, com as restrições existentes; para um final de 56, isso resulta em 28 questões.
- Se reprovar na revisão curta, mais 20 RP do bônus de conclusão ficam suspensos, totalizando 55; é necessário passar na revisão completa com **100%**. Novas falhas não acumulam suspensões adicionais. A aprovação devolve o que estiver suspenso e aumenta em 12 horas o próximo intervalo. Uma tentativa perfeita do final original após o vencimento também pode recuperar os pontos nas condições existentes.
- Revisões vencidas não apagam o aprendizado nem bloqueiam módulos seguintes. A implementação usa os registros de RP e materializa vencimentos nas operações relevantes, sem depender de cron.
- Duelos não concedem nem retiram RP. Após a conclusão do primeiro módulo, as perguntas usam a interseção dos módulos concluídos e disponíveis dos dois participantes. Ao adicionar um módulo, validar que ele só entra quando ambos o concluíram, sem vazar conteúdo de outros módulos.
- As exceções para `admin`/`adm` e `teste` criadas nesta sessão são **apenas fixtures de desenvolvimento local em memória**, não regra de produção nem evidência de progresso real de estudantes.

## Plano de implementação

### Fase 1 — Preparar a base para módulos futuros

1. Auditar os caminhos de criação administrativa e de conteúdo persistido, comparando os dados locais e o banco sem assumir que um completa o outro automaticamente.
2. Generalizar ou configurar explicitamente as partes que ainda enumeram Vogais/K/S: `getJourneySteps`, Modo Tempo e seu desbloqueio, recompensas locais e recibos de conclusão. A geração administrativa padrão existe, mas seus valores e integrações não bastam como prova de que um módulo novo está completo.
3. Verificar também desafios, exercícios de treino, revisões, ranking, perfis, silabário, mapas, resultados, busca e duelos. Preservar comportamento e IDs já existentes; dados criados pelo administrador não devem ser sobrescritos indevidamente.
4. Planejar configurações reais de RP no banco (`rp_modules`, `rp_activities` e demais cadastros pertinentes) e conferir que desbloqueio, sincronização de RP e revisão usam os novos registros. Evitar listas rígidas que precisem ser reeditadas a cada módulo.

### Fase 2 — Construir e validar Linha T

1. Catalogar た・ち・つ・て・と com IDs estáveis, ordem, pronúncia, mnemônicas e quantidade de traços conferidas. Rever visualmente a prática de cada fase.
2. Selecionar e revisar vocabulário que use conteúdo até T; preparar os cards completos e exemplos naturais. Conferir que o conjunto sustenta alternativas, conexões e diversidade de exercícios sem depender de símbolos futuros.
3. Cadastrar quatro exercícios da jornada, desafio de 60 segundos e jornada de sete atividades. Fixar o final em 56 questões; definir antes o volume dos demais exercícios.
4. Adicionar conteúdo local e migração aditiva para o banco, incluindo módulo, caracteres, palavras e cards, exercícios, jornada, desafio e configuração de RP. Preservar tentativas, desenhos, recompensas e configurações existentes; não alterar migrações já aplicadas nem usar reset do banco.
5. Exercitar uma conta comum desde o desbloqueio após Linha S até a conclusão de T. Verificar falha e repetição, +150 RP no total, ausência de duplicações, revisão e Modo Tempo.

### Fase 3 — Publicar módulos regulares

Repetir o mesmo processo para N, H, M e R, em ordem curricular, incluindo Y na sua posição cadastrada. Para cada módulo: conteúdo validado, configuração completa, migração aditiva, testes locais e validação de aceitação antes de disponibilizar o próximo. Confirmar o volume e a carga de exercícios para cada lançamento, mantendo o teto de 56 no final.

### Fase 4 — Resolver os módulos especiais

Projetar separadamente Y, W/N, dakuten/handakuten e combinações antes de implementá-los. Definir unidades ensinadas, romanização aceita, uso como partícula, sons especiais, ordem de apresentação, pequenos kana, escrita e composição de palavras. Confirmar se o modelo atual de `Character`, teclado, gerador, áudio e caligrafia representa essas unidades sem quebrar exercícios. Manter esses módulos indisponíveis até que haja conteúdo e testes suficientes.

## Critérios de aceite por módulo

- Usuário comum só entra quando os pré-requisitos estão satisfeitos; rotas e APIs diretas respeitam as mesmas regras.
- As sete etapas funcionam do início ao fim em desktop e celular; falhas mostram erros e não avançam nem criam RP; refazer preserva o que já foi conquistado.
- Conteúdo, romaji, traduções, exemplos, áudio e traços são revisados; exercícios geram quantidade suficiente de perguntas válidas com conteúdo permitido.
- Contabilização de RP, bônus de conclusão, ranking, revisão, recuperação e Modo Tempo estão corretos e são idempotentes. Conferir também a integração do módulo em duelos.
- Testes de gerador, jornada, API e banco cobrem acesso, acerto, falha, duplicação, histórico preexistente e regressões. Rodar lint, verificação de tipos, testes pertinentes e build; fazer uma partida e uma jornada manuais onde aplicável.
- Aplicar migrações somente depois de validar localmente, verificar histórico remoto e revisar o plano de alteração; confirmar após a aplicação que dados existentes permanecem intactos. Deploy da aplicação é uma etapa separada.

## Decisões a confirmar antes da Linha T

1. Quantas questões devem ter o quiz inicial, o de romaji e o de palavras? O final de 56 já é regra documentada.
2. Para cada módulo a partir da Linha T, selecionar 15 palavras úteis e revisar a variedade dos exemplos.
3. Para os módulos especiais, qual abrangência e quais variantes de leitura/escrita serão consideradas suficientes? Decidir por módulo antes da implementação correspondente.
