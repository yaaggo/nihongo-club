# Contexto do projeto e pedido de proposta: sistema de duelos

> Documento de transferência para outro agente. Retrata o código e a documentação locais examinados em 04/11/2026, inclusive alterações ainda não commitadas. Não é uma especificação aprovada de duelos. Quando houver divergência, confira o código e as migrações atuais; alguns documentos antigos descrevem apenas o MVP.

## O que queremos de você

Leia este contexto e proponha um sistema de duelo para o NihongoClimb. Queremos ideias de produto e uma arquitetura viável para o projeto existente, seguidas de **um prompt completo para o proprietário enviar ao agente que implementará a solução**. Não implemente nem presuma que uma regra de duelo esteja aprovada. Explique suas decisões, alternativas e perguntas que precisam de resposta. O prompt deve distinguir decisões recomendadas de decisões que dependem do proprietário e evitar que o implementador invente requisitos críticos.

## Produto e público

NihongoClimb é uma plataforma web privada para um pequeno grupo de amigos aprender japonês em português, combinando uma jornada educacional progressiva com competição por precisão, velocidade e retenção. O projeto pretende ser extensível a outras etapas e viável nas camadas gratuitas de hospedagem e banco. A experiência visual é japonesa noturna, com Monte Fuji, torii, lua carmesim, pétalas, superfícies foscas, caracteres japoneses em destaque e layout responsivo.

## Stack e execução

- Next.js 16.4.3 App Router, React 19.3, TypeScript, Tailwind 4, CSS de componentes e Lucide. Node e scripts em `package.json`.
- Supabase PostgreSQL e Storage, acessados pelo servidor; hospedagem planejada na Vercel. Há modo local com armazenamento em memória para desenvolvimento/testes, que não equivale à persistência transacional de produção.
- `npm run dev`, `npm test`, `npm run lint`, `npm run build`; testes com Vitest, Testing Library e PGlite para cenários PostgreSQL. Comandos de migração em `package.json`; nunca presumir que `db:reset` é adequado para produção.
- **Instrução obrigatória do repositório:** antes de escrever código Next.js, ler o guia pertinente em `node_modules/next/dist/docs/`; esta versão possui mudanças incompatíveis. Seguir `AGENTS.md` e as instruções locais.
- Configuração de ambiente exemplificada em `.env.example`; não compartilhar segredos, credenciais, hashes ou arquivos de ambiente reais.

## Autenticação e arquitetura

Cadastro/login usam username e senha, hash scrypt e cookie HTTP-only assinado. A identidade é própria da aplicação, não uma sessão Supabase Auth: não se deve pressupor `auth.uid()` para identificar jogadores. O servidor usa a chave `service_role`; tabelas sensíveis têm RLS e privilégios restritos. Rotas autenticam e autorizam no backend. Conteúdo e regras estão separados em `src/lib`; páginas e rotas de API vivem em `src/app`; componentes React em `src/components`.

O desenho competitivo busca autoridade do servidor: o cliente não deve determinar resultado, RP ou tempo oficial. Speedruns têm início e conclusão marcados no servidor e correção no backend; desafios validam respostas no servidor. Isso **não significa proteção completa contra automação**: alguns exercícios enviam respostas em lote, e a existência de cronômetro no servidor não prova interação humana.

## Conteúdo e progressão implementados

Hiragana tem três módulos jogáveis: Vogais (あいうえお), Linha K (かきくけこ) e Linha S (さしすせそ). O currículo prevê outras linhas e etapas como Katakana, vocabulário, gramática, kanji e leitura, mas não se deve confundir planejamento com conteúdo jogável. O acesso é progressivo; a configuração da jornada é editável pelo administrador.

Cada módulo disponível tem sete atividades: introdução aos caracteres; quiz; caligrafia em três fases (traçar, copiar, memória); romaji para caractere; prática guiada de palavras; quiz de palavras contra o tempo; desafio final. Os finais padrão têm respectivamente 32, 40 e 48 questões. O conteúdo pode ser cumulativo, usando módulos anteriores. A caligrafia registra desenhos e quantidade de traços, sem reconhecer qualidade ou ordem do traçado.

As questões incluem reconhecimento e leitura, áudio, significado de palavras, digitação, montagem com caracteres e conexões entre pares. As regras de geração e dificuldade estão em `src/lib/exercises/`; a correção normaliza respostas textuais e pode aceitar sinônimos cadastrados. A interface usa componentes de resposta compartilhados. Há modo de sobrevivência com três erros e modo tempo de até 60 segundos, encerrado no primeiro erro. Rankings das atividades e desafios já existem, separados do ranking global de RP.

Há flashcards, áudio, mnemônicas pessoais, perfil público e editável com avatar/banner, presença, estatísticas, recordes, painel administrativo de conteúdo, módulos/jornadas, exercícios e desenhos. A interface tem páginas de início, etapas/módulos, ranking, perfil, Elo e administração. A tela inicial já mostra Duelos como botão desabilitado “Em breve”; perfil e Elo exibem zero vitórias com indicação de indisponibilidade. Não existe duelo funcional nem resultados reais de duelo.

## Ranking, RP e retenção: restrições para qualquer proposta

O ranking global possui 21 divisões em sete elos, com faixas e alguns requisitos educacionais. A apresentação utiliza nomes japoneses/romaji; o elo é calculado, não salvo como estado independente. A configuração está em `src/lib/ranking/config.ts`. O Top 3 é ordenado pelo RP base e recebe bônus temporário de 500/350/200 RP, separado da base, evitando circularidade.

```text
RP fixo ativo = fixed_earned - fixed_locked - review_held
RP base       = RP fixo ativo + competitive + records
RP total      = RP base + global_bonus
```

Cada um dos três módulos atuais concede até 150 RP fixos uma única vez: 5 introdução, 15 quiz, 20 escrita, 20 romaji, 15 palavras, 20 quiz de palavras, 35 desafio final e 20 conclusão. Concessões são baseadas em evidências, idempotentes e auditadas em `rp_events`; saldo e eventos são atualizados transacionalmente. O ranking usa advisory lock para serializar mutações e recalcula o bônus global. Administradores são excluídos da competição. Não se deve apagar progresso ou premiações existentes para introduzir duelos.

Revisões de memorização são independentes de duelos: após conclusão do módulo, começam em 24h; ao vencer, 35 RP do desafio final são suspensos em `review_held`. A revisão curta exige 80%; se reprovar, também suspende 20 RP do bônus de conclusão e passa a exigir o teste final completo com 100%. Ao aprovar, recupera a quantia suspensa e o intervalo cresce 12h. O vencimento é materializado em consultas/operações relevantes, sem cron obrigatório. Não bloqueia módulos seguintes.

A infraestrutura de recordes competitivos existe, mas **todos os boards de RP de recordes seguem desabilitados**; exigem entre outros critérios dois jogadores distintos válidos. Os rankings de atividades existentes não equivalem à ativação desses bônus. A documentação ressalta que é necessário melhorar a evidência competitiva e avaliar automação antes de habilitá-los.

A migração de ranking reserva `competitive`, `fixed_locked` e `recovery_state` para funcionalidades futuras, com constraints que os mantêm em zero/`inactive`. `review_held` é separado. Portanto, um duelo com alteração de RP exige migração explícita e integração segura; esses campos não são uma mecânica já decidida nem obrigam apostar, transferir ou bloquear pontos. Defina como sua proposta interage com RP, revisões, saldos mínimos, bônus de ranking e histórico. Considere também uma alternativa sem apostas caso seja mais adequada.

## Questões a abordar na proposta

1. Experiência: convite direto entre amigos ou fila, disponibilidade, aceite/recusa, duração, navegação, notificações, histórico, acessibilidade e uso em celular.
2. Formato de partida: simultâneo ou assíncrono; rodadas, tempo, pontuação, empates, diferença de latência, feedback e clareza das regras. Diferencie uma recomendação de requisito do proprietário.
3. Justiça pedagógica: conteúdo em comum efetivamente desbloqueado pelos dois, módulos distintos, dificuldade, tipos de questão e se recebem questões idênticas. Explique como evitar revelar gabaritos antes do necessário e tratar questões com áudio/conexões.
4. Conexão e falhas: abandonar, expirar convite, desconexão, reconexão, abas duplicadas, atrasos, disputas simultâneas, repetição de requisições e eventual recuperação após falha do servidor. Defina transições e política de resultado sem punir injustamente.
5. Integridade: autorização dos dois participantes, relógio do servidor, correção privada, concorrência, idempotência, auditoria, limites razoáveis e prevenção de combinação de partidas. Seja honesto sobre o que não é possível garantir contra scripts. Avalie se há evidência suficiente para RP competitivo.
6. Economia: consequências de vitória/derrota/empate, proteção contra exploração, contas novas, jogadores de níveis diferentes e interação com `fixed_locked`, `competitive`, `review_held`, recordes e Top 3. Não trate uma mecânica de aposta como aprovada.
7. Infraestrutura: compare opções de sincronização com suas limitações e custos (por exemplo, polling e Realtime), levando em conta autenticação própria, funções serverless e pequeno número de usuários. Não pressuponha WebSocket persistente em uma função Vercel ou acesso direto seguro ao banco. Se depender de serviço, indique configuração, custo e limites a verificar.
8. Projeto técnico: máquina de estados, dados e constraints, transações e locks, autorização, endpoints/eventos, armazenamento do gabarito, indexação, expiração, migração aditiva, compatibilidade com modo local, observabilidade e testes de concorrência.
9. Entrega: apresente MVP e fases posteriores, critérios de aceite testáveis, riscos, decisões pendentes e plano de validação. Separe testes automatizados de verificação manual com dois usuários reais.

## Pontos de entrada no repositório

- `src/lib/exercises/generator.ts`, `answers.ts`, `difficulty.ts`, `active-sessions.ts`: geração, correção e sessões existentes.
- `src/components/exercises/QuestionAnswer.tsx`, `SpeedrunRunner.tsx`, `ConnectionsAnswer.tsx`; `src/components/challenge/`: interfaces e execução.
- `src/lib/content/`, `src/lib/journey/`: conteúdo, progressão e acesso; `src/types/index.ts`: tipos compartilhados.
- `src/lib/auth/`, `src/lib/db/`, `src/app/api/`: sessão, persistência e padrão de rotas.
- `src/lib/ranking/`, `src/lib/reviews/`, `src/app/elo/`, `src/components/elo/`, `src/app/leaderboard/`: RP, revisão e interfaces.
- `src/app/dashboard/page.tsx`, `src/components/profile/ProfileView.tsx`: pontos de entrada e estatísticas atualmente desabilitados.
- `supabase/migrations/20261104110106_competitive_ranking.sql`, `20261104115007_module_review_retention.sql`, `20261104131903_contested_module_records.sql`: regras centrais de RP, revisões e recordes. Ler as migrações posteriores também; não alterar migrações já aplicadas.
- `docs/EXERCICIOS.md`, `docs/RANKING.md`, `docs/MODULE_REVIEWS.md`, `docs/DIFFICULTY.md`, `docs/AI_CONTEXT.md`: detalhes adicionais. Documentos mais antigos, como `PROJECT_OVERVIEW.md`, `DATABASE.md` e `ROADMAP.md`, podem estar desatualizados. Há divergência documental sobre o estado remoto de uma migração; consulte o histórico real antes de qualquer deploy, sem presumir o estado.

## Formato da resposta desejada

1. Uma proposta recomendada e a experiência completa de uma partida, com exemplos concretos.
2. Alternativas e trade-offs, incluindo a forma de sincronização e impacto no RP.
3. Regras detalhadas, casos extremos, desenho técnico, segurança, testes e plano incremental.
4. Perguntas objetivas para o proprietário sobre decisões realmente abertas.
5. Um **prompt pronto para copiar e colar** para o agente implementador, incorporando o contexto necessário, as decisões que já puderem ser tomadas, os pontos que exigem confirmação, critérios de aceite, testes e proteção dos dados existentes. Não afirme que suas sugestões foram aprovadas. O implementador deve primeiro inspecionar o estado atual do repositório e cumprir `AGENTS.md`.
