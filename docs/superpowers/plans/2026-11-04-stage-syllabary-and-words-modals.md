# Plano de Implementação — Botões e Telas de Silabário e Palavras na Etapa

Este plano detalha a criação dos dois botões de ação rápida abaixo do painel "Seu Progresso" na página da etapa (`/stage/[stageSlug]`, ex: Hiragana) e das respectivas telas modais: **Silabário (com modos Abas e Visão Contínua)** e **Palavras Aprendidas (vocabulário cumulativo inteligente)**.

---

## 1. Visão Geral e Arquitetura

### 1.1 Localização e Estética dos Botões
- Posicionados na coluna direita da tela de etapa (`aside`), logo abaixo das estatísticas de progresso dos módulos e acima dos recordes pessoais.
- Estilo consistente com o design do Nihongo Club: fundo escuro translúcido com vidro jateado, bordas refinadas `white/[0.08]`, efeito de elevação e brilho carmesim no hover.
- **Efeito Bilíngue no Hover**:
  - Botão 1: `五十音` em estado normal; faz transição suave de escala/opacidade para `Silabário` no hover.
  - Botão 2: `単語` em estado normal; faz transição suave de escala/opacidade para `Palavras` no hover.

### 1.2 Tela / Modal do Silabário (Gojūon)
- Apresenta todas as sílabas do Hiragana canônico (46 básicas + 25 dakuon/handakuon + 33 yōon).
- **Duas visualizações selecionáveis** (atendendo à solicitação do usuário para testar ambas):
  - **Modo Abas**: abas separadas para "Básicas (46)", "Modificadas / Dakuon (25)" e "Combinações / Yōon (33)".
  - **Modo Visão Contínua**: todas as seções dispostas em uma única rolagem fluida e organizada.
  - O seletor fica no cabeçalho do modal para alternância instantânea.
- **Destaque de Aprendizado (Highlight)**:
  - Sílabas já vistas (pertencentes a módulos desbloqueados ou com aprendizado iniciado/concluído) recebem destaque com moldura iluminada carmesim e contraste elevado.
  - Sílabas ainda não vistas recebem tonalidade discreta/esmaecida.
- **Interatividade com Romaji e Áudio**:
  - Cada card permite clique individual para revelar/ocultar o seu Romaji.
  - Um botão no topo permite "Mostrar todos os romajis" ou "Ocultar todos".
  - Clique na sílaba aciona pronúncia nativa via Web Speech API (`playJapaneseText`).

### 1.3 Tela / Modal de Palavras Aprendidas
- **Derivação Inteligente**:
  - Sem necessidade de tabela adicional no banco por usuário: verifica os módulos onde o jogador já alcançou ou concluiu a etapa de palavras (`words`, `words_speedrun` ou `summit`).
  - Carrega as palavras padronizadas desses módulos a partir de `getContent()`.
  - Exibe o total de palavras aprendidas.
- **Interface e Recursos**:
  - Busca rápida em tempo real (por kana, romaji ou tradução em português).
  - Filtro por módulo (Todas, Vogais, Linha K, Linha S, etc.).
  - Card estilizado com Kana em destaque, Romaji, tradução e botão de áudio.
  - Estado vazio amigável caso o usuário ainda esteja no início da jornada.

---

## 2. Estrutura de Arquivos

```
src/
├── lib/
│   └── content/
│       ├── syllabary.ts                       # Definição canônica do silabário Hiragana (46 básicas, 25 dakuon, 33 yōon)
│       └── __tests__/
│           └── syllabary.test.ts              # Testes unitários do silabário
├── components/
│   └── stage/
│       ├── StageQuickActions.tsx              # Componente cliente com os dois botões e controle dos modais
│       ├── SyllabaryModal.tsx                 # Modal do Silabário (Abas + Visão Contínua, highlight, romaji)
│       ├── WordsModal.tsx                     # Modal de Palavras aprendidas (filtro, busca, áudio)
│       └── __tests__/
│           └── StageQuickActions.test.tsx     # Testes de renderização e interatividade
└── app/
    └── stage/
        └── [stageSlug]/
            └── page.tsx                       # Integração no painel lateral de progresso
```

---

## 3. Tarefas de Implementação

### Tarefa 1: Definição de Dados do Silabário Hiragana
- Criar `src/lib/content/syllabary.ts` com as matrizes das 46 sílabas básicas (organizadas por linhas e colunas a-i-u-e-o), 25 dakuon e 33 yōon.
- Criar teste unitário em `src/lib/content/__tests__/syllabary.test.ts`.

### Tarefa 2: Componente Modal do Silabário (`SyllabaryModal.tsx`)
- Desenvolver o modal com backdrop blur escuro e estilo zen.
- Implementar o seletor entre "Por Abas" e "Visão Contínua".
- Implementar controle de Romaji (individual e global).
- Implementar destaque visual para sílabas vistas (`seenKanas`).
- Integrar áudio com `playJapaneseText`.

### Tarefa 3: Componente Modal de Palavras (`WordsModal.tsx`)
- Desenvolver o modal com listagem do vocabulário aprendido.
- Campo de busca instantânea e tags de filtro por módulo.
- Exibição de kana, romaji, tradução, módulo e botão de áudio.

### Tarefa 4: Componente dos Botões de Ação Rápida (`StageQuickActions.tsx`)
- Botões com animação fluida no hover (Japonês normal ⇄ Português hover).
- Abertura e fechamento dos modais correspondentes.

### Tarefa 5: Integração na Página da Etapa (`src/app/stage/[stageSlug]/page.tsx`)
- Coleta de dados no servidor: identificar quais módulos o usuário já desbloqueou/viu caracteres e quais palavras já foram aprendidas.
- Posicionamento de `<StageQuickActions />` abaixo do progresso do usuário.

### Tarefa 6: Testes Automatizados e Verificação
- Criar testes com Vitest / React Testing Library.
- Executar suíte completa de testes (`npm test`).
- Executar `npm run build` para garantir integridade.
