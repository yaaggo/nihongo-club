# Plano de ação — NihongoClimb

Base: [auditoria de 10/11/2026](AUDITORIA_2026-11-10.md), commit `b235ed6`. A auditoria original não alterou código nem produção. A execução local deste backlog começou após a autorização do usuário; o estado por ticket, testes e pendências estão em [IMPLEMENTACAO_2026-11-10.md](IMPLEMENTACAO_2026-11-10.md). As novas migrações ainda não foram aplicadas em produção.

## 1. Ordem de execução

Tratar primeiro acesso administrativo e autenticação, depois integridade de resultados e dados colaborativos. A expansão de conteúdo deve começar com um piloto após os critérios de estabilização serem atendidos. Com 10 contas atuais, otimizar pontos comprovados antes de introduzir serviços ou reescrever a arquitetura.

Esforço é estimativa de trabalho efetivo para uma pessoa que conhece a base, incluindo testes dirigidos; não é prazo prometido. Integração com hospedagem, decisões de autenticação Realtime e eventuais incidentes podem alterar os intervalos. Trabalhar em tickets pequenos, com uma condição de aceite demonstrável por entrega.

## 2. Etapa imediata — acesso e qualidade da próxima entrega

| Ticket | Entrega | Achados | Esforço estimado | Aceite |
|---|---|---|---|---|
| T01 | Trocar credencial administrativa; encerrar sessões antigas; revisar acessos; provisionar sem senha fixa | A01, A03 | 0,5–1 dia para contenção; revogação permanente em T04 | Credencial anterior e tokens anteriores não acessam admin |
| T02 | Corrigir erro de lint e classificar os 30 avisos | A08 | 0,5–1 dia | Lint passa; avisos com ação ou justificativa explícita |
| T03 | Unificar limites/tipos de senha, confirmação e displayName; mensagens consistentes | A04, A11 | 0,5–1 dia | Cadastro não aceita senha que login recusa; payload inválido retorna 400 |

**Dependência:** T01 precisa tratar revogação, pois trocar apenas a senha mantém sessões existentes. Pode haver contenção por rotação do segredo global, com saída de todas as contas, enquanto T04 é implementado. Não é necessário esperar uma refatoração geral para corrigir T01–T03.

## 3. Primeira estabilização — autenticação, APIs e resultado confiável

| Ticket | Entrega | Achados | Esforço estimado | Aceite |
|---|---|---|---|---|
| T04 | Versão de autenticação ou sessões revogáveis; troca de senha e saída de dispositivos | A03 | 2–3 dias | Sessão B perde acesso após troca na sessão A; cenário automatizado |
| T05 | Limites compartilhados para login/cadastro; hashing assíncrono e concorrência limitada | A02 | 1–3 dias | Duas instâncias compartilham limite; respostas 429 e recuperação previsíveis |
| T06 | Username por igualdade normalizada; criação atômica de usuário/perfil | A10 | 1–2 dias | Underscore literal funciona; cadastro concorrente não gera órfão |
| T07 | Validador comum de origem/formato/tamanho e erros; aplicar inicialmente às rotas sensíveis | A11 | 2–3 dias | Corpos grandes sem Content-Length são rejeitados; erros de parse são 400 |
| T08 | Finalização idempotente de exercício; resultado recuperável após perda de resposta | A07 | 2–4 dias | Reenvio retorna mesmo resultado e RP; falha de ranking não perde conclusão |
| T09 | CI com lint, tipos, suíte oficial e build; separar testes puros/DOM; revisar dependências de lint | A08 | 1–2 dias | Pipeline isolado passa e bloqueia regressões; `scratch` fora da suíte oficial |

**Dependências:** T03 antes de T05/T06; T04 antes de considerar A01 resolvido de forma permanente; T08 antes de adicionar filas de reenvio que poderiam multiplicar conclusões. Não aplicar `npm audit fix --force`; preservar compatibilidade entre Next e sua configuração de ESLint.

**Portão de saída:** os cenários reproduzidos na auditoria não se repetem; autenticação e conclusão têm testes de concorrência/retry; CI está verde em uma instalação limpa.

## 4. Segunda estabilização — colaboração, competição e persistência

| Ticket | Entrega | Achados | Esforço estimado | Aceite |
|---|---|---|---|---|
| T10 | Escolher autorização Realtime compatível com o login próprio e implementar identidade de sala | A05 | 3–6 dias | Cliente não autorizado não lê/transmite; expulsão revoga; identidade forjada não modera |
| T11 | Versão/concessão de escrita no servidor, recuperação de quadro e mutações de sala atômicas | A12 | 3–5 dias | Escrita atrasada detectada; restauração validada; lotação e moderação concorrentes corretas |
| T12 | Separar contrato competitivo do treino individual e definir limites da proteção contra automação | A06 | 2–4 dias | Questões competitivas sem verificadores locais; treino preserva feedback imediato |
| T13 | Resultado de flashcard idempotente, reenvio e estado de sincronização; validar palavra liberada | A14 | 2–3 dias | Offline/reconexão não perde nem duplica a revisão; 500 não aparece como sucesso |
| T14 | Restringir leitura pública às informações decididas para o produto | A09 | 1–2 dias | Teste com chave pública confirma contrato mínimo; rankings continuam disponíveis |

**Dependências:** T10 antes de confiar na eleição/moderação entre clientes; T11 precisa definir como armazenar versões de arquivos; T12 depende da decisão de produto sobre quais exercícios podem valer ranking; T14 deve atualizar leitores/DTOs antes de revogar acessos usados.

**Portão de saída:** teste com dois usuários e duas abas, reconexão, falsificação de payload e perda de resposta. Guardar a evidência do comportamento, incluindo conflitos de salvamento.

## 5. Terceira estabilização — experiência, operação e crescimento

| Ticket | Entrega | Achados | Esforço estimado | Aceite |
|---|---|---|---|---|
| T15 | Auditar visualmente telas atuais; teclado no caça-palavras; labels e foco de diálogos | A16 | 2–4 dias | Jornada utilizável por teclado, mobile e zoom 200%; erros anunciados |
| T16 | Garantir áudio pronto no Karuta; definir fonte durável de pronúncias; testar navegadores | A17 | 2–4 dias | Primeira partida e rede lenta funcionam; falha de áudio tem recuperação justa |
| T17 | Limpeza de expirados e mídia órfã, retenção de backups e ensaio de restauração | A15 | 1–3 dias | Limpeza observável sem perder RP/histórico; recuperação demonstrada em ambiente isolado |
| T18 | Instrumentar consultas, falhas e latência; consolidar progresso e estatísticas mais caras | A13, A18 | 2–4 dias | Contagem de consultas e p95 registrados antes/depois; perfis acima de 1.000 não truncam |
| T19 | Revisar índices sugeridos e configuração de armazenamento à luz do uso real | A15, A18 | 0,5–1 dia | Cada mudança justificada por acesso/EXPLAIN; não remover índice só por ausência de uso |
| T20 | Atualizar README, arquitetura, deploy e roadmap; validar instalação limpa | A18 | 1–2 dias | Documentos refletem os três duelos, quadros, flashcards, buckets e processo real de entrega |

**Portão de saída:** observabilidade de conclusão/save/áudio disponível; instalação reproduzível; restore testado; verificação visual e dois dispositivos concluídas. Só então considerar a auditoria operacional fechada.

## 6. Evolução de produto após estabilização

| Prioridade | Experimento | Entrega inicial | Critério para ampliar |
|---|---|---|---|
| P2 | Sessão diária curta | Seleção de revisões vencidas/erros, com duração ou número de palavras escolhido pelo aluno | Pessoas completam e voltam; retenção após intervalo melhora |
| P2 | Painel de pontos fracos | Kana/palavras confundidos e sugestão de reforço, com amostra mínima para não tirar conclusões frágeis | Recomendações compreensíveis e melhora nos itens revisados |
| P2 | Explicar progresso e RP | Mensagens contextuais sobre 90%, 100%, suspensão e recuperação | Redução de dúvidas e abandono nesses pontos |
| P2 | Recorde de treino por aluno | Separar localStorage por conta; persistir no servidor se continuidade entre dispositivos for desejada | Troca de conta/dispositivo sem mistura de recordes |
| P3 | Katakana piloto | Um módulo completo com conteúdo, áudio, exercícios, RP, revisão e checagem linguística | Piloto coerente antes de produzir todo o silabário |
| P3 | Caligrafia assistida | Guia/sobreposição e ordem de traços como ajuda opcional | Usuários acham útil; nenhum bloqueio por reconhecimento frágil |
| P3 | Visão de professor | Turma/atividade e dificuldades agregadas, se houver demanda real | Professor consegue orientar uma atividade concreta |

Esses experimentos precisam de design e validação pedagógica próprios. Não estimar a expansão completa de Katakana, Gramática e Kanji como simples duplicação de telas.

## 7. Evidência mínima para cada entrega

- Autenticação: duas sessões, troca de senha, logout, limite de tentativas, cadastro concorrente e entradas inválidas.
- Progresso/RP: aprovação com 90%, ranking com 100%, conclusão repetida, resposta perdida e revisão de recuperação.
- Duelo: duas pessoas, duas abas, três modos, latência diferente, queda/reconexão e áudio indisponível.
- Quadro: autorização de canal, mute/kick, gravação simultânea, versão atrasada e restauração.
- Interface: desktop/mobile, teclado, zoom, redução de movimento, orientação e teclado virtual.
- Operação: CI, migrações no ambiente de teste, métricas e backup/restauração.

Adicionar testes que comprovem esses comportamentos; evitar criar testes que apenas repitam o código ou snapshots sem critério de produto.

## 8. Indicadores para decidir os próximos investimentos

Medir um baseline antes de fixar metas numéricas: conclusão do primeiro módulo, retorno em 7 dias, acerto após intervalo, erro ao salvar/concluir, falha de áudio, conflitos de quadro e latência p50/p95 de entrada/resposta de duelo. Quantidade de partidas ou tempo conectado, isoladamente, não comprova aprendizagem.

Não coletar senhas, cookies, respostas pessoais completas ou dados do canvas em logs de diagnóstico. Manter o foco em eventos necessários para corrigir falhas e avaliar a aprendizagem.
