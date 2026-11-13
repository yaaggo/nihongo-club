# Roadmap — NihongoClimb

Atualizado em 10/11/2026. O [plano de ação](PLANO_ACAO_2026-11-10.md) define a ordem; o [registro de implementação](IMPLEMENTACAO_2026-11-10.md) contém evidências e pendências. “Existe no código” não significa “publicado e validado em produção”.

> **Atualização (13/11/2026):** as 50 migrações de `supabase/migrations` constam no histórico do Supabase vinculado (conferido em 13/11/2026), incluindo as sete desta entrega. As frases sobre migrações ainda não aplicadas descrevem o estado de 10/11. A publicação do app, a troca da senha administrativa e os ensaios operacionais não foram conferidos nesta data.

## Produto atual

- Jornada de hiragana com 26 módulos disponíveis, 243 palavras com exemplos e 24 tipos de exercício.
- Desafio final com aprovação a partir de 90%; classificação de tempo exige 100%.
- RP, elos, recordes e revisões de memorização com suspensão/recuperação de pontos.
- Duelos Quiz, Karuta e KanaClimb, com coordenação e correção no servidor.
- Flashcards de palavras liberadas e quadros colaborativos, públicos por descoberta ou salvos por link.
- Perfil com banner/avatar, presença/tempo de estudo, professor/aluno e ferramentas de administração de conteúdo.

## Prioridade atual: estabilização

O pacote local implementa sessões revogáveis, proteção de autenticação, conclusão idempotente, revisão com reenvio, quadros privados/versionados e contratos competitivos sem verificadores locais. A CI e a instalação reproduzível fazem parte dessa entrega.

Para fechar a estabilização, ainda são necessários:

1. Provisionar a nova senha administrativa, configurar JWTs de quadro e publicar banco/app de forma coordenada.
2. Ensaiar Realtime com duas contas/dispositivos, expiração, mute/kick e rede interrompida.
3. Validar desktop/mobile, teclado, foco de diálogos, zoom 200% e navegadores de áudio distintos.
4. Publicar um catálogo durável de pronúncias, verificar interrupção de áudio no meio de partidas e definir sua recuperação.
5. Confirmar backups/retenção e restaurar Supabase + Storage em ambiente isolado; revisar o relatório de mídia órfã.
6. Medir consultas, taxa de falhas e p50/p95 em produção; revisar planos de consulta e gargalos com volume representativo.
7. Executar a CI hospedada, configurar proteção de branch e repetir a instalação em Supabase local/projeto de teste real.

Até esses critérios serem atendidos, a auditoria operacional permanece aberta. Não há promessa de compatibilidade entre clientes anteriores e esta entrega de segurança.

## Experimentos após estabilizar

| Ordem | Experimento | Primeiro resultado esperado |
|---|---|---|
| 1 | Sessão diária curta | Revisões vencidas/erros com duração ou quantidade escolhida pelo aluno |
| 2 | Painel de dificuldades | Confusões recorrentes e reforço sugerido com amostra mínima |
| 3 | Explicar aprovação, RP e revisões | Mensagens compreensíveis sobre 90%, 100%, suspensão e recuperação |
| 4 | Recordes de treino por conta | Evitar mistura no mesmo aparelho e decidir sincronização entre dispositivos |
| 5 | Katakana piloto | Um módulo completo com áudio, jornada, exercícios, RP e revisão linguística |
| 6 | Caligrafia assistida | Guia opcional de traços, sem bloqueio por reconhecimento frágil |
| 7 | Visão de professor | Turma/atividade e dificuldades agregadas, se a demanda for confirmada |

Katakana, Vocabulário, Gramática e Kanji são expansões pedagógicas, não duplicação automática de telas. Validar o piloto e a aprendizagem antes de ampliar todo o catálogo.
