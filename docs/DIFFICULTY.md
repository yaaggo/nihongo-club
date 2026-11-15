# Dificuldade e progressão dos exercícios

O catálogo reutilizável fica em `src/lib/exercises/difficulty.ts`. Cada formato tem
um nível explícito; o cliente recebe o nível, mas ele só aparece no catálogo do admin, não nas telas dos alunos.

| Nível | Nome | Habilidade e formatos |
| --- | --- | --- |
| 1 | Reconhecimento | Associar caractere, leitura ou significado usando alternativas visuais. |
| 2 | Memória | Digitar leituras e significados sem alternativas; reconhecer caracteres pelo áudio. |
| 3 | Aplicação | Montar palavras, ler sequências de três hiraganas e identificar significados pelo áudio. |
| 4 | Domínio | Transcrever áudio de palavras e sequências; montar palavras ouvidas sem modelo escrito. |

`generateExerciseQuestions` aceita `{ profile: 'progressive' }` como quinto argumento.
Cada quarto da avaliação trabalha um nível, em ordem crescente. Dentro do nível,
o gerador alterna os formatos sem repetir um formato até esgotar as alternativas.
Se o tipo de exercício não tem determinado nível, usa o maior nível anterior
disponível. O perfil `balanced` continua disponível para treinos específicos.

## Jornada padrão

Aprender → perguntas → escrita → romaji → palavras sem cronômetro → palavras
contra o tempo → desafio final. O portão continua fixo no pico do Fuji.

- **Palavras sem cronômetro:** apresentação e montagem com modelo, seguidas pelos
  nove formatos de palavras, com dificuldade crescente. Áudio puro não mostra a palavra.
  A conclusão é salva antes de liberar o próximo nó.
- **Palavras contra o tempo:** prova com cronômetro de duração, apenas com palavras;
  16 questões em Vogais e 20 em Linha K. Seu ranking exige 100% de acerto.
- **Desafio final:** todos os formatos, com caracteres e palavras do módulo atual e
  anteriores da mesma etapa. Vogais tem 32 questões; Linha K tem 40; Linha S tem 48. Para novos
  módulos, `finalQuestionCount(order)` cresce de oito em oito até o limite de 56.
- **Modo Tempo no portão:** continua sendo a competição de 60 segundos, por acertos.
  É diferente do novo nó de palavras contra o tempo.

Questões sonoras exigem reprodução solicitada pelo aluno. Não existe autoplay.
Alternativas e teclados só usam conteúdo já ensinado; palavras repetidas continuam
montáveis. Traduções digitadas aceitam os sinônimos cadastrados e a normalização
compartilhada de respostas.

## Compatibilidade e novos módulos

A criação de módulos administrativos reutiliza os sete passos e a mesma classificação.
Para adicionar um formato, declare seu nível no catálogo, implemente sua geração
e verifique os renderizadores de áudio e resposta. As respostas das provas permanecem
no servidor; o tutorial sem ranking pode validar respostas localmente.

Mudanças de volume ou dificuldade que alteram comparabilidade devem usar uma nova
identidade de exercício. Os novos finais e provas de palavras usam novos IDs; os
resultados das provas antigas não entram nos rankings novos. A migração
`progressive_word_journey` arquiva os exercícios antigos sem apagar tentativas,
preserva os demais nós/configurações e insere o novo nó antes do portão. Aplicar
essa migração é necessário ao publicar a mudança em um ambiente Supabase existente.

## Janela de conteúdo e utilidade do vocabulário

A partir do quarto módulo da etapa (Linha T em Hiragana), o desafio final tem no
máximo 56 questões. A criação administrativa usa esse teto e rejeita edições que
o ultrapassem. Os finais existentes de Vogais, K e S mantêm seus volumes e sua
composição. Não há alteração de tentativas, pontos ou progresso já registrados.

Nos novos finais progressivos, os itens principais são distribuídos aproximadamente
em 50% do módulo atual, 20% do imediatamente anterior, 10% do penúltimo e 20% dos
mais antigos. As cotas são calculadas separadamente para palavras e caracteres,
com arredondamento pelo maior resto. Módulos sem conteúdo naquela categoria são
ignorados e os pesos restantes são normalizados. O grupo antigo alterna módulos
sem repetir até percorrer suas opções; um módulo com muitas palavras não ganha
mais espaço só pelo tamanho do cadastro. A ordem vem do conteúdo persistido,
incluindo módulos criados pelo administrador, sempre dentro da mesma etapa.
Sequências de caracteres também usam essa distribuição. As quatro dificuldades
e os formatos de resposta continuam presentes; a recência não determina a dificuldade.

Dentro do vocabulário, `sampling.ts` atribui peso 4 às palavras cotidianas
selecionadas, 2 às demais e 1 a termos específicos. A classificação é editorial,
voltada à utilidade para iniciantes, e **não representa frequência medida em corpus**.
Referências de currículo cotidiano: [Irodori — Japan Foundation](https://www.irodori.jpf.go.jp/about.html)
e [vocabulário Starter](https://www.irodori.jpf.go.jp/assets/data/wordlist_X.pdf).
Ao acrescentar vocabulário, revisar essas listas: palavras novas começam com peso
neutro 2. Os pesos não excluem palavras raras nem introduzem caracteres futuros.
Na revisão de 15/11/2026, cumprimentos, números, tempo e pessoas da Linha H em
diante (はい, すみません, ありがとう, いま, ともだち…) entraram no peso 4.

Essa prioridade também se aplica à prática progressiva de palavras (tutorial e
Palavras contra o tempo) dos módulos atuais. Nesses treinos, as palavras ainda
precisam conter caracteres do módulo ativo, mas deixam de reservar 65% das questões
para palavras puras, o que repetia termos específicos demais. A apresentação guiada
inicial continua ensinando cada palavra. Sacos ponderados dão mais turnos às palavras
úteis, preservam as demais e reduzem repetições consecutivas quando possível.
