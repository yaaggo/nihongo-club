# Plano de melhorias de produto e UX — 12/11/2026

Auditoria de dinâmica, telas e ideias novas. Fora do escopo, a pedido: segurança e qualquer coisa que pese no servidor (isso está em [AUDITORIA_2026-11-10.md](AUDITORIA_2026-11-10.md)). Nada aqui foi implementado; é uma lista para escolher.

## Como foi feita

App rodando local em modo memória (`dev-memory`, porta 3001) com uma conta nova de teste, em 1024×768 e em celular em pé (375×812): Início, Aprender, jornada do módulo, introdução, estudo dos caracteres, tela de conclusão, exercício (acerto e erro), Ranking, Duelo, Quadros, Flashcards vazio e Perfil. O resto veio da leitura do código e dos documentos.

Não foi visto na tela: duelos em andamento (precisam de duas contas), caligrafia, Palavras, desafio final, revisão, flashcards com palavras, sala de quadro, admin, e larguras acima de 1024 px. O que está abaixo sobre essas partes vem só do código.

**Custo no servidor** de cada item: `nav` = só no navegador; `leve` = reaproveita dado que a página já lê, ou uma leitura pequena com cache (como o `boards.ts` de 30 s); `banco` = precisa de tabela ou migração nova.

**Tamanho**: P = até um dia; M = alguns dias; G = uma semana ou mais.

Itens que mudam layout precisam de print/design aprovado antes (regra do projeto). Ajustes de celular valem só para tela pequena em pé.

## 1. Defeitos visuais vistos na tela

| # | Onde | O que acontece | Tamanho |
|---|---|---|---|
| 1.1 | Aprender, 1024 px | O botão "Continuar" cobre o título do módulo ("Voga…") e as descrições são cortadas ("Consoante K…", "A…"). Só cabem 3–4 dos 26 módulos na lista com rolagem interna | P |
| 1.2 | Duelo, 1024 px | Os títulos dos cartões caem em cima da arte ("Cabo de guerra" sobre a corda, "KanaClimb" sobre as teclas) e "Como funcionam?" encosta no último cartão | P |
| 1.3 | Duelo, celular | As descrições dos quatro modos são cortadas com "…"; só dá para ler inteiro abrindo "Como funcionam?" | P |
| 1.4 | Introdução do módulo, 1024 px | A seta de voltar fica por cima do cartão da esquerda. Na segunda tela aparecem dois "voltar" (seta e "Voltar à explicação") | P |
| 1.5 | Ranking | O painel "Escala de ranks" tem um vazio grande acima dos emblemas, e a tabela sobra muito espaço para um grupo de ~10 pessoas | P–M |
| 1.6 | Início | Conta recém-criada lê "Bem-vindo de volta" | P |
| 1.7 | Perfil | "0 / 134 módulos" soma etapas que ainda nem existem; o progresso real (0/26 de Hiragana) parece minúsculo | P |
| 1.8 | Estudo dos caracteres | No último caractere a seta "›" conclui o estudo, mas tem a mesma cara de "próximo" | P |

Todos `nav`.

## 2. Ritmo dos exercícios

**Feitos em 12/11/2026:** 2.1, 2.3, 2.4 e 2.5 (regras em [EXERCICIOS.md](EXERCICIOS.md#treino-dos-erros)). Em 2.4 a escolha foi esconder o botão onde algo está valendo e mantê-lo no treino dos erros. Falta 2.2.

| # | Ideia | Por quê | Custo | Tamanho |
|---|---|---|---|---|
| 2.1 | **Teclas 1–5 para escolher alternativa** | Não existe nenhum atalho nas alternativas (`components/exercises` só tem teclado no caça-palavras e a tecla R). Num app de speedrun, ir com o mouse custa tempo e favorece quem tem mão rápida, não quem sabe mais | nav | P |
| 2.2 | **Largada com "Pronto?"** | O relógio começa assim que a página carrega (`SpeedrunRunner.tsx:123`); quando olhei, já marcava 4,85 s na primeira questão. Uma tela "Espaço para começar" + 3-2-1 antes de pedir o início ao servidor deixa a disputa de tempo justa | nav | P |
| 2.3 | **Treinar só o que errei** | A tela de falha já lista os erros (`ActivityFailure.tsx`), mas o único caminho é refazer tudo. Um botão que repete só aquelas questões, sem valer ranking nem RP, transforma a derrota em estudo | nav | M |
| 2.4 | **Decidir o papel do "Ouvir som"** | Em "Digite o romaji deste caractere" o botão toca o som da resposta. Como ajuda é ótimo; em tentativa que vale ranking é resposta de graça. Sugestão: manter no treino e esconder (ou contar como dica) quando vale tempo | nav | P |
| 2.5 | **Enter pula a espera do erro** | Depois de errar na digitação a resposta certa fica 2,2 s na tela (`TYPED_REVEAL_MS`) com o relógio correndo | nav | P |

## 3. Motivo para voltar todo dia

**Feito em parte em 12/11/2026:** a sequência de dias e um gráfico de atividade aparecem no cabeçalho das telas autenticadas ([ATIVIDADE.md](ATIVIDADE.md)). De 3.1 faltam as revisões e os flashcards vencidos no Início.

| # | Ideia | Por quê | Custo | Tamanho |
|---|---|---|---|---|
| 3.1 | **Início vira "o seu dia"** | Hoje o Início mostra só continuar, posição, elo e duelos. A sequência de dias já é calculada (`lib/profile/service.ts`) e aparece só num selo pequeno do perfil; revisões vencidas são só uma bolinha na barra. Trazer para o Início: sequência, revisões vencidas e flashcards vencidos, cada um com seu botão | leve | M |
| 3.2 | **Treino do dia (5 min)** | Uma rodada curta que mistura flashcards vencidos e os kana mais errados. Já está no roadmap como "sessão diária curta"; depende de 3.4 para a parte dos kana | leve | M |
| 3.3 | **Flashcards e silabário à vista** | Flashcards ficam atrás de um ícone sem rótulo na tela Aprender, e o silabário atrás da borboleta 五十音表. Quem não sabe que existem não acha | nav | P |
| 3.4 | **Pontos fracos por kana** | Não há nenhum registro de quais kana a pessoa confunde. Guardar acerto/erro por caractere e pintar o silabário por domínio (dominado, instável, nunca visto) mostra onde estudar | banco | G |
| 3.5 | **Flashcards de kana** | A repetição espaçada só cobre palavras. O mesmo motor (`lib/flashcards/srs.ts`) serve para os caracteres | banco | M |
| 3.6 | **Ordem dos traços animada** | A tela de estudo mostra o kana pronto e a caligrafia aceita qualquer traço. Uma animação da ordem (dados do KanjiVG, licença CC BY-SA, exige crédito) ensina a escrever de verdade | nav | M |

## 4. Entre amigos

| # | Ideia | Por quê | Custo | Tamanho |
|---|---|---|---|---|
| 4.1 | **Desafiar um amigo direto** | Os quatro modos só têm fila aleatória ("Buscar partida"). Com ~10 pessoas, achar alguém depende de combinar por fora. Um link/código de sala privada resolve | leve | M |
| 4.2 | **Revanche** | A tela de resultado não tem como jogar de novo contra a mesma pessoa; volta-se ao seletor | leve | P–M |
| 4.3 | **Quem está online e o que fizeram** | A presença já é medida (`PresenceHeartbeat`), mas só aparece dentro do perfil de cada um. Uma faixa no Início com quem está online e os últimos feitos ("subiu de elo", "terminou a Linha K", "bateu o seu recorde") dá vida ao grupo | leve | M |
| 4.4 | **Aviso de recorde batido** | Perder o Top 1 de um exercício hoje passa em silêncio. Avisar na próxima visita é o melhor convite para voltar | leve | M |
| 4.5 | **Conquistas e títulos** | O perfil tem dois cartões "Em breve" (Conquistas em destaque e Título equipado). Dá para começar só com o que o banco já sabe: primeiro módulo, 7 dias seguidos, final com 100%, 10 vitórias em duelo, Karuta sem errar | banco | M–G |
| 4.6 | **Dicas de memória da turma** | Cada um escreve "com o que se parece" em cada kana, mas só vê a própria. Mostrar as dos amigos é divertido e ajuda a memorizar | leve | M |
| 4.7 | **Desafio da semana** | Um exercício ou Modo Tempo sorteado por semana com mini ranking próprio, para todos disputarem a mesma coisa ao mesmo tempo | leve | M |
| 4.8 | **Copiar resultado para o Discord** | Um botão que copia um resumo em texto (tempo, acertos, posição) na tela de conclusão | nav | P |

## 5. Navegação e primeiro uso

| # | Ideia | Por quê | Custo | Tamanho |
|---|---|---|---|---|
| 5.1 | **Barra inferior no celular** | No celular são seis ícones sem rótulo no topo da tela, longe do polegar | nav | M |
| 5.2 | **Rótulos na barra em notebooks** | Os nomes só aparecem a partir de 1280 px (`hidden xl:inline`); abaixo disso são só ícones, sem dica ao passar o mouse | nav | P |
| 5.3 | **Instalar como app** | Não há manifesto. Com um manifesto e ícones o site ganha "Adicionar à tela inicial" e abre sem a barra do navegador, sem service worker | nav | P |
| 5.4 | **Primeira visita guiada** | A conta nova cai direto no Início sem saber o que é RP, elo, revisão ou o Torii. Três ou quatro balões na primeira entrada resolvem | nav | M |
| 5.5 | **Regras no lugar onde importam** | 90% para passar, 100% para o ranking, RP suspenso na revisão: explicar no ponto em que a pessoa esbarra nisso (já está no roadmap) | nav | P–M |
| 5.6 | **Uma introdução em vez de duas** | O primeiro módulo abre com duas telas seguidas de texto genérico ("Hiragana — Introdução", depois "Vogais — Introdução") antes do primeiro kana | nav | P |

## 6. Conteúdo novo

| # | Ideia | Por quê | Custo | Tamanho |
|---|---|---|---|---|
| 6.1 | **Katakana piloto** | Cinco das seis etapas aparecem bloqueadas. Um módulo completo de Katakana é o próximo passo natural (roadmap); o silabário já converte com `toKatakana` | banco | G |
| 6.2 | **Ditado** | Ouvir a palavra ou frase e digitar em kana. Reaproveita a digitação do KanaClimb e a voz que já existe; treina ouvido, que hoje só aparece no Karuta e nas questões de áudio | nav–leve | M |
| 6.3 | **Leituras curtas** | Textos de 2–3 frases só com kana e palavras já aprendidas, com toque na palavra para ver o significado | banco | G |

## Ordem sugerida

1. **Polimento rápido**: seção 1 inteira, 2.1, 2.2, 2.5, 3.3, 5.2, 5.6. Tudo pequeno, só no navegador, e melhora o que já existe.
2. **Voltar todo dia**: 3.1, 2.3, 4.8, 5.3.
3. **Jogar junto**: 4.1, 4.2, 4.3, 4.4.
4. **Profundidade**: 3.4 (libera 3.2 e o silabário por domínio), 3.5, 4.5, 5.1.
5. **Expansão**: 6.1, 6.2, 3.6.

O que eu faria primeiro se fosse só um: **4.1 (desafiar amigo)**. Os duelos são a parte mais trabalhada do app e a fila aleatória é o que mais limita o uso num grupo pequeno.
