# Administração

A rota `/admin` exige a conta reservada `admin` ou `adm`; as APIs administrativas verificam a mesma autorização no servidor. As seções usam `?tab=overview|modules|exercises|analytics|drawings|roles|sandbox|rankup`; o parâmetro `module` abre a gestão do módulo e permanece compatível com links antigos.

## Visão geral e conteúdo

Os números e a atividade usam conteúdo e tentativas persistidos. A lista Preparar conteúdo aponta módulos sem caracteres, palavras ou exercícios disponíveis: é um indicador simples, não uma validação completa de jornada nem de qualidade pedagógica. Os módulos históricos de Dakuten e Combinações foram substituídos por submódulos; ficam acessíveis na gestão com selo Legado, mas fora dos contadores e alertas. Criar módulo sempre começa como rascunho.

Módulos, caracteres, palavras, exercícios e configurações de jornada continuam editáveis. O formulário de palavras também edita kanji e exemplo do cartão: japonês, romaji, tradução, dica e 1–30 itens de vocabulário; remover a frase envia `null`. Esses campos não avaliam a qualidade linguística. A jornada anterior é descartada ao trocar de módulo; uma falha de carregamento não pode habilitar o salvamento de outra jornada.

## Pessoas

Alunos e progresso exclui as contas administrativas e professores. A lista mostra o total de tentativas de exercício iniciadas e o número de tentativas concluídas por aluno. Os dois números também aparecem no resumo da seção. O total usa os registros diários de `dashboard_exercise_days`, que preservam a contagem das tentativas abandonadas removidas pela [manutenção do banco](DEPLOYMENT.md#manutenção-e-recuperação). A migração acrescenta as tentativas antigas ainda presentes em `exercise_attempts`. A cobertura histórica começa nos registros de início ou nas contagens diárias ainda disponíveis.

As tentativas concluídas incluem as que terminaram com erros. O histórico por aluno, a atividade recente e a precisão usam essas tentativas. A precisão divide os acertos pelo total de respostas. A última atividade usa a data de início da última tentativa concluída. A lista é atualizada ao carregar a tela ou usar **Atualizar dados**. Registros de etapas contam as linhas de `module_step_progress`.

Caligrafia lê `writing_drawings` de pessoas não administrativas, com filtro por pessoa, caractere e fase (`trace`, `copy`, `memory`) antes da paginação de 24 itens. O desenho é mostrado por paths validados, sem injetar HTML. O sistema não reconhece formas nem determina acerto por número de traços; a galeria não atribui nota. Uma falha de consulta é exibida e pode ser repetida.

A seção Cargos permite filtrar contas e exige confirmação contextual antes de alterar aluno/professor. O [cargo de professor](PERFIL.md#cargo-de-professor-06112026) libera o conteúdo publicado e os duelos de prática. Atualizar consulta novamente os dados, inclusive cargos e galeria. O laboratório mantém a prévia dos tipos de questão e o simulador de transição de elo sem gravar progresso.

## Limites

Os dados de análise são carregados e agregados no servidor, com paginação de leitura para não truncar no limite padrão do PostgREST; para uma base grande, será necessário migrar agregações e filtros para consultas dedicadas. A galeria pagina SVGs no servidor, mas ainda carrega listas de perfis e caracteres para os filtros. Atualizar é explícito, sem assinatura em tempo real. O painel não inclui gestão destrutiva de progresso ou RP.

## Laboratório de exercícios

- **Laboratório de exercícios (admin, aba "Prévia de questões"):** `QuestionSandboxView` + `POST /api/admin/sandbox` (só admin). Escolhe-se um tipo (`kind-catalog.ts` — nome, categoria e descrição de CADA `QuestionKind`; o teste `kind-catalog.test.ts` falha se um tipo novo ficar sem entrada) e um assunto (aleatório = sorteia entre os módulos publicados); a API usa `generateExerciseQuestions(..., { onlyKind })` e devolve a pergunta do cliente + gabarito (`describe-answer.ts`). Renderiza com o mesmo `QuestionStage` do aluno. Ao criar um tipo de questão, registre-o também em `KIND_CATALOG`.
