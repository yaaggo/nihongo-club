# Execução do plano — 10/11/2026

Implementação autorizada pelo usuário após a [auditoria](AUDITORIA_2026-11-10.md), seguindo as dependências do [plano](PLANO_ACAO_2026-11-10.md). A entrega está no workspace para revisão; não houve commit, push, aplicação de migrações nem deploy.

**A credencial administrativa em produção ainda não foi trocada.** A contenção operacional e a publicação coordenada são a próxima prioridade. O código para desabilitar a senha padrão e provisionar outra com revogação de sessões está preparado, mas só terá efeito após aplicar as migrações e publicar o app. Não considerar a auditoria operacional encerrada.

> **Atualização (13/11/2026):** as 50 migrações de `supabase/migrations` constam no histórico do Supabase vinculado (conferido em 13/11/2026), incluindo as sete desta entrega. As frases sobre migrações ainda não aplicadas descrevem o estado de 10/11. A publicação do app, a troca da senha administrativa e os ensaios operacionais não foram conferidos nesta data.

## Estado por ticket

| Ticket | Entrega local | O que falta para o aceite completo |
|---|---|---|
| T01 | Migração desabilita somente o hash padrão conhecido; CLI de senha administrativa com prompt oculto; cookies antigos rejeitados pelo app novo | Definir senha real, revisar acessos e publicar; nenhum segredo novo foi criado ou exposto nesta sessão |
| T02 | Erro de lint corrigido, avisos removidos ou justificados, variáveis/importações limpas, imagens admin com dimensões | Concluído localmente |
| T03 | Validadores compartilhados para senha 6–256, confirmação, username e displayName; labels e erros consistentes | Concluído localmente; smoke HTTP com senha de 256 caracteres passou |
| T04 | Sessões v2 revogáveis, CAS de troca de senha, logout de sessão e de todos os dispositivos | Aplicar banco e publicar; cenários locais/SQL passaram |
| T05 | Buckets atômicos compartilhados, Retry-After, scrypt assíncrono com concorrência/fila limitadas | Validar duas instâncias hospedadas e origem/IP da infraestrutura real |
| T06 | Username normalizado único, igualdade literal e RPC transacional de conta/perfil | Aplicar migração; preflight remoto não encontrou conflitos normalizados |
| T07 | Origem, formato e bytes reais limitados em auth, senha, resultado/resposta, revisão, criação/moderação/presença/save de quadro e mídia de perfil; parse inválido retorna 400 | Expandir gradualmente o helper para APIs administrativas/legadas ainda fora desse conjunto |
| T08 | Lock, recibo idempotente, etapa/conclusão atômicas e reenvio da mesma tentativa; relógio registra chegada do corpo completo e não antecede a última resposta confirmada | Aplicar banco; validar RP com conta real após publicação |
| T09 | CI Node 22 com lint sem avisos, tipos, suíte oficial e build; scratch excluído; instalação pelo lock; dependência de lint vulnerável corrigida | Executar CI hospedada, torná-la obrigatória e separar projetos de testes puros/DOM quando ajustar sua infraestrutura |
| T10 | JWT curto ligado à sessão/sala/versão, canais privados por remetente, identidade recebida validada e epoch em mute/kick | Configurar segredo aceito, bloquear canais públicos e ensaiar Realtime real em dois dispositivos |
| T11 | Entrada/moderação por lock; save CAS com UUID e arquivos imutáveis; dez versões e restauração pelo dono; conflito explícito e proteção de saída | Ensaiar latência/reconexão e commits concorrentes no Supabase real |
| T12 | Serializer competitivo sem hashes/gabarito, feedback após resposta registrada; treino/laboratório preservados | Medir efeito da latência nos rankings e validar experiência real; não constitui proteção completa contra bots |
| T13 | Fila por conta/item em localStorage, retry após reconexão, UUID deduplicado, erro visível e correção da palavra liberada no servidor | Ensaiar offline/reload/troca de conta no navegador e aplicar a migração |
| T14 | Privilégios públicos removidos de credenciais, perfis, tentativas, progresso, desenhos e views privadas; conteúdo publicado continua legível | Repetir verificação com chave pública no projeto de teste e depois da publicação |
| T15 | Login/cadastro com labels e associação de erros; caça-palavras por teclado; novo histórico com diálogo nativo | Auditoria visual mobile/desktop/zoom 200%, leitor de tela e foco dos demais diálogos |
| T16 | Karuta só envia ready após preparar pronúncias e confirmar amostra; retry de erro; arquivo HTTPS de gravações configurável | Produzir/hospedar gravações licenciadas, testar navegadores/rede lenta e recuperação de falha durante partida |
| T17 | Limpeza SQL em lotes, agendamento condicional de Cron, relatório de mídia somente leitura e dump/restauração PGlite sintética | Configurar backups reais e retenção; restaurar Supabase + Storage; revisar órfãos; observar execução de limpeza |
| T18 | Progresso agrupado em duelo/flashcards/perfil; agregados SQL para rankings; leitura paginada de contas/histórico; logs de operações sem payload | Habilitar métricas, medir baseline/p95 e reduzir o histórico completo do painel admin se o volume justificar |
| T19 | Sete índices de FKs sem cobertura sugeridos pelos advisors; nenhum índice foi removido | Medir planos/custo de escrita com volume representativo e conferir configuração de Storage no projeto real |
| T20 | README, arquitetura, banco, publicação e roadmap atualizados; correção do seed para replay limpo e guias de recuperação | Repetir instalação com a plataforma Supabase real e fechar os ensaios operacionais acima |

Os experimentos de produto da seção 6 do plano permanecem após a estabilização. Nenhuma expansão automática de Katakana ou de outros conteúdos foi iniciada antes desses critérios.

## Verificação

- Instalação limpa de dependências com `npm ci`: passou; `npm audit` reportou zero vulnerabilidades.
- Lint com `--max-warnings=0`: passou. TypeScript: passou. Build de produção Next 16.4.3: passou.
- Última suíte completa: **181 arquivos, 1.062 testes passando, zero falhas** (286,61 s). Depois dela, foi acrescentado e aprovado um cenário SQL de respostas competitivas; a execução dirigida final de quatro arquivos passou nos dez cenários, incluindo os seis de replay/segurança/recuperação do banco. Os cenários de autenticação, idempotência, permissões, conflito/restauração e áudio possuem testes dirigidos adicionais.
- A suíte ainda emite avisos React `act(...)` em testes de componentes; não são avisos de lint nem falhas de asserção. Seu ajuste fica como manutenção dos testes.
- Todas as 47 migrações reproduzidas em PostgreSQL embutido: conteúdo final preservado, bloqueio de leitura privada e conta administrativa padrão desabilitada.
- Dump/restauração dessa base sintética preservou módulos, resultados e permissões. Isso não é um ensaio de backup do Supabase hospedado nem inclui arquivos reais.
- Rankings SQL conferidos com 1.001 partidas, sem transferência de todo o histórico ao app. Paginação conferida com 1.001 contas simuladas.
- HTTP no build local sem Supabase: cadastro/senha de 256 caracteres, login normalizado literal, flags Secure/HttpOnly/SameSite, revogação de duas sessões ao trocar senha, cookie copiado após logout, logout de todos, JSON inválido 400 e origem externa 403 passaram.
- HTTP de quadro descartável em memória: save, reenvio do mesmo UUID, conflito 409, histórico e restauração para nova versão passaram. Diagnósticos estruturados emitiram status e duração sem conteúdo do quadro.
- Último preflight remoto somente leitura: 40 migrações instaladas, nenhum conflito de username normalizado, tabelas novas de sessão/revisão ausentes. Confirma que este pacote ainda não foi implantado.
- O navegador integrado não conectou ao app durante a auditoria. Não há confirmação visual nova nem ensaio real de áudio, mobile ou dois dispositivos. As capturas antigas não foram usadas como evidência atual.

## Migrações preparadas

Criadas pela CLI instalada; sem aplicação remota:

1. `20261110184812_auth_security_foundation.sql`
2. `20261110185721_exercise_completion_receipts.sql`
3. `20261110190241_privacy_and_maintenance.sql`
4. `20261110190352_flashcard_review_receipts.sql`
5. `20261110191307_board_security_and_revisions.sql`
6. `20261110192825_competitive_exercise_answers.sql`
7. `20261110193931_ranking_aggregates.sql`

O replay limpo também identificou um defeito anterior: a migração histórica de seed administrativo referenciava exercícios criados somente no seed posterior. Os pré-requisitos mínimos de `seed.sql` foram antecipados com `ON CONFLICT DO NOTHING` em `20261102192000_seed_admin_user.sql`. Bancos já migrados não devem reaplicá-la. O novo bloqueio da credencial padrão fica na migração de segurança, que será aplicada normalmente nesses bancos.

## Decisões e limites

- Mantido o login próprio para preservar contas/progresso. Migrar identidades para outro provedor exigiria outra entrega; JWTs de sala têm privilégio mínimo e validade de 60 segundos.
- Realtime privado precisa de configuração de plataforma. A mudança de epoch leva os clientes normais para canais novos na atualização seguinte, aproximadamente a cada cinco segundos. Claims de autorização e políticas SQL foram testados isoladamente; esse comportamento ainda não foi comprovado no serviço real.
- O quadro detecta save atrasado em vez de mesclar silenciosamente duas versões. A interface orienta exportar a cópia local. Storage e banco não são uma transação única: uploads abandonados podem virar órfãos, tratados inicialmente por relatório/revisão.
- Conclusão oficial e RP dependem de transações do banco; o resumo visual é opcional. Um retry preserva o resultado registrado mesmo quando ranking/apresentação falham.
- Flashcards offline dependem de armazenamento local disponível. Não há promessa de recuperação após limpar dados do navegador. O servidor valida a resposta efetiva, mas repetição artificial por um usuário continua possível.
- Conteúdo visível permite automação mesmo sem verificadores locais. Remover hashes não torna um jogo à prova de bots. Partidas competitivas passam a incluir a ida ao servidor em cada feedback, com efeito a medir na experiência/latência.
- `APP_METRICS` inicia desativado. Há observabilidade dos caminhos críticos, sem baseline real de p95 e sem indicadores pedagógicos completos.
- Índices novos cobrem FKs de participantes de quadro, módulos/RP, boards/candidates/records e estatística por palavra. São candidatos fundamentados em integridade e recomendações do banco, sem alegação de ganho medido em produção.
- A correção de dependência usa override restrito de `minimatch` 11.0.1 em `@typescript-eslint/typescript-estree`, mantendo Next/ESLint alinhados. [Advisory oficial](https://github.com/advisories/GHSA-g3hv-75wg-m249). A futura atualização de ESLint 9, já marcado como descontinuado pelo pacote, deve acompanhar a compatibilidade de `eslint-config-next`.

## Próxima sequência de publicação

Seguir [DEPLOYMENT.md](DEPLOYMENT.md): cópia recuperável de banco/arquivos → segredo de JWT e Realtime privado em teste → sete migrações e nova senha administrativa → ensaio de dois usuários → janela coordenada de produção → validação com chave pública e monitoramento. O operador define a senha diretamente no prompt oculto; não enviar senha ou service role no chat.

Esta entrega não habilitou custos externos, não enviou mensagens a terceiros, não apagou mídia e não mudou dados/credenciais de produção.
