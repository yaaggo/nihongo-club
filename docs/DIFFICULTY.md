# Dificuldade e progressão dos exercícios

O catálogo reutilizável fica em `src/lib/exercises/difficulty.ts`. Cada formato tem
um nível explícito; o cliente recebe o nível e o mostra junto da questão.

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
  anteriores da mesma etapa. Vogais tem 32 questões; Linha K tem 40. Para novos
  módulos, `finalQuestionCount(order)` cresce de oito em oito até o limite de 60.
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
