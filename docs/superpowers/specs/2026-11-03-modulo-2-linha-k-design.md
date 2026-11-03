# Especificação de Design — Módulo 2: Linha K (か, き, く, け, こ) e Regra Cumulativa

**Data:** 2026-11-03  
**Status:** Aguardando Aprovação  
**Abordagem Escolhida:** Abordagem 1 — Proporção Balanceada com Dificuldade Elevada e Aprendizado Cumulativo

---

## 1. Objetivo e Motivação
Expandir o aprendizado do Hiragana para o **Módulo 2 (Linha K)**, seguindo 100% da identidade e padrão estabelecidos no Módulo 1 (jornada até o cume do Monte Fuji, caligrafia com pincel, flashcards, tutorial de vocabulário e Portão Torii com Modo Tempo).

Além disso, introduzir a **Regra de Aprendizado Cumulativo**: a partir do Módulo 2, exercícios de reconhecimento, teclado virtual de montagem e palavras utilizam o conteúdo do módulo atual somado a todos os módulos anteriores (Módulo 2 = Linha K + Vogais; Módulo 3 = Linha S + Linha K + Vogais). Como solicitado pelo usuário, elevamos a dificuldade adicionando palavras compostas por 3 e 4 hiraganas e aumentando o número e variedade de exercícios em cada etapa.

---

## 2. Conteúdo Educacional do Módulo 2

### A. Caracteres da Linha K (`hiragana-linha-k`)
1. **か (ka)** — 3 traços. Mnemônica: Um homem usando força com uma picareta cortando uma pedra ("ka-pow!"). Pronúncia: som limpo de "ca" em "casa".
2. **き (ki)** — 4 traços. Mnemônica: Uma chave dourada antiga (*key*) ou galho de árvore com dois ramos transversais. Pronúncia: som de "qui" em "quilo".
3. **く (ku)** — 1 traço. Mnemônica: O bico pontudo de um pássaro cuco gritando "ku!". Pronúncia: som de "cu" em "cúpula".
4. **け (ke)** — 3 traços. Mnemônica: Um barril de chope (*keg*) ou um guerreiro em postura de kendo. Pronúncia: som de "que" em "quero".
5. **こ (ko)** — 2 traços. Mnemônica: Dois peixes carpa (*koi*) nadando em círculos paralelos. Pronúncia: som de "co" em "copo".

### B. Vocabulário Acumulativo (10 Palavras: 2, 3 e 4 Hiraganas)
Formadas exclusivamente com a combinação de **Vogais {あ, い, う, え, お}** e **Linha K {か, き, く, け, こ}**:

| # | Kana | Romaji | Significado | Extensão | Composição |
|---|------|--------|-------------|----------|------------|
| 1 | **かお** | kao | rosto | 2 kana | K + Vogal |
| 2 | **えき** | eki | estação (de trem) | 2 kana | Vogal + K |
| 3 | **あき** | aki | outono | 2 kana | Vogal + K |
| 4 | **いけ** | ike | lago / lagoa | 2 kana | Vogal + K |
| 5 | **こえ** | koe | voz | 2 kana | K + Vogal |
| 6 | **あかい** | akai | vermelho | **3 kana** | Vogal + K + Vogal |
| 7 | **きおく** | kioku | memória | **3 kana** | K + Vogal + K |
| 8 | **けいこ** | keiko | treino / prática | **3 kana** | K + Vogal + K |
| 9 | **きかい** | kikai | oportunidade / máquina | **3 kana** | K + K + Vogal |
| 10 | **おおきい** | ookii | grande | **4 kana** | Vogal + Vogal + K + Vogal |

---

## 3. Estrutura da Jornada e Aumento de Dificuldade

A jornada do Módulo 2 mantém os 6 passos padronizados no Monte Fuji, com volume e variedade de questões elevados:

| Passo | Tipo | Título | Questões | Formatos e Dinâmica |
|---|---|---|---|---|
| **1** | `learn` | Aprender Linha K | 5 cards | Apresentação com áudio, mnemônica e traçados de か, き, く, け, こ |
| **2** | `char_to_romaji` | Perguntas e Respostas | **10** *(era 8)* | Múltipla escolha (romaji), digitação direta e reconhecimento auditivo |
| **3** | `writing` | Caligrafia Japonesa | 5 kanas | 3 fases por caractere (guiado, cópia lado a lado, desenho de memória) com validação de traços |
| **4** | `romaji_to_char` | Romaji para Caractere | **10** *(era 8)* | Escolha reversa e montagem com teclado virtual contendo as 5 vogais + 5 kanas K |
| **5** | `word` | Palavras Linha K + Vogais | **14** *(era 10)* | Tutorial de 10 palavras + exercícios variados: escolha de leitura, tradução para português, digitação e montagem com tiles de 3 e 4 hiraganas |
| **6** | `summit` | Desafio do Portão Torii ⛩️ | **16** *(era 12)* | Teste decisivo do módulo mesclando reconhecimento rápido, palavras cumulativas e audição |
| **Extra** | `challenge` | Modo Tempo Linha K ⏱️ | 60s | Desafio contra o relógio liberado exclusivamente após vitória no Portão Torii |

---

## 4. Regra Cumulativa no Gerador de Exercícios (`generator.ts`)

Atualmente, `generateExerciseQuestions` utilizava fontes globais. Para implementar a regra cumulativa:
1. `generateExerciseQuestions` aceitará parâmetros opcionais de módulo (`moduleId` ou lista de caracteres e palavras acumuladas até a ordem do módulo atual).
2. Para o Módulo 2:
   - Caracteres disponíveis: `{ あ, い, う, え, お, か, き, く, け, こ }` (10 caracteres).
   - Palavras disponíveis: 8 palavras do Módulo 1 + 10 palavras do Módulo 2 (18 palavras no total).
   - O teclado virtual de peças (*tiles*) incluirá distratores inteligentes de ambos os módulos, exigindo atenção redobrada do aluno.
3. Para futuros módulos (Módulo 3 em diante), o algoritmo herda automaticamente a lista de todos os módulos de `order_index <= current_module.order_index`.

---

## 5. Responsividade e Adaptação de UI para Palavras de 3 a 4 Caracteres

- **Tiles de Montagem (`meaning-tiles-word` e `romaji-tiles-word`):**
  - A área de resposta onde os blocos selecionados se encaixam utilizará `flex-wrap` e espaçamento dinâmico (`gap-2` a `gap-3`), garantindo que 4 blocos caibam com folga mesmo em telas de 360px a 390px (mobile).
  - O teclado de opções usará grid responsivo com largura mínima por bloco (`min-w-[44px]` ou `w-12 h-12`).
- **Cards do Tutorial de Palavras (`WordsTutorial.tsx`):**
  - O display dos caracteres japoneses (`font-serif-jp`) ajustará o tamanho da fonte proporcionalmente (`text-4xl sm:text-5xl` para 2 kana; `text-3xl sm:text-4xl` para 3 a 4 kana) evitando quebras de linha ou sobreposições.

---

## 6. Persistência e Integração com Banco

1. `src/lib/content/data.ts`:
   - Ativação do módulo `hiragana-linha-k` (`is_available: true`).
   - Inserção dos 5 caracteres `hiragana-k-*`.
   - Inserção das 10 palavras `word-k-*`.
   - Inserção dos exercícios `ex-hiragana-k-*`.
   - Inserção do desafio `challenge-linha-k-tempo`.
2. Supabase / Seed:
   - Sincronização via migração/seed dos novos exercícios e registros para que o modo admin e as tabelas de progresso operem de forma idêntica ao Módulo 1.

---

## 7. Plano de Verificação e Testes

- **Testes Unitários:**
  - Testes do gerador de exercícios com palavras de 3 e 4 hiraganas.
  - Testes de desbloqueio dos passos do Módulo 2 e dependência da conclusão do Módulo 1.
- **Testes de Integração:**
  - Fluxo completo do Módulo 2: de Aprender até o Portão Torii e liberação do Modo Tempo.
- **Build & TypeScript:**
  - Garantir `npx tsc --noEmit` com 0 erros.
  - Garantir `npm run build` bem-sucedido.
