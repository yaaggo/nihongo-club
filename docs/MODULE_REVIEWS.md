# Elo e revisões de memorização

A regra foi solicitada e esclarecida pelo usuário em 04/11/2026. Ela complementa o ranking existente e substitui a diretriz anterior de não implementar revisão nesta fase.

## Regra aprovada

- O agendamento só começa quando todas as atividades de um módulo foram concluídas e o bônus de conclusão foi registrado.
- O primeiro intervalo é de 24 horas, usando o relógio do servidor.
- No vencimento, ficam suspensos os **35 RP do desafio final**. Os pontos conquistados e o histórico educacional continuam registrados.
- A versão simplificada usa metade das questões do desafio final (mínimo de 10, limitado ao tamanho original), composição balanceada e nenhum cronômetro. Vogais tem 16 questões; Linha K, 20; Linha S, 24.
- Aprovação exige **pelo menos 80%**. O resultado é calculado no servidor; o navegador envia respostas, nunca RP ou percentuais.
- Reprovação suspende também os **20 RP do bônus de conclusão**, totalizando **55 RP**. A partir daí, só é permitido o teste completo, com o mesmo número de questões e progressão do desafio final original, exigindo **100%**.
- Falhar novamente não desconta outros 20 RP. Não há acúmulo ilimitado de penalidades.
- A aprovação recupera exatamente o que estava suspenso e soma 12h ao intervalo: 24h → 36h → 48h → 60h. O próximo vencimento parte da aprovação.
- Uma nova tentativa perfeita no desafio final original também recupera os pontos se tiver começado após o vencimento. Uma tentativa antiga não pode recuperar um ciclo novo. Repetir o desafio original antes do vencimento atualiza a última prática sem adicionar 12h ao intervalo.
- Os módulos seguintes continuam liberados: os guardas educacionais seguem usando conclusões e tentativas já registradas, sem consultar pontos suspensos.

## Interface e feedback

`ReviewRunner` usa `FocusScreen` desde a preparação até o resultado: apresenta a quantidade de questões e o percentual necessário antes de começar; no fim mostra acertos, precisão, RP recuperados ou o caminho de recuperação. A correção oficial continua no servidor. Escolhas, digitação e montagem mostram feedback antes de avançar; tabuleiros sinalizam o erro na primeira tentativa e mantêm essa tentativa para a avaliação, mesmo após corrigir os pares. No caça-palavras, uma seleção incorreta também toca o som de erro.

Os efeitos sonoros são preparados no primeiro gesto em `SfxUnlock`; `playSfx` não agenda efeitos enquanto o contexto está suspenso, impedindo que sons antigos se acumulem e toquem depois do primeiro clique. A reprodução automática antes de qualquer interação depende da política do navegador. O gesto inicial pode retomar o contexto e efeitos posteriores acompanham suas telas.

## Persistência e integridade

Migração: `supabase/migrations/20261104115007_module_review_retention.sql`. Aplicada no Supabase remoto em 04/11/2026. A regra está implementada e ativa.

`rp_module_reviews` guarda usuário/módulo, último sucesso, vencimento, intervalo, quantidade de aprovações, exigência de teste completo, recompensas originais e ciclo. `rp_review_attempts` armazena as questões privadas geradas no servidor, modo, ciclo, prazo de 2h e resultado final. As tentativas de revisão ficam separadas dos speedruns: não criam recordes de tempo nem novas recompensas fixas.

`rp_accounts.review_held` é separado de `fixed_locked`, que continua reservado para duelos futuros. As fórmulas são:

```
RP_FIXO_ATIVO = fixed_earned - fixed_locked - review_held
RP_BASE = RP_FIXO_ATIVO + competitive + records
RP_TOTAL = RP_BASE + global_bonus
```

`rp_events` registra cada suspensão e recuperação no componente `review`. Eventos por usuário, módulo e ciclo são únicos. Contas e histórico são atualizados na mesma transação, sob o advisory lock do ranking. O Top 3 é recalculado ao suspender ou recuperar RP; ele continua ordenado pela base, sem circularidade do bônus global.

Não há cron nem dependência paga. O vencimento é materializado por `refresh_due_reviews()` antes de consultas do ranking/Elo e de operações de revisão. Assim, a primeira consulta após o prazo atualiza todas as revisões vencidas e a classificação global. Uma tela de Elo aberta se atualiza no próximo vencimento e ao voltar à aba após esse prazo. Consultas diretas internas às tabelas não substituem as funções públicas do servidor.

Todas as tabelas novas têm RLS e acesso exclusivo de `service_role`. As funções usam `SECURITY INVOKER`, `search_path` vazio e execução revogada para `PUBLIC`, `anon` e `authenticated`. A autenticação continua baseada no cookie HTTP-only existente. O backend verifica usuário, módulo, prazo, quantidade e IDs das perguntas e calcula acertos contra as respostas privadas. Requisições repetidas devolvem o resultado já registrado sem restaurar pontos novamente.

O backfill agenda somente módulos realmente concluídos, considerando a última tentativa perfeita do seu desafio final. Nenhuma conclusão, tentativa ou desenho anterior é apagado. A quantidade de RP a suspender é obtida da configuração de atividades/bônus e armazenada no agendamento para não depender de mudanças futuras no orçamento.

## Interface

> **Atualização (09/11/2026):** a tela `/elo` foi removida. As revisões ficam em Aprender: selo de relógio com as horas no card do módulo concluído, bolinha vermelha em Aprender na barra superior enquanto houver revisão vencida e uma pergunta (revisão × entrar no módulo) ao clicar no card. O texto abaixo descreve a tela antiga e é histórico.

O menu superior possui **Elo**, em `/elo`. A página segue a referência fornecida: rank e progresso em destaque, resumo visual de RP, estatísticas, revisões e objetivos. Os nomes dos ranks aparecem em japonês/romaji, sem Bronze/Prata/Ouro/Platina/Diamante/Mestre nem badges N1–N5. As chaves internas e os caminhos dos assets são preservados.

O resumo separa RP fixo ativo, RP de posições (recordes + bônus Top 3) e RP competitivo reservado, além de mostrar fixo conquistado e temporariamente suspenso. Os duelos atuais não alteram RP e exibem vitórias reais persistidas; configuração e estado da migração estão em [DUELS.md](DUELS.md). “Recordes mantidos” conta os recordes ativos, não conquistas inventadas.

Em **Módulos concluídos**, o denominador considera **todos os módulos cadastrados em todas as etapas**, inclusive indisponíveis. Não usa apenas Hiragana, apenas módulos disponíveis ou os 120 módulos planejados. O numerador considera módulos efetivamente concluídos que ainda estão cadastrados.

A página inicial remove “Seus recordes” e os três cards antigos. A nova ordem é: classificação global (link `/leaderboard`), elo com RP (link `/elo`) e Duelos (acesso a `/duels` após concluir o primeiro módulo, bloqueado antes disso).

Conferência visual realizada em 1671×941 e 1366×768 (conteúdo atual com duas revisões visível na primeira tela), além de 390×844 sem rolagem horizontal. A prévia temporária usou apenas fixtures locais, não cadastrou jogadores no banco e foi removida do código.

## Arquivos

- `src/app/elo/`: página, estilos, carregamento, erro e acesso ao teste de revisão.
- `src/components/elo/`: apresentação baseada na referência, execução do teste e atualização no vencimento.
- `src/app/api/reviews/`: início autenticado e conclusão com validação no servidor.
- `src/lib/reviews/`: serviço, configuração e testes de persistência/autorização/correção.
- `src/components/elo/__tests__/page.test.tsx`: contagem de módulos entre etapas, pontos e navegação inicial.
- `src/components/leaderboard/`: apresentação em romaji e emblema pessoal ampliado; estilos básicos do emblema compartilhados com início e Elo.

## Limites atuais

Validação local: 237 testes passaram em 42 arquivos, incluindo migração real em PostgreSQL embutido, autorizações, adulteração de respostas, vencimento, aprovação em 80%, recuperação completa com 100%, duplicações, aumento dos intervalos e navegação da interface. O lint dos arquivos alterados passou sem erros.

O ambiente sem Supabase usa uma simulação em memória para desenvolvimento; a persistência transacional e o histórico auditável são fornecidos pelo banco. Uma reinicialização do desenvolvimento offline pode descartar revisões simuladas. A migração e as funções devem ser aplicadas antes de publicar as novas páginas em produção.

A revisão valida respostas e completude, sem afirmar que identifica interação humana ou impede automação. Os bônus competitivos cronometrados continuam desativados. Os duelos são descritos separadamente em [DUELS.md](DUELS.md); não introduzem transferências competitivas nem bloqueio de acesso educacional.
