# Design Doc: Reformulação dos Cards de Vocabulário e Criação de Skill Pedagógica

**Data:** 2026-11-04  
**Status:** Proposto / Em Validação  
**Tópico:** Apresentação de Palavras (Vocabulário), Modelagem de Dados e Skill de Geração  

---

## 1. Contexto e Motivação (Intent & Why)

Na etapa inicial de aprendizagem de palavras (`WordsTutorial.tsx`), o card de apresentação atual exibe os caracteres e a tradução de forma simplificada. Para proporcionar uma experiência de aprendizado mais profunda, contextualizada e envolvente para iniciantes no idioma japonês (nível JLPT N5), é necessário reformular esse card para um layout mais robusto e estruturado, conforme a referência visual fornecida.

O novo card introduz:
- Representação discreta do Kanji correspondente;
- Divisão dos kana com áudio individual em cada som aprendido;
- Frases simples e contextualizadas de exemplo para iniciantes com reprodução de áudio;
- Decomposição das palavras e partículas presentes na frase;
- Dicas explicativas (gramática, mnemonia ou uso das partículas);
- Uma nova **Skill** documentada para padronizar a criação dessas frases e dicas pedagógicas para novas palavras adicionadas ao sistema.

---

## 2. Metas, Não-Metas e Anti-Metas (Goals, Non-Goals, Anti-Goals)

### Metas (Goals)
1. **Fidelidade Visual Estrita:** Recriar com precisão os elementos visuais do design de referência, mantendo a identidade visual escura/carmesim existente no aplicativo.
2. **Sem Emojis:** Utilizar estritamente ícones vetoriais (`lucide-react`) em todas as seções (livro, sakura/flor, balão de fala, alto-falante, lâmpada, setas).
3. **Comportamento Responsivo e Sem Scroll Indesejado:** Centralizar o card horizontal e verticalmente na viewport, assegurando espaçamentos adequados para que a tela não ganhe barras de rolagem indesejadas em monitores padrão e se adapte graciosamente a telas menores.
4. **Interatividade de Áudio:** Permitir tocar áudio da palavra completa, de cada hiragana individual da composição e da frase de exemplo em japonês via síntese de voz nativa (`playJapaneseText`).
5. **Persistência Nativa no Banco de Dados:** Adicionar os campos na tabela `words` do Supabase via migration SQL e atualizar a tipagem `Word` e o repositório de conteúdo (`repository.ts`).
6. **Enriquecimento Completo das Palavras Existentes:** Cadastrar dados completos (kanji, exemplo, vocabulário da frase e dica) para todas as palavras dos módulos ativos (`hiragana-vogais`, `hiragana-linha-k` e `hiragana-linha-s`).
7. **Skill de Automação/Geração:** Criar a Skill `.agents/skills/create-word-card/SKILL.md` com diretrizes gramaticais estritas para que o assistente gere cards para iniciantes (JLPT N5) com frases compreensíveis e dicas consistentes.

### Não-Metas (Non-Goals)
- Modificar a etapa de prática com exercícios (`practice`) ou o cálculo de progresso/comprovação (`completionProof`). Apenas a etapa de apresentação (`present`) e a base de dados de palavras são impactadas diretamente.
- Implementar suporte a furigana interativo em kanji complexos (o kanji aparece apenas como indicação complementar, e as frases de exemplo usam hiragana claro com romaji e tradução para iniciantes).

### Anti-Metas (Anti-Goals)
- Não permitir que componentes com tamanhos fixos verticais criem rolagem dupla ou quebrem o layout em resoluções comuns de desktop/laptop.
- Não usar emojis sob nenhuma circunstância na interface dos cards ou nas dicas.
- Não introduzir dependências de terceiros desnecessárias para ícones ou estilos.

---

## 3. Restrições e Princípios de Design

1. **Paleta de Cores e Estética:** Fundo escuro translúcido com glassmorphism (`bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)]` com borda sutil `border-white/[0.08]` e destaques em carmesim `#e5484d` / `#c23439`).
2. **Ícones:** Apenas ícones Lucide:
   - `BookOpen` para cabeçalho do card e `Vocabulário da frase:`;
   - `Sparkles` ou `Flower2` para `Composição da palavra`;
   - `MessageSquare` para `Exemplo de uso`;
   - `Volume2` para botões de escuta (palavra, caracteres e frase);
   - `Lightbulb` para `Dica`;
   - `ChevronLeft` e `ChevronRight` (ou `ArrowLeft`/`ArrowRight`) para navegação.
3. **Dimensionamento:** Card centralizado com `max-w-[620px]` a `max-w-[660px]`, padding vertical e gaps calibrados (`gap-3` ou `gap-4`) para manter altura confortável contida na viewport sem forçar overflow da página.

---

## 4. Abordagens Avaliadas (Approaches)

### Abordagem 1: Dicionário Isolado de Metadados (`word-details.ts`)
- Mantinha os dados extras em um arquivo TypeScript separado, sem mexer no banco.
- *Avaliação:* Descartada pelo usuário por gerar dívida técnica no longo prazo e desacoplar o conteúdo do banco de dados relacional e do futuro painel de administração.

### Abordagem 2: Modelo e Banco de Dados Nativos (Escolhida)
- Adiciona colunas oficiais na tabela `words` via migration do Supabase (`kanji`, `level_tag`, `example`, `sentence_breakdown`, `tip`).
- Atualiza a interface `Word` em `src/types/index.ts` e `allowed.words` em `src/lib/content/repository.ts`.
- Preenche os dados nativamente em `data.ts` e `linha-s.ts` e na migration correspondente.
- *Avaliação:* Escolhida. Garante longevidade arquitetural, compatibilidade total com `get_learning_content()` e integridade do banco.

---

## 5. Especificação Técnica Detalhada

### 5.1. Modelagem de Dados

Extensão da interface `Word` em `src/types/index.ts`:

```typescript
export interface WordExampleSentence {
  japanese: string;
  romaji: string;
  translation: string;
}

export interface SentenceVocabularyToken {
  token: string;
  meaning: string;
}

export interface Word {
  id: string;
  module_id: string;
  kana: string;
  romaji: string;
  meaning: string;
  aliases?: string[];
  
  // Novos campos para apresentação rica:
  kanji?: string | null;
  level_tag?: string | null; // Ex: "Vocabulário N5"
  example?: WordExampleSentence | null;
  sentence_breakdown?: SentenceVocabularyToken[] | null;
  tip?: string | null;
}
```

### 5.2. Migration Supabase
Nova migration em `supabase/migrations/` (ex: `20261104233000_rich_word_presentation_fields.sql`):
- `alter table public.words add column if not exists kanji text;`
- `alter table public.words add column if not exists level_tag text default 'Vocabulário N5';`
- `alter table public.words add column if not exists example jsonb;`
- `alter table public.words add column if not exists sentence_breakdown jsonb;`
- `alter table public.words add column if not exists tip text;`
- Atualização em lote das palavras existentes via SQL para sincronização de seed.

### 5.3. Layout do Card (`PresentCard`)
O componente `PresentCard` em `src/components/words/WordsTutorial.tsx` será reformulado com as seguintes seções verticais:

1. **Card Header:**
   - Esquerda: Ícone `BookOpen` + texto `Palavra X de Y` (texto cinza suave `#8e898a`).
   - Direita: Badge pill com borda sutil e ícone em losango/estrela + texto `Vocabulário N5`.
2. **Apresentação Principal (Kana + Tradução + Kanji):**
   - Grid ou flex com divisor vertical central suave (`border-r border-white/[0.08]`).
   - Lado esquerdo: Kana em destaque (`font-serif-jp`, tamanho ~48px-56px, centralizado).
   - Lado direito:
     - Linha 1: `romaji` em tom carmesim (`#e5484d` ou similar) com botão compacto de áudio (`Volume2`).
     - Linha 2: Tradução em português (`meaning`) em texto branco bold destacado (~20px-24px).
     - Linha 3: `[kanji] · Escrita em kanji` em tom cinza suave (omitido com fallback elegante se a palavra for exclusivamente kana).
3. **Composição da Palavra:**
   - Título da seção: Ícone de flor (`Flower2`) + `Composição da palavra` à esquerda; `O que você já aprendeu:` à direita.
   - Pílulas horizontais conectadas por `+`: cada caractere hiragana com divisor vertical, seu romaji e botão de áudio individual para ouvir a pronúncia.
4. **Exemplo de Uso:**
   - Título da seção: Ícone de balão de fala (`MessageSquare`) + `Exemplo de uso` à esquerda; badge pill `Frase simples` à direita.
   - Caixa interna de destaque com borda esquerda carmesim (`border-l-2 border-[#e5484d]`):
     - Frase em japonês com a palavra destacada em carmesim + botão de áudio `Volume2` da frase.
     - Linha em romaji da frase.
     - Linha em português da tradução da frase.
5. **Vocabulário da Frase:**
   - Ícone `BookOpen` + rótulo `Vocabulário da frase:`.
   - Tags horizontais compactas: `[ token = tradução ]`, com o termo em japonês em tom carmesim suave.
6. **Dica:**
   - Bloco estilizado com ícone `Lightbulb`, rótulo `Dica` em vermelho, divisor vertical `|`, seguido pela explicação clara em linguagem acessível para iniciantes.
7. **Barra de Navegação Inferior:**
   - Fora do card, perfeitamente alinhada:
     - Botão `< Anterior` (estilo outline/dark, desabilitado no primeiro item).
     - Botão `Próxima palavra >` (gradiente carmesim `#e0484d` -> `#c23439`, com texto "Praticar com ajuda >" no último item para transição para o estágio `practice`).

### 5.4. Skill: Criação de Cards de Vocabulário
Criar o arquivo `.agents/skills/create-word-card/SKILL.md` (e referenciado no workspace):
- **Objetivo:** Orientar a criação de cards pedagógicos ricos para o vocabulário japonês.
- **Regras linguísticas:**
  - Frases estritamente em nível iniciante (JLPT N5), empregando estruturas básicas (`X は Y です`, `X が すき です`, `X を ください`, etc.).
  - Sem kanjis complexos desnecessários na frase de exemplo (manter em hiragana simples acessível a quem acabou de aprender os silabários).
  - Decomposição exata de partículas e palavras com suas funções didáticas.
  - Dica concisa focada em fixação, gramática da partícula ou mnemônica útil.
  - Sem emojis, somente dados estruturados.

---

## 6. O que fica a critério do executor (Builder Discretion)

- Ajuste fino dos paddings (`p-5` vs `p-6`) e tamanhos de fonte responsivos para garantir que não haja scroll em monitores de 1366x768 ou 1920x1080.
- Debounce na reprodução de áudio e animação de feedback visual (`animate-pulse` no ícone de volume enquanto toca).
- Fallback elegante quando uma palavra antiga ou importada não possuir exemplo cadastrado (exibir card padrão funcional sem quebrar).
