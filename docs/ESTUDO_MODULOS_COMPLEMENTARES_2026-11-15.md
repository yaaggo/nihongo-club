# Estudo: módulos complementares do Hiragana (15/11/2026)

**Estado (15/11/2026):** implementado localmente; a migração `20261115083200_reading_rule_modules.sql` ainda não foi aplicada no Supabase. Diferenças em relação à proposta: Partículas ficou com 4 etapas (as frases aparecem na Lição e nos exercícios, sem etapa própria); a Caligrafia do っ usa as três fases normais; o estado final está em [CONTEUDO.md](CONTEUDO.md#módulos-de-regra-de-leitura-15112026).

Proposta de três módulos curtos que completam o hiragana: **Vogais longas**, **Partículas は, へ, を** e **っ pequeno**. Eles não trazem caracteres novos, ou quase nenhum. Trazem regras de leitura. Por isso o mapa de 7 etapas (com Caligrafia, Romaji e Velocidade) não serve: o peso fica na explicação e em ouvir e reconhecer a diferença.

## Princípios comuns

- **Explicar antes de cobrar.** Cada módulo abre com uma **Lição**: telas curtas, uma ideia por tela, áudio em cada exemplo e uma pergunta rápida ao fim de cada ideia, sem nota. Hoje a Introdução mostra os caracteres; a Lição precisa de explicação passo a passo.
- **Ouvir a diferença.** Quase todo erro nesses temas é de percepção (きて × きって, とり × とおり). A etapa de pares mínimos é o centro do módulo.
- **Curto.** São 4 ou 5 etapas, e não 7. Sem Caligrafia, sem Velocidade e sem Modo Tempo.
- **Só kana já ensinado**, como nos outros módulos. É isso que define onde cada módulo entra.
- **Desafio curto no fim**, com a mesma regra de aprovação de 90%.
- Todas as perguntas novas usam `QuestionStage`. Cada tipo de questão novo precisa ser registrado em `QUESTION_DIFFICULTY`, `DIRECTIONS`, `EMPHASIS`, `KIND_CATALOG` e, se for modelo novo, em `QUESTION_MODELS`.

## Onde cada módulo entra

```
… Linha W/N → Vogais longas → Partículas → Dakuten G, Z, D, B, P → っ pequeno → Combinações
```

| Módulo | Entra depois de | Por quê |
|---|---|---|
| Vogais longas | Linha W/N | Os melhores exemplos usam só kana básico (おかあさん, とおり, いいえ). Palavras longas já aparecem desde a Linha K (おおきい), então a explicação chega antes de pesar. |
| Partículas | Vogais longas | O を já foi ensinado na Linha W/N. Frases com は, へ e を cabem no kana básico (わたしは にほんへ いきます). |
| っ pequeno | Dakuten P | As palavras mais úteis precisam de dakuten (がっこう, ざっし, きっぷ). Vindo antes das Combinações, os grupos podem usar っ: o PY troca ぴゃあぴゃあ por はっぴゃく (oitocentos), e o CH pode ganhar ちょっと. |

Mudar a ordem só é seguro agora, enquanto ninguém passou da Linha H. Na implementação, confirmar isso de novo no banco.

---

## 1. Vogais longas (ああ, いい, うう, えい, おう)

**Pré-requisito:** Linha W/N concluída. **Tamanho:** 4 etapas.

**O que ensina:** algumas vogais duram o dobro do tempo, e isso muda o significado da palavra.

| Grafia | Som | Exemplo |
|---|---|---|
| あ + あ | aa | おかあさん (mãe) |
| い + い | ii | おにいさん (irmão mais velho), いいえ (não) |
| う + う | uu | ゆうき (coragem) |
| え + い | ee (escrito ei) | せんせい, とけい |
| お + う | oo (escrito ou) | おとうさん, こうこう (ensino médio) |
| お + お | oo, em poucas palavras | おおきい, とおい, とおり |

**Notas para a Lição:**
- O romaji do app escreve a vogal repetida (ou, uu, ei), sem acento: *hontou*, *yuumei*. Dizer isso ao aluno. O app não aceita ō nem ū.
- O caso えい é escrito com い, mas na fala soa "ee".
- No katakana a vogal longa vira um traço (ー). Vale só citar, como gancho para o futuro.

**Etapas:**

| # | Etapa | Conteúdo |
|---|---|---|
| 1 | **Lição** | As seis grafias, com áudio, e o ritmo: cada vogal conta uma batida, então おかあさん tem 5 batidas. Uma pergunta rápida por grafia. |
| 2 | **Ouvir a diferença** (10 questões) | Pares mínimos: ouvir e escolher entre いえ × いいえ, とり × とおり, ここ × こうこう, ゆき × ゆうき, え × ええ. Também "quantas batidas tem esta palavra?". |
| 3 | **Ler e escrever** (12 questões) | Palavra → romaji (escolha e digitação); completar a vogal que falta (おか＿さん, com peças あ い う え お); montar a palavra ouvida. |
| 4 | **Desafio** (16 questões) | Tudo misturado, com aprovação de 90%. |

**Palavras (8):** おかあさん, おとうさん, おにいさん, おねえさん, いいえ, とおり, こうこう, とけい. Todas usam só kana básico. A família (pai, mãe, irmãos) é vocabulário de primeira necessidade.

---

## 2. Partículas は, へ, を

**Pré-requisito:** Vogais longas concluído. **Tamanho:** 5 etapas (a única com etapa de frases).

**O que ensina:** três kana mudam de leitura quando funcionam como partícula.

| Partícula | Leitura | Função | Exemplo |
|---|---|---|---|
| は | **wa** | tema da frase | これは ほんです。 (Isto é um livro.) |
| へ | **e** | direção | にほんへ いきます。 (Vou ao Japão.) |
| を | **o** | objeto da ação | ほんを よみます。 (Leio um livro.) |

**Notas para a Lição:**
- O mesmo kana muda de leitura conforme o papel: **は**な (*ha*na, flor) × わたし**は** (watashi *wa*). Mostrar os dois lado a lado.
- を quase só aparece como partícula. Isso já foi visto na Linha W/N; aqui entra o porquê.
- Cumprimentos herdaram a partícula: こんにち**は** (konnichi*wa*). こんばんは fica para depois do Dakuten B.
- Reforçar que as frases do app já vinham com espaço depois da partícula. Agora o aluno entende por quê.

**Etapas:**

| # | Etapa | Conteúdo |
|---|---|---|
| 1 | **Lição** | As três partículas, cada uma com duas frases e áudio; は como palavra × は como partícula. |
| 2 | **Reconhecer** (10 questões) | Tocar na partícula dentro da frase; escolher "este は se lê ha ou wa?" (はな × わたしは); ouvir a frase e escolher a grafia certa. |
| 3 | **Completar** (10 questões) | Frase com lacuna e tradução: escolher は, へ ou を (ほん＿ よみます). Montar a frase com peças. |
| 4 | **Frases** (sem cronômetro) | 8 frases curtas com tradução e vocabulário clicável, no estilo do cartão de palavra que já existe. Inclui こんにちは como expressão. |
| 5 | **Desafio** (16 questões) | Tudo misturado, com aprovação de 90%. |

**Frases (só kana básico):** これは ほんです。 / わたしは にほんへ いきます。 / ほんを よみます。 / せんせいは やさしいです。 / ははと えきへ いきます。 / みずを のみます。 / それは なんですか。 / こんにちは。

**Efeito no app:** com este módulo, o tutorial de palavras passa a aceitar は = wa em expressões marcadas, e こんにちは pode voltar ao vocabulário.

---

## 3. っ pequeno (pausa dupla)

**Pré-requisito:** Dakuten P concluído. **Tamanho:** 5 etapas (a única com escrita, porque っ é um caractere).

**O que ensina:** o っ pequeno não tem som. Ele é uma pausa de uma batida que dobra a consoante seguinte.

| Sem っ | Com っ |
|---|---|
| きて (kite), venha | きって (kitte), selo |
| おと (oto), som | おっと (otto), marido |
| かこ (kako), passado | かっこ (kakko), parênteses |
| さか (saka), ladeira | さっか (sakka), escritor |

**Notas para a Lição:**
- **Tamanho e posição:** っ é menor que つ e fica embaixo, à esquerda da casa. Comparar つ e っ lado a lado.
- **Ritmo:** a pausa conta como batida inteira (きって = ki–t–te, três batidas).
- **Romaji:** dobra a consoante seguinte (kitte, gakkou, zasshi). Antes de ch vira t (まっちゃ = matcha); isso será visto nas Combinações.
- **Onde aparece:** antes de k, s, t e p. Não começa palavra; no fim só aparece em exclamações (あっ!).

**Etapas:**

| # | Etapa | Conteúdo |
|---|---|---|
| 1 | **Lição** | O que é a pausa, os pares mínimos com áudio, o tamanho e o romaji. |
| 2 | **Escrita** (curta) | Traçar o っ só nas fases de traçar e copiar, com o guia mostrando o tamanho e a posição ao lado de つ. Não precisa da fase de memória: o traço é o mesmo de つ. |
| 3 | **Ouvir a diferença** (10 questões) | Pares mínimos (きて × きって, おと × おっと…); "onde fica a pausa?", escolhendo a posição do っ na palavra. |
| 4 | **Ler e montar** (12 questões) | Palavra → romaji (escolha e digitação, que já converte kitte → きって); montar a palavra pondo o っ no lugar certo; contar batidas. |
| 5 | **Desafio** (16 questões) | Tudo misturado, com aprovação de 90%. |

**Palavras (10):** きって, がっこう, ざっし, きっぷ, おっと, みっつ, よっつ, いっぱい, まっすぐ, ずっと. みっつ e よっつ continuam a contagem que começou na Linha H (ひとつ, ふたつ).

**Efeito no app:** as Combinações passam a poder usar っ. Trocar ぴゃあぴゃあ por はっぴゃく no grupo PY e considerar ちょっと no CH.

---

## Resumo

| | Vogais longas | Partículas | っ pequeno |
|---|---|---|---|
| Entra depois de | Linha W/N | Vogais longas | Dakuten P |
| Etapas | 4 | 5 | 5 |
| Lição explicativa | sim | sim | sim |
| Pares mínimos de áudio | sim | (leitura ha × wa) | sim |
| Escrita | não | não | curta (traçar e copiar) |
| Palavras ou frases | 8 palavras | 8 frases | 10 palavras |
| Desafio | 16 questões | 16 questões | 16 questões |
| Velocidade e Modo Tempo | não | não | não |

## O que precisa ser construído

1. **Etapa "Lição"**: telas de explicação com áudio e uma pergunta rápida por ideia. É o componente novo mais importante, e os três módulos usam.
2. **Tipos de questão novos**:
   - par mínimo de áudio (ouvir e escolher entre duas grafias parecidas);
   - contar batidas;
   - completar a peça que falta (vogal ou っ na posição certa);
   - tocar na partícula da frase;
   - escolher a leitura da partícula (ha × wa);
   - completar a partícula na frase.
3. **Etapa "Frases"** (Partículas): reaproveita o cartão de vocabulário com palavras clicáveis.
4. **Tutorial de palavras**: ensinar `breakdownWord` a tratar っ (dobra a consoante) e は = wa em expressões marcadas. Hoje o romaji é sempre a soma dos kana.
5. **Áudio**: a voz do navegador e o MP3 de reserva precisam deixar a diferença clara (きて × きって, とり × とおり). Testar antes. Se não ficar claro, usar gravações próprias (`NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL`).
6. **Ordem, desbloqueio e RP**: reordenar módulos (seguro só enquanto ninguém passou da Linha H), atualizar os módulos planejados da trilha Hiragana (de 26 para 29) e definir o orçamento de RP de cada módulo curto. Uma sugestão é 40 RP cada, menor que uma linha de 150.
7. **Telas**: os três módulos podem aparecer como cartões normais na lista de Hiragana, com um selo "Regra de leitura" que os distinga das linhas. Conferir no celular em pé e no computador.

## Ordem sugerida de implementação

1. Lição e par mínimo de áudio (servem aos três módulos).
2. **Vogais longas**: o mais simples, valida a Lição.
3. **Partículas**: traz a etapa de Frases e devolve こんにちは.
4. **っ pequeno**, seguido do ajuste das Combinações (はっぴゃく).
