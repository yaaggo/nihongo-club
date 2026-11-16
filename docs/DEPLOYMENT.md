# Publicação e operação — NihongoClimb

Guia atualizado em 10/11/2026. O código usa login próprio; as contas de `public.users` não são usuários do Supabase Auth. A CI verifica qualidade e não aplica migrações nem publica alterações no banco.

## Commits locais

Ao concluir e verificar uma alteração, crie pelo menos um commit local, mesmo sem publicação. Inclua somente as mudanças da tarefa para que ela possa ser revertida de forma independente.

## Ambiente

Use Node.js 22, `npm ci` e as variáveis de `.env.example`. No desenvolvimento sem Supabase, os dados ficam em memória e somem ao reiniciar. Esse modo não valida Realtime privado nem armazenamento remoto.

| Variável | Uso |
|---|---|
| `NEXT_PUBLIC_APP_URL` | Origem pública do app |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Realtime no navegador; não concede acesso às tabelas privadas |
| `SUPABASE_SERVICE_ROLE_KEY` | Acesso exclusivo do servidor às tabelas e arquivos privados |
| `SUPABASE_JWT_SECRET` | Segredo HS256 aceito pelo projeto para JWTs de salas privadas; não é a service role key |
| `AUTH_SECRET` | Segredo aleatório de pelo menos 32 caracteres para cookies e chaves de limites |
| `SESSION_MAX_AGE` | Duração positiva de até 2.592.000 segundos; padrão 30 dias |
| `APP_METRICS` | `1` ativa logs estruturados de operações sensíveis |
| `NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL` | Opcional: pasta HTTPS pública com as pronúncias pré-geradas (Azure, voz Nanami). O navegador toca direto dela. Geração em [AUDIO.md](AUDIO.md#acervo-pré-gerado-azure-16112026) |
| `LOCAL_ADMIN_PASSWORD` | Opcional, só no desenvolvimento em memória (sem Supabase e fora de produção): senha da conta de teste `adm` (12+ caracteres), para conferir telas com o cargo de administrador. Fica no `.env.local` |

Nunca prefixar segredos com `NEXT_PUBLIC_`, colocá-los no Git ou fornecê-los como argumentos de senha. Cadastre-os no ambiente da hospedagem ou em `.env.local` ignorado pelo Git.

## Instalação do banco

Vincule o projeto correto e revise as migrações pendentes:

```sh
npx supabase login
npx supabase link --project-ref SEU_PROJECT_REF
npm run db:push:dry
```

`db push` aplica migrações; não executa `supabase/seed.sql` automaticamente. O reset local com Docker executa migrações e depois o seed configurado. As migrações contêm o conteúdo necessário para uma instalação remota nova.

A instalação foi ensaiada reproduzindo todas as migrações em PostgreSQL embutido (PGlite), com schemas de plataforma simulados. Isso não substitui `supabase db reset` em um projeto de teste com Storage, Realtime e Cron reais.

## Entrega de segurança de 10/11/2026

Esta entrega altera login, sessão, contratos de resposta e canais de quadros. Planejar uma janela curta de manutenção, com cópia recuperável do banco **e dos arquivos**. Não misturar clientes antigos e servidor novo durante a transição.

1. Exportar o banco e os buckets com os procedimentos da seção de recuperação. Confirmar o destino e a possibilidade de restaurar a cópia.
2. Configurar os segredos no ambiente de teste/hospedagem, especialmente `SUPABASE_JWT_SECRET`. Confirmar que esse segredo é aceito pelo Realtime do projeto. Um projeto que não aceite HS256 precisa de adaptação de assinatura antes da publicação.
3. Em um projeto de teste, aplicar as sete migrações `20261110*`: `auth_security_foundation`, `exercise_completion_receipts`, `privacy_and_maintenance`, `flashcard_review_receipts`, `board_security_and_revisions`, `competitive_exercise_answers`, `ranking_aggregates`.
4. No Supabase Realtime, desativar **Allow public access**. Os quadros novos usam `private: true` e políticas em `realtime.messages`. Os sinais públicos antigos de duelos deixam de funcionar; o polling HTTP continua sendo a fonte autoritativa. Testar os três modos nessa configuração.
5. Executar os cenários com duas contas/dispositivos: entrar/sair, mudar senha, mute/kick, conflito e restauração do quadro, revisão pendente e reenviar conclusão. Validar áudio em navegador sem voz japonesa.
6. Na janela de produção, revisar `npm run db:push:dry`, aplicar `npm run db:push`, definir a senha administrativa em terminal e publicar a mesma revisão do servidor e cliente. Não publicar apenas uma parte dessa entrega.

```sh
npm run admin:password -- admin
```

A migração desabilita somente o hash administrativo padrão conhecido, preservando conta, progresso e resultados. O comando solicita uma nova senha de 12–256 caracteres em prompt oculto e revoga as sessões dessa conta. Cookies antigos (sem identificador de sessão v2) serão rejeitados pelo aplicativo atualizado: todas as pessoas devem entrar novamente. Trocar a senha no app passa a encerrar as demais sessões.

A fonte da migração histórica `20261102192000_seed_admin_user.sql` recebeu seus pré-requisitos de conteúdo com `ON CONFLICT DO NOTHING`, pois a reprodução limpa encontrava referências a exercícios ainda não criados. Não reaplicar essa migração em bancos que já a registraram; as novas migrações fazem a atualização desses bancos.

## Storage e quadros

As migrações criam `profile-media` público (WebP, até 512 KiB) e `board-content` privado (gzip, até 4 MiB). `avatars` é o bucket legado configurável. As rotas atuais de avatar/banner reencodam a imagem para `profile-media`.

Quadros salvos usam arquivos imutáveis `BOARD_ID/revisions/REVISION_ID.json.gz`, metadados versionados e as últimas dez revisões recuperáveis pelo dono. O arquivo legado `BOARD_ID.json.gz` permanece até sair da retenção. Nunca tornar `board-content` público. Um conflito 409 exige exportar a cópia local e reabrir a versão atual.

Os JWTs de quadros expiram em 60 segundos e incluem usuário, sessão, sala e versão de acesso. A conexão renova autenticação e membros; uma moderação muda o nome dos canais. Clientes normais migram na próxima atualização (até cerca de cinco segundos). Validar esse comportamento no serviço real antes de considerar a revogação operacional comprovada.

## Áudio

Sem `NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL`, o fallback legado usa o endpoint de voz do Google Translate e continua sujeito a indisponibilidade. Para substituir essa dependência, hospedar pronúncias próprias/licenciadas: o nome de cada MP3 é o SHA-256 em hexadecimal do texto após `normalizeTtsText`, seguido de `.mp3`. O navegador toca `BASE_URL/HASH.mp3` direto e a rota consulta o mesmo arquivo antes do Google; manter o catálogo completo e versionar o caminho-base ao trocar gravações.

Não houve produção nem publicação de um catálogo de gravações nesta entrega. O Karuta agora pré-carrega as leituras possíveis e exige testar/ouvir a amostra antes de enviar `ready`. Falhas de preparação oferecem retry; a preparação pode durar até um minuto. Interrupção de áudio no meio de uma partida ainda precisa do ensaio em dois navegadores e de uma política de recuperação de partida.

## Qualidade e observabilidade

```sh
npm ci
npm run lint -- --max-warnings=0
npm run typecheck
npm test -- --maxWorkers=2
npm run build
```

O workflow `.github/workflows/quality.yml` roda esses comandos no Node 22/Linux em PR e push para main. Configurar `Quality / check` como obrigatório na proteção da branch depois da primeira execução hospedada.

Com `APP_METRICS=1`, operações de conclusão/resposta, revisão de flashcard, leitura/save de quadro e comando de duelo emitem `app.operation`: operação, status, duração, quantidade/tempo de chamadas ao banco e erros. Não incluem URL da consulta, cookie, senha, identificador de pessoa, resposta ou desenho. Agregar p50/p95 e taxa de erro nos logs da hospedagem antes/depois do deploy, com janela e volume comparáveis. Tempo de banco é soma das chamadas e pode exceder a duração total quando há paralelismo. Esses logs não são métricas de aprendizagem e não cobrem todas as telas.

## Manutenção e recuperação

A função `run_app_maintenance(1000)` remove lotes limitados de sessões expiradas e limites antigos. A migração `20261112175534_expire_unfinished_exercise_attempts.sql` acrescenta um lote de tentativas de exercício iniciadas há mais de um dia, ainda em andamento e com placar zerado. A remoção exige que não haja sessão ativa, recibo de conclusão ou vínculo com recordes. O retorno inclui o contador `unfinishedExerciseAttempts`. Onde `pg_cron` está disponível, a migração habilita a extensão e cadastra a tarefa `nihongoclimb-maintenance` a cada 30 minutos se ela ainda não existir. A função também pode ser executada manualmente com a credencial de serviço:

```sql
select public.run_app_maintenance(1000);
```

Inspecionar os contadores retornados e `cron.job_run_details`, quando disponível. O tamanho de tabelas e a necessidade de retenção de recibos devem ser acompanhados; ainda não há exclusão automática desses recibos.

```sh
npm run storage:report
```

Esse comando só lê metadados e grava `reports/storage-*.json` local, ignorado pelo Git. Lista arquivos sem referência atual conhecidos há mais de 30 dias em `profile-media`, `avatars` e `board-content`. São candidatos para revisão, não uma autorização para apagar: conferir URLs externas/CDN, exportações, uploads em andamento e referências fora das tabelas consultadas. O script não elimina arquivos.

Para backup, usar exportação lógica com a CLI/pg_dump de um ambiente autorizado e cópia separada dos objetos de Storage. Criptografar e restringir as cópias: o banco contém hashes e dados pessoais. Política inicial proposta para aprovação operacional: uma cópia diária, sete diárias e quatro semanais, mais uma antes de migrações. A disponibilidade de backups gerenciados depende da configuração/plano do projeto; não presumir que estejam ativos.

Ensaio necessário no ambiente de teste: restaurar dump em banco vazio e arquivos em buckets privados correspondentes; comparar quantidades, constraints, políticas, revisão de quadro, conclusão/RP e login; comprovar acesso negado com chave pública. Registrar tempo e data do ensaio. A suíte faz dump/restauração do banco PGlite com dados sintéticos; backup e restauração do Supabase real/Storage continuam pendentes.

Rollback: conservar a cópia anterior e restaurar em ambiente controlado. Não remover às pressas colunas, recibos ou funções para voltar o código antigo: o cliente antigo usa contratos diferentes e quadros públicos. Se a entrega falhar, manter manutenção até recompor um par consistente de banco/aplicação/configuração.
