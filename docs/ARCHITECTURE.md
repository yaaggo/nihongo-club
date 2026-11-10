# Arquitetura — NihongoClimb

Estado do código em 10/11/2026. Consulte [implementação](IMPLEMENTACAO_2026-11-10.md) para distinguir código validado localmente de implantação/ensaios pendentes.

## Componentes e limites

Next.js 16.4.3 App Router, React 19.3.0, TypeScript estrito e Tailwind 4. A interface é em português, com `QuestionStage` compartilhado para exercícios. O conteúdo é um catálogo carregado pelo servidor em `src/lib/content`, ampliado por migrações: 26 módulos disponíveis de hiragana, 243 palavras e três modos de duelo. Katakana e outras etapas ainda são expansão planejada.

```mermaid
flowchart LR
  UI[Interface React] -->|cookie HttpOnly| API[Route Handlers Next.js]
  API -->|service role| DB[(PostgreSQL privado)]
  API --> Storage[Storage: perfil e revisões de quadro]
  API -->|JWT de sala e sessão| UI
  UI -->|canais privados por remetente| RT[Supabase Realtime]
  RT -->|políticas de autorização| DB
```

O navegador não recebe service role nem segredo de assinatura. Todas as leituras privadas passam pelo servidor e sua autorização. RLS sozinha não representa o login próprio: não há correspondência automática entre cookie do app e Supabase Auth. A chave pública lê apenas conteúdo publicado e participa de canais autorizados por JWT curto.

## Organização

| Diretório | Responsabilidade |
|---|---|
| `src/app/api` | Autenticação, validação e contratos HTTP |
| `src/lib/auth` | Cookies v2, sessões revogáveis, scrypt assíncrono, limites compartilhados |
| `src/lib/http` | Origem, Content-Type, parse e limite real de corpo transmitido |
| `src/lib/content` | Catálogo pedagógico e repositório de conteúdo |
| `src/lib/journey` | Configuração, desbloqueio, etapas e snapshot de progresso |
| `src/lib/exercises` | Geração, correção, sessões ativas e recibos de conclusão |
| `src/lib/ranking`, `src/lib/reviews` | RP, recordes, suspensão e recuperação |
| `src/lib/duels` | Coordenador versionado e regras de Quiz, Karuta e KanaClimb |
| `src/lib/boards` | Presença, moderação, validação de mensagens, canais e revisões |
| `src/lib/flashcards` | Seleção de palavras, correção e fila de revisão |
| `src/lib/profile` | Estatísticas, presença e processamento de mídia |
| `src/lib/db` | Acesso ao banco e fallback demonstrativo em memória |
| `src/lib/observability.ts` | Diagnóstico por operação sem payloads pessoais |
| `supabase/migrations` | Histórico SQL; usar CLI instalada para criar migrações |

## Identidade

`users.username_normalized` é único e usa igualdade literal, inclusive underscores. Conta e perfil são criados na mesma transação. Senhas possuem limites compartilhados entre formulários/rotas; hashing e conferência scrypt são assíncronos, com concorrência e fila limitadas. Limites de tentativa usam buckets atômicos no PostgreSQL e chaves HMAC; IP só é confiável quando fornecido pela infraestrutura reconhecida.

O cookie assinado tem identificador de sessão v2, criação e expiração. A requisição consulta a sessão revogável e o perfil atual. Trocar senha faz CAS do hash, revoga sessões e abre outra para o dispositivo atual. Logout revoga o identificador atual; sair de todos os dispositivos revoga todos. Uma falha de consulta não vira sessão válida nem logout aparente: operações atualizadas apresentam erro temporário.

A administração continua identificada pelos nomes reservados `admin`/`adm`; os cargos de professor/aluno são campos do perfil. Provisionamento usa terminal com entrada oculta, sem senha administrativa fixa funcional em produção após as novas migrações.

## Exercícios, revisão e competição

Perguntas completas e respostas aceitas ficam no servidor. O serializer competitivo usa allowlist e remove hashes, pares verificadores e gabarito selado. Alunos em exercícios com resultado oficial enviam cada resposta antes do feedback; o servidor registra a escolha de forma ordenada e idempotente. Desafios/Modo Tempo também aguardam correção do servidor. Treinos e laboratório podem manter verificadores para feedback local, sem prometer proteção contra automação.

Conclusão oficial usa lock da sessão, registra resultado/etapa e grava recibo antes de excluir a sessão. Reenvios retornam o mesmo resultado, inclusive após perda da resposta. Apresentação de recompensa e ranking não devem apagar uma conclusão confirmada. A duração oficial parte dos horários do servidor; o contador visual é auxiliar.

Flashcards usam uma chave UUID por revisão. A fila persiste cada item separadamente no localStorage da conta, reenvia após reconexão e remove só após confirmação HTTP. O servidor valida palavra liberada e resposta efetiva, sem confiar no booleano de acerto do cliente. O recibo evita contabilização dupla. O localStorage é uma fila deste aparelho: bloqueio de armazenamento ou limpar dados do navegador limita sua durabilidade.

## Duelo

Um coordenador PostgreSQL com versão serializa transições, matchmaking e posse de aba. Os modos são Quiz (HP), Karuta (leitura/cartas e desempate) e KanaClimb (digitação). Polling HTTP é autoritativo; Realtime de duelo é um sinal para acelerar atualização. Duas telas não elegem o vencedor por mensagens entre si.

Karuta pré-carrega todas as pronúncias possíveis e pede testar/confirmar áudio antes de enviar `ready`. O texto da leitura chega pouco antes do instante marcado pelo servidor. Fonte externa de áudio, vozes e latência ainda impõem limites; a auditoria de dois navegadores/dispositivos continua necessária.

## Quadros

Os canais privados têm nome `board:SALA:VERSAO_DE_ACESSO:REMETENTE`. O JWT vincula sala, usuário, sessão e versão; INSERT só permite o próprio remetente, SELECT exige participação ativa e sessão vigente. O recebimento valida estrutura e substitui campos de identidade pelos do remetente do canal. Uma pessoa não consegue se passar pelo dono para moderar. Mute/kick alteram atomicamente a versão de acesso; o cliente renova membros e canais periodicamente.

Há limite de participantes garantido por lock na entrada. Quadros salvos possuem versão monotônica, arquivo gzip imutável por UUID e metadados no banco. `If-Match` detecta gravação atrasada; `Idempotency-Key` permite recuperar um save confirmado. As últimas dez versões são recuperáveis pelo dono. Storage e banco não compartilham transação: uploads sem metadados podem virar órfãos; o relatório de manutenção é somente leitura.

## Consultas e operação

Snapshots de jornada agrupam leituras de configurações, progresso, recordes e finais aprovados por operação, reutilizados em desbloqueio de duelo, flashcards e perfil. Rankings de duelo/estudo recebem agregados do PostgreSQL em vez do histórico completo. Leituras que precisam de todos os perfis ou registros usam páginas determinísticas, evitando o corte em 1.000 linhas. O painel administrativo ainda transfere histórico completo paginado e pode precisar de agregação/limite próprio com crescimento real.

`APP_METRICS=1` mede operações críticas, número de chamadas ao banco e duração, sem registrar payloads. Não existe ainda baseline de p95 em produção. Manutenção limitada remove sessões expiradas; mídia e backups exigem operação explícita.

A suíte oficial inclui somente `src/**/*.test.{ts,tsx}`. Há testes DOM, regras puras e PostgreSQL PGlite, inclusive replay completo de migrações, concorrência/idempotência e dump/restauração sintética. A CI roda lint sem avisos, tipos, testes e build. Ensaios reais de Realtime, mobile, zoom, navegadores e restauração de Storage complementam a suíte.

Detalhes de implantação, limitações e configuração ficam em [DEPLOYMENT.md](DEPLOYMENT.md). A auditoria original é um retrato anterior às correções e permanece em [AUDITORIA_2026-11-10.md](AUDITORIA_2026-11-10.md).
