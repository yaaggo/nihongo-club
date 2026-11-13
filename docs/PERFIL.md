# Perfil e conta

Senha, tempo de estudo e cargo de professor. Autenticação e sessões estão em [ARCHITECTURE.md](ARCHITECTURE.md#identidade).

## Trocar senha

- **Trocar senha**: Editar perfil → Senha; `POST /api/profile/password` (`currentPassword`, `newPassword`, `confirmPassword`), exige a senha atual, mínimo de 6 caracteres, nova diferente da atual, origem igual, limite de 5 erros por 10 min por conta (memória do processo). Não encerra outras sessões (o cookie é um token assinado sem estado no servidor).

## Tempo de estudo (06/11/2026)

- Mostrado em Perfil → Status geral ("Horas de estudo", total; no title, "Hoje"). Tabelas privadas `profile_study_days` (segundos por dia, fuso America/Bahia) e `profile_study_cursor` (último envio); funções `record_study_time` e `get_study_seconds` (migração `20261106150000_study_time.sql`, aditiva, **ainda não aplicada**; sem ela o perfil mostra 0 e a presença segue funcionando).
- Medição leve: `components/profile/PresenceHeartbeat.tsx` (montado UMA vez no `layout.tsx`, sobrevive à navegação; não fica mais no Navbar) usa `StudyClock` (`lib/profile/study.ts`): só carimbos de tempo, conta com a aba visível e gesto nos últimos 90 s. Uma requisição por minuto (`POST /api/profile/presence`, `{ seconds }`) que também renova a presença; ao esconder a aba/fechar a página manda um envio final por `sendBeacon` (`presence:false`). Não roda em `/`, `/login`, `/register` e para após um 401 até trocar de página.
- O servidor nunca confia no número: `creditedSeconds` (espelhado na função SQL) limita cada envio a 125 s e ao tempo real desde o envio anterior (+2 s); o primeiro vale no máximo 60 s. Testes: `profile/__tests__/study.test.ts`, `study-persistence.test.ts` (PGlite), `components/profile/__tests__/presence-heartbeat.test.tsx`.

## Cargo de professor (06/11/2026)

- **Dois cargos**: `student` (padrão) e `teacher` (professor), em `profiles.role` (migração `20261106230000_teacher_role.sql`). O cadastro sempre cria alunos; só o administrador muda o cargo (painel admin → **Cargos**, `RolesView`, `GET/POST /api/admin/roles`). A conta administrativa não tem cargo (é por nome, `isAdministrator`).
- **Professor não participa de nenhuma classificação**: fica fora do ranking global (`view_global_ranking`), dos rankings de exercícios e desafios (`view_exercise_leaderboard`, `view_stage_challenge_leaderboard`, também usados pelo ranking do módulo), do RP (`sync_module_rp` não concede), do bônus do Top 3 (`refresh_global_rp`), dos recordes (`claim_rp_record`, `rp_record_participant_count`) e dos duelos (`canDuel` falso, `duelRequest` 403). A migração reescreve essas funções trocando só o filtro de nome pelo filtro de nome + cargo (e falha se não achar o trecho). **Ao criar qualquer nova consulta de ranking, filtre por `p.role = 'student'` além dos nomes admin.**
- Professor usa o site normalmente (aprende, vê os rankings), mas o perfil mostra o selo "Professor" no lugar do elo e esconde os cartões de elo e ranking. Mudar o cargo vale na hora: `setAccountRole` recalcula o ranking global (quem vira professor perde o bônus do Top 3; ao voltar a aluno o histórico reaparece). Helpers: `lib/auth/roles.ts` (`isTeacher`, `competesInLeaderboards`); `SessionUser.role` vem de `getCurrentUser`.
- Antes de a migração ser aplicada, `role` não existe no banco e todos contam como aluno (nada quebra).
