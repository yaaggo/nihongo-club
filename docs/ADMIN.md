# Administração

A rota `/admin` exige a conta reservada `admin` ou `adm`; as APIs administrativas verificam a mesma autorização no servidor. As seções usam `?tab=overview|modules|exercises|analytics|drawings|roles|sandbox|rankup`; o parâmetro `module` abre a gestão do módulo e permanece compatível com links antigos.

## Visão geral e conteúdo

Os números e a atividade usam conteúdo e tentativas persistidos. A lista Preparar conteúdo aponta módulos sem caracteres, palavras ou exercícios disponíveis: é um indicador simples, não uma validação completa de jornada nem de qualidade pedagógica. Os módulos históricos de Dakuten e Combinações foram substituídos por submódulos; ficam acessíveis na gestão com selo Legado, mas fora dos contadores e alertas. Criar módulo sempre começa como rascunho.

Módulos, caracteres, palavras, exercícios e configurações de jornada continuam editáveis. O formulário de palavras também edita kanji e exemplo do cartão: japonês, romaji, tradução, dica e 1–30 itens de vocabulário; remover a frase envia `null`. Esses campos não avaliam a qualidade linguística. A jornada anterior é descartada ao trocar de módulo; uma falha de carregamento não pode habilitar o salvamento de outra jornada.

## Pessoas

Alunos e progresso exclui as contas administrativas e professores. A precisão é a proporção entre respostas certas e todas as respostas registradas em tentativas de exercício; sem respostas não há amostra. A última atividade apresentada é a última tentativa de exercício, não a última visita ao site. Registros de etapas contam somente linhas gravadas em `module_step_progress`, não representam todos os níveis concluídos. Atividade recente é um retrato das últimas tentativas ao carregar ou atualizar, não um fluxo em tempo real. Não há dados por caractere: o antigo indicador era estimado artificialmente e foi retirado.

Caligrafia lê `writing_drawings` de pessoas não administrativas, com filtro por pessoa, caractere e fase (`trace`, `copy`, `memory`) antes da paginação de 24 itens. O desenho é mostrado por paths validados, sem injetar HTML. O sistema não reconhece formas nem determina acerto por número de traços; a galeria não atribui nota. Uma falha de consulta é exibida e pode ser repetida.

A seção Cargos permite filtrar contas e exige confirmação contextual antes de alterar aluno/professor. Professor não disputa rankings, não ganha RP e não entra em duelos. Atualizar consulta novamente os dados, inclusive cargos e galeria. O laboratório mantém a prévia dos tipos de questão e o simulador de transição de elo sem gravar progresso.

## Limites

Os dados de análise são carregados e agregados no servidor, com paginação de leitura para não truncar no limite padrão do PostgREST; para uma base grande, será necessário migrar agregações e filtros para consultas dedicadas. A galeria pagina SVGs no servidor, mas ainda carrega listas de perfis e caracteres para os filtros. Atualizar é explícito, sem assinatura em tempo real. O painel não inclui gestão destrutiva de progresso ou RP.
