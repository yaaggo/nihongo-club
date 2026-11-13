<div align="center">

# NihongoClimb 日本語の頂へ

**Aprenda japonês com os seus amigos: jornadas em módulos, exercícios que variam de verdade, rankings, elo e duelos.**

Next.js 16 · React 19 · TypeScript · Tailwind 4 · Supabase

![Início do NihongoClimb](docs/screenshots/dashboard.webp)

</div>

---

## O que é

O **NihongoClimb** é uma plataforma web para um grupo de amigos aprender japonês junto, do zero. Em vez de uma lista solta de lições, o estudo é uma **jornada**: cada módulo é um caminho até o topo do Monte Fuji, com etapas que vão de apresentar o conteúdo a um desafio final. Quem termina o módulo ganha pontos, sobe de elo e pode desafiar os amigos em duelos.

Tudo é em português do Brasil, pensado para quem está começando pelo **hiragana**.

## Destaques

| | |
|---|---|
| ⛩️ **Jornada em módulos** | 26 módulos de hiragana, de Vogais a Combinações, cada um com um mapa de 7 etapas. |
| 🧠 **24 tipos de exercício** | Escolha, digitação, montagem com teclado virtual, áudio, conexões, fios e caça-palavras, em quatro níveis de dificuldade. |
| ✍️ **Caligrafia** | Escreva cada caractere com o pincel em três fases: siga o traço, copie e faça de cabeça. |
| 🏆 **Rankings e elo** | Pontos de ranking (RP), 21 classificações e um ranking global entre os amigos. |
| 🔁 **Revisões de memorização** | Ficou dias sem praticar um módulo? Uma revisão curta recupera os pontos suspensos. |
| ⚔️ **Duelos ao vivo** | Quiz de 1.000 HP, Karuta e KanaClimb, com o tempo e a correção controlados pelo servidor. |
| 🗒️ **Quadros** | Salas colaborativas e quadros salvos, com controle de versão e recuperação dos últimos dez salvamentos. |
| 🃏 **Flashcards** | Revisão de palavras liberadas, com fila local por conta e reenvio após reconexão. |
| 🛠️ **Laboratório do admin** | Escolha qualquer tipo de exercício e veja uma instância aleatória, com o conteúdo de qualquer módulo. |

## Uma jornada, não uma lista

A tela **Aprender** reúne as etapas e os módulos. Cada módulo abre um mapa que sobe o Monte Fuji até o portão torii, onde ficam o **Desafio final** e o **Modo Tempo**.

![Módulos de Hiragana](docs/screenshots/learn.webp)

![Mapa de um módulo](docs/screenshots/journey.webp)

Cada módulo tem sete etapas: **Introdução, Quiz, Caligrafia, Romaji, Palavras, Palavras contra o tempo e Desafio final**. Cada etapa só abre depois da anterior, e módulos grandes, como Dakuten e Combinações, se dividem em submódulos para o conteúdo caber em pedaços pequenos.

## Exercícios que não se repetem

O gerador sorteia o tipo da pergunta, o conteúdo e a ordem das alternativas, e a dificuldade cresce ao longo do desafio final. Todas as telas seguem o mesmo padrão: a **instrução em destaque** (a ação em vermelho e negrito), um selo ⇄ que mostra de qual lado para qual lado a conversão acontece, e uma página que **nunca rola**, em qualquer tamanho de tela.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/exercise-choice.webp" alt="Escolha de alternativas"><br><sub><b>Escolha</b> — reconhecer a leitura</sub></td>
<td width="50%"><img src="docs/screenshots/exercise-audio.webp" alt="Exercício de áudio"><br><sub><b>Áudio</b> — ouvir e escolher o significado</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/exercise-wires.webp" alt="Exercício de fios"><br><sub><b>Fios</b> — ligar palavra e significado à mão</sub></td>
<td width="50%"><img src="docs/screenshots/exercise-connections.webp" alt="Exercício de conexões"><br><sub><b>Conexões</b> — achar os pares numa grade</sub></td>
</tr>
</table>

### Caça-palavras

O exercício mais difícil: uma grade 5x5 com quatro palavras escondidas em **qualquer direção**, inclusive na diagonal e de trás para frente. Arraste sobre as letras, ou toque no começo e no fim da palavra. A seleção vira uma cápsula de vidro vermelho e passa a verde quando você acerta. Nos duelos, o caça-palavras tem três palavras.

![Caça-palavras](docs/screenshots/exercise-wordsearch.webp)

## Elo, rankings e duelos

Concluir módulos rende **RP**, e o RP define a sua classificação, de *Hiyoko-han* até *Kokugotei*. O RP de aprendizado é fixo por módulo e não pode ser "farmado". Para manter os pontos, as revisões trazem de volta o que foi esquecido.

![Seu Elo](docs/screenshots/elo.webp)

![Ranking global](docs/screenshots/ranking.webp)

Depois do primeiro módulo concluído, a arena de **duelos** abre com Quiz, Karuta e KanaClimb. No Karuta, os dois jogadores conferem o áudio antes de iniciar. A correção fica no servidor; o conteúdo visível de um jogo continua acessível a ferramentas de automação.

## Como rodar

Use Node.js 22 ou mais novo (CI: Node 22).

```bash
git clone https://github.com/yaaggo/nihongo-club.git
cd nihongo-club
npm ci
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000). Sem variáveis de ambiente, o app usa um **armazenamento em memória**, o que basta para conhecer e desenvolver: os dados somem quando o servidor reinicia.

### Com Supabase

Copie `.env.example` para `.env.local` e preencha:

| Variável | Para quê |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave de serviço (somente servidor) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Conexão Realtime do navegador; sem acesso aos dados privados |
| `SUPABASE_JWT_SECRET` | Segredo aceito pelo Supabase para JWTs dos canais privados (somente servidor) |
| `AUTH_SECRET` | Segredo que assina o cookie de sessão |
| `NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET` | Bucket dos avatares (`avatars`) |
| `SESSION_MAX_AGE` | Duração da sessão, em segundos |

Depois aplique as migrações:

```bash
npm run db:link   # uma vez, vincula ao projeto
npm run db:push:dry
npm run db:push   # aplica as migrações pendentes; não executa seed.sql automaticamente
npm run admin:password -- admin  # define a senha em prompt oculto e revoga sessões
```

O processo de publicação está em [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). A CI verifica o código; migrações são uma etapa explícita. A conta administrativa de uma instalação nova fica desabilitada até definir sua senha. As contas demonstrativas locais servem apenas para desenvolvimento.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e servidor de produção |
| `npm test` | Suíte de testes (Vitest, Testing Library e PostgreSQL embutido) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Verificação TypeScript |
| `npm run admin:password -- admin` | Troca administrativa em terminal, sem senha em argumentos ou arquivos |
| `npm run storage:report` | Relatório local de possíveis mídias órfãs; não apaga arquivos |
| `npm run db:push:dry` | Mostra as migrações pendentes sem aplicar |

## Por dentro

- **Conteúdo é dado**: etapas, módulos, caracteres, palavras e exercícios ficam em `src/lib/content`. Acrescentar um módulo não exige mexer nas páginas.
- **Gerador de exercícios** (`src/lib/exercises`): um gerador único alimenta exercícios, desafios, revisões, duelos e o laboratório do admin. Exercícios de alunos e desafios competitivos recebem perguntas sem hashes nem gabaritos; treino e laboratório podem conferir respostas localmente.
- **Persistência**: sessões revogáveis, limites compartilhados e recibos idempotentes de conclusões/revisões ficam no PostgreSQL. Quadros usam canais privados por remetente, versões no banco e arquivos imutáveis no Storage.
- **Regras puras e testadas**: desbloqueio de etapas, RP, revisões e duelos têm testes, inclusive contra um PostgreSQL embutido (PGlite).
- **Padrão visual único**: toda pergunta passa pelo componente `QuestionStage`, e um teste falha se alguém montar o layout à mão.

A documentação mais detalhada fica em [`docs/`](docs), com o índice em [AI_CONTEXT.md](docs/AI_CONTEXT.md): [arquitetura](docs/ARCHITECTURE.md), [banco de dados](docs/DATABASE.md), [ranking](docs/RANKING.md), [revisões](docs/MODULE_REVIEWS.md), [duelos](docs/DUELS.md) e [dificuldade dos exercícios](docs/DIFFICULTY.md).

## Roadmap

Hiragana tem 26 módulos disponíveis. A prioridade atual é concluir a estabilização e a validação operacional antes de ampliar Katakana, Vocabulário, Gramática e Kanji. Veja o [plano de ação](docs/PLANO_ACAO_2026-11-10.md), o [estado da implementação](docs/IMPLEMENTACAO_2026-11-10.md) e o [ROADMAP](docs/ROADMAP.md).

---

<div align="center">

Feito para estudar japonês com quem importa. がんばって！

</div>
