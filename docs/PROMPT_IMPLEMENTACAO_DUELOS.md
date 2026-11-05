# Prompt de implementação — Duelos PvP do Nihongo Club

Implemente o sistema descrito abaixo no repositório existente. Leia primeiro `AGENTS.md` e os guias pertinentes em `node_modules/next/dist/docs/`. Inspecione o estado atual do código, preserve alterações preexistentes e reutilize autenticação, conteúdo, progresso, componentes e estilos. O texto abaixo consolida os requisitos do proprietário e substitui as fórmulas contraditórias da proposta anterior.

## 1. Produto e escopo

Criar duelos síncronos entre dois jogadores, com matchmaking, rodadas de cinco questões, 60 segundos por rodada, 1.000 HP por jogador e dano calculado pela diferença de pontos. A partida continua até alguém zerar a vida, desistir ou perder por desconexão conforme as regras abaixo.

Entregar uma funcionalidade integrada e persistente, incluindo backend, arena, animações, recuperação e testes. Não apresentar uma simulação local como PvP concluído. O modo local pode continuar disponível para desenvolvimento, claramente separado da persistência de produção.

Nesta entrega, duelos não concedem, retiram, transferem ou bloqueiam RP. Preservar o ranking, bônus Top 3, recordes e revisões de memorização. Não ativar campos competitivos reservados nem inventar apostas. Registrar resultados reais e substituir indicadores de vitórias fictícios ou indisponíveis onde pertinente.

## 2. Desbloqueio e conteúdo permitido

- Exigir a conclusão real do primeiro módulo de Hiragana, usando a fonte de evidência de conclusão existente. Não basta desbloqueá-lo ou abrir sua página.
- Mostrar o botão bloqueado com explicação quando faltar esse requisito e validar novamente no servidor ao entrar na fila e formar uma partida.
- Usar exclusivamente a interseção dos módulos concluídos por ambos. Não deduzir isso pelo maior módulo ou por intervalos de índices.
- Congelar essa interseção na criação da partida. Concluir outro módulo durante o duelo não altera o conjunto da partida.
- Revisões pendentes não apagam a conclusão educacional nem criam novo bloqueio de duelos.
- Filtrar também os dados usados para gerar questões: caracteres, palavras, sequências e alternativas devem respeitar o conteúdo permitido. Atenção aos geradores cumulativos existentes, que podem incluir módulos fora da interseção se usados diretamente.
- Aplicar as restrições de participação de administradores já existentes para competição; não permitir vantagens administrativas em partidas válidas.

## 3. Matchmaking e entrada

Ao clicar em Duelos, mostrar “Procurando adversário...”, tempo de busca, animação discreta de espadas e “Cancelar busca”. Começar com uma fila simples entre jogadores elegíveis, priorizando o mais antigo compatível. Não inventar matchmaking por Elo nesta entrega.

Garantir atomicamente que uma pessoa não entre em duas filas, não jogue contra si mesma e não participe de duas partidas simultâneas. Usar heartbeat e expiração de fila para remover buscas abandonadas. Cancelamento e formação concorrentes devem produzir um único resultado consistente: busca cancelada ou partida formada.

Quando houver par, criar uma única sessão, retirar ambos da fila e comunicar o mesmo identificador aos dois. Exibir apresentação de 2–3 segundos: avatares e nomes entram por lados opostos, VS carmesim no centro e pequeno efeito de encontro. Usar os avatares reais com os fallbacks existentes.

Carregar uma rota própria de arena, sem navbar convencional ou menus da aplicação. Apresentar cenário, HUDs, barras animadas até 1.000 HP, multiplicadores e painel central. A prontidão indica que a interface e os recursos necessários estão disponíveis, sem depender de callbacks de animação para o servidor avançar.

Esperar ambos ficarem prontos. O servidor define um início absoluto futuro, com margem para entrega da notificação, e ambos mostram 3 → 2 → 1 → COMEÇAR. Nenhuma resposta é aceita antes desse horário. Limitar a preparação a 15 segundos; se não houver prontidão, cancelar sem vitória, derrota ou RP.

## 4. Cinco questões diferentes por rodada

Cada rodada contém exatamente cinco questões distintas, disponíveis no conteúdo comum. Os tipos não devem se repetir, apenas conteúdos: não exigir cinco valores distintos de `QuestionKind` ou de `format`. Sortear questões e embaralhar sua ordem e alternativas no servidor uma única vez. Ambos recebem as mesmas cinco questões, na mesma ordem, com as mesmas alternativas e regras; a distinção exigida é entre as questões dentro da rodada, não entre os jogadores.

Todos os tipos de questão existentes no sistema podem participar do sorteio, respeitando o conteúdo compartilhado e as regras de correção existentes. O projeto tem quatro formatos de resposta (`choice`, `typed`, `tiles`, `connections`) e vários tipos pedagógicos, como `char-choice-romaji`, `romaji-choice-char`, `char-type-romaji`, `romaji-tiles-chars`, `sequence-type-romaji`, áudio e conexões. Não restringir o duelo a uma lista fixa de cinco tipos.

Reutilizar `src/lib/exercises/generator.ts`, `difficulty.ts`, `answers.ts`, os componentes de `src/components/exercises/` e a infraestrutura de áudio. Não criar exercícios estáticos inspirados no caractere da imagem. A imagem exemplifica apenas a composição da arena.

Garantir cinco questões distintas já com o primeiro módulo concluído. Se algum tipo exigir conteúdo indisponível, sortear outra questão elegível, inclusive de um tipo já selecionado. Não bloquear o duelo por haver menos de cinco tipos elegíveis. Se não for possível gerar cinco questões distintas com o conteúdo comum, explicar a incompatibilidade e manter o recurso indisponível para aquele conjunto até resolvê-la.

Impedir questões duplicadas dentro da mesma rodada por uma identidade canônica que considere o tipo e o conteúdo efetivamente perguntado. Alterar ID, ordem das alternativas ou disposição visual não transforma a mesma questão em outra. Questões do mesmo tipo sobre conteúdos diferentes são válidas; o mesmo conteúdo em tarefas pedagogicamente diferentes também pode aparecer. Para conexões, comparar a composição do tabuleiro independentemente da ordem visual. Evitar também repetições recentes entre rodadas quando houver alternativas disponíveis. Como o banco inicial é finito, permitir reutilização entre rodadas após esgotar as combinações, mantendo sempre as cinco questões distintas dentro de cada rodada.

Manter dificuldade e carga de trabalho equivalentes para os dois jogadores. Conexões contam como uma questão completa, sem pontuação parcial por par. Adaptar o fluxo de envio para que a primeira confirmação de um tabuleiro completo seja a resposta definitiva; não permitir tentativas ilimitadas com feedback de correção durante o duelo. Excluir apenas tipos que não possam ser avaliados de forma determinística usando as regras existentes, como desenhos sem reconhecimento de qualidade.

## 5. Tempo e respostas

O servidor define `roundStartsAt` e `roundDeadlineAt = roundStartsAt + 60 segundos`. Os 60 segundos são para as cinco questões juntas. Não existe limite obrigatório de 12 segundos por questão: alguém pode gastar 20 segundos numa questão e continuar enquanto houver tempo na rodada.

Cada jogador avança no próprio ritmo. Quem termina espera pelo adversário. Resolver a rodada assim que ambos concluírem ou quando o prazo terminar, o que vier primeiro. Questões não respondidas valem zero; o prazo não pode ser prorrogado por atualização da página, troca de aba ou desconexão.

Uma resposta definitiva por questão. Validar participante, partida, rodada, questão ativa, horário e formato no backend. Retentativas com o mesmo identificador devem retornar o resultado original, sem duplicar pontos ou avançar novamente; uma resposta diferente para questão já resolvida deve ser rejeitada.

Enviar apenas a questão atual de cada jogador. Liberar a seguinte após validar a resposta anterior. Registrar a disponibilização no servidor e medir até o recebimento da resposta. Na primeira questão, usar o início programado da rodada. Não aceitar timestamps fornecidos pelo cliente como tempo oficial. Declarar a limitação: essa medição inclui transporte de rede e não garante igualdade perfeita entre latências distintas.

Não colocar transições obrigatórias demoradas entre questões. Exibir a próxima assim que disponível; feedback visual pode ser breve e não bloqueante. Se houver intervalo programado, o servidor precisa definir o horário de disponibilidade e rejeitar respostas antecipadas; o cliente não pode escolher quando o relógio começa.

Durante a rodada, ocultar respostas, questão atual, pontuação parcial e tempos individuais do adversário. Mostrar apenas HP, multiplicador, identidade e um estado genérico de espera quando necessário. A apresentação do gabarito pode esperar o encerramento da rodada.

## 6. Pontuação aprovada como direção de balanceamento

Priorizar acertos, mas permitir que quatro acertos muito rápidos superem cinco lentos por uma margem pequena. Usar como configuração inicial:

```text
t = tempo oficial da questão em segundos, limitado inferiormente a zero
bonus(t) = 55 × max(0, 1 − t / 12)
pontosCorreta(t) = 200 + round(bonus(t))
pontosErradaOuAusente = 0
pontosRodada = soma das cinco questões
```

Cada acerto vale 200–255 pontos. O bônus cai linearmente e chega a zero aos 12 segundos; depois disso, acertar continua valendo 200. Arredondar por questão com uma única regra compartilhada nos cálculos e testes.

| Tempo por acerto | Pontos |
| --- | ---: |
| 0 s, limite teórico | 255 |
| 2 s | 246 |
| 4 s | 237 |
| 6 s | 228 |
| 8 s | 218 |
| 10 s | 209 |
| 12 s ou mais | 200 |
| Erro ou ausência | 0 |

Máximo por rodada: 1.275. Cinco acertos no mínimo: 1.000. Quatro no máximo: 1.020. Portanto, quatro acertos podem superar cinco por no máximo 20 pontos. Três acertos no máximo (765) não superam quatro no mínimo (800).

O vencedor é simplesmente quem tem maior soma. Não usar comparação lexicográfica por acertos nem regras extras de desempate por velocidade. Pontuações iguais resultam em empate, sem dano e sem aumento de multiplicador.

Centralizar os parâmetros e documentá-los para balanceamento futuro. Não misturar esta fórmula com as alternativas de 100–200, 201–301 ou 401–501 pontos da discussão anterior.

## 7. Vida e multiplicadores

Cada jogador começa com 1.000 HP e multiplicador individual 1,0×.

```text
danoBase = abs(pontosA − pontosB)
multiplicadorAplicado = 1 + 0,5 × rodadasVencidasAnteriormentePeloVencedor
danoCalculado = round(danoBase × multiplicadorAplicado)
hpDepois = max(0, hpAntes − danoCalculado)
danoEfetivo = hpAntes − hpDepois
```

Primeira vitória individual: 1,0×; segunda: 1,5×; terceira: 2,0×. Usar o multiplicador anterior à vitória atual e só depois incrementar em 0,5 para a próxima vitória. Uma derrota não reinicia o multiplicador. Empates não alteram nenhum multiplicador.

Exemplo: 1.020 contra 1.000 causa 20 de dano na primeira vitória; na segunda vitória daquele jogador, a mesma diferença causa 30. Uma diferença de 210 com multiplicador 2,0× causa 420.

Exibir o multiplicador disponível para a próxima vitória no HUD de cada jogador. Na apuração, mostrar explicitamente o multiplicador efetivamente aplicado naquela rodada. HP fica entre 0 e 1.000. Para estatísticas de dano causado, somar o dano efetivo, sem contar excesso sobre a vida restante.

Não mostrar “Rodada 1/10”: não existe total fixo de rodadas. Usar “Rodada 1”, “Rodada 2” etc. Empates sucessivos podem prolongar a partida; não inventar desempate, dano em empate ou limite oculto. Se recomendar uma regra anties­t­agnação, apresentá-la separadamente para decisão posterior.

## 8. Apuração e linha do tempo compartilhada

O servidor resolve e persiste a rodada uma única vez, incluindo placares, vencedor, multiplicador aplicado, dano, HP anterior/posterior, novos multiplicadores e eventual resultado final. Não esperar a animação terminar para calcular o resultado.

Enviar aos dois clientes o mesmo resultado com ID, versão e horários absolutos para as etapas visuais. Exemplo de sequência de aproximadamente cinco segundos:

1. 0–1,8 s: contagens dos dois placares sobem de zero até os valores finais, com easing suave.
2. 1,8–2,4 s: destacar vencedor e diferença; formar o número de dano no centro.
3. 2,4–3,2 s: se maior que 1×, o multiplicador colide com o número e o transforma no dano calculado.
4. 3,2–4,2 s: lançar o dano em direção ao HUD atingido; animar impacto, redução numérica e da barra, com faixa residual do HP perdido.
5. 4,2–5 s: estabilizar HUDs e destacar o novo multiplicador do vencedor.

Com 1×, simplificar a colisão mantendo o horário de impacto. Em empate, mostrar “Empate — sem dano” e preservar a janela de sincronização.

Usar coordenadas reais dos HUDs para a trajetória, funcionando para ambos os lados e após redimensionamento. Tremor somente no HUD atingido. Respeitar movimento reduzido, substituindo deslocamentos e flashes por transições discretas sem alterar os horários competitivos.

Definir também o próximo início pelo servidor, com contagem de três segundos e margem de entrega. Um cliente lento, em segundo plano ou reconectado deve calcular a fase atual pelos timestamps, pular trechos vencidos e apresentar o estado correto. Não reproduzir cinco segundos de animação atrasada enquanto o adversário já responde. Callbacks visuais não avançam a máquina de estados.

## 9. Direção visual e escala

A referência enviada orienta a composição, mantendo o design atual do Nihongo Club: wallpaper japonês noturno já existente, Fuji e lua carmesim à direita, torii à esquerda, cerejeiras discretas, painéis escuros foscos, vermelho como destaque e tipografia japonesa do projeto. Reutilizar `AppBackground`, assets, fontes, cores, raios, bordas e padrões atuais; não recriar a identidade visual.

Composição da arena:

- Topo esquerdo: sair, com confirmação de desistência durante partida ativa.
- Topo central: espadas, “Duelo”, rodada atual e cinco marcadores do progresso pessoal nas questões.
- Topo direito: cronômetro, com alerta discreto nos últimos dez segundos.
- Centro: painel de exercício com fundo translúcido e borda vermelha moderada; renderizar o tipo real usando `QuestionAnswer` e componentes existentes.
- Base esquerda: avatar próprio, “Você” ou nome, vida numérica, barra e multiplicador.
- Base direita: HUD equivalente do adversário, espelhado.
- Entre HUDs: VS carmesim discreto.

A imagem contém um exemplo de caractere e alternativas: não copiar conteúdo fixo, forçar quatro opções ou impor duas colunas a todos os tipos. Conexões, digitação, montagem, áudio e alternativas devem preservar suas interações reais. A referência de dez marcadores não define dez rodadas; usar cinco marcadores para as cinco questões atuais.

Não deixar a arena gerar rolagem geral vertical ou horizontal. Reservar altura explícita para cabeçalho, centro e HUDs dentro da viewport dinâmica (`100dvh`), considerando safe areas. O centro deve poder encolher (`min-height: 0`), e os indicadores essenciais devem permanecer visíveis.

Priorizar ajustes responsivos de espaço, tamanho do painel, grades e decoração antes de aplicar escala. Estudar o `ViewportFit` existente e reutilizar sua abordagem quando adequado, sem reduzir textos e alvos de toque a tamanhos ilegíveis. Em dispositivos excepcionalmente baixos, zoom ampliado ou teclado aberto, admitir rolagem interna apenas na área necessária do exercício, mantendo cabeçalho e HUDs acessíveis e sem bloquear foco. Não resolver overflow cortando respostas ou escondendo conteúdo obrigatório.

No mobile, compactar HUDs e VS, reduzir cenário decorativo e adaptar grades ao toque. Testar o exercício de maior altura, não apenas reconhecimento de kana. A arena deve continuar utilizável com teclado virtual e conexões.

## 10. Arquitetura, autorização e persistência

A aplicação usa autenticação própria por cookie assinado; não presumir uma sessão de autenticação do provedor de banco. Reutilizar a verificação de identidade existente em todas as operações e permitir acesso apenas aos participantes. Segredos e credenciais de servidor não vão para o navegador.

Reutilizar o banco e os padrões de persistência existentes. Criar migrações aditivas para fila, partidas, participantes, rodadas, questões privadas e respostas. Preservar dados existentes; não executar reset de banco. Tratar concorrência com transações, locks e constraints, e registrar finalização de partida e vitória de modo idempotente.

Persistir prazos, versões, disponibilidade da questão atual, evidências de resposta, pontuação, dano e motivo de encerramento. Registrar o conjunto compartilhado de módulos e a configuração de regras usada para permitir auditoria posterior. Separar estado autoritativo de fases puramente visuais e de conectividade.

O gerador atual inclui `acceptedHashes` e conexões usam `pairHashes` para conferência no cliente. Esses valores permitem testar respostas e não são proteção de gabarito. Criar um DTO público específico para duelos, sem respostas, hashes verificadores ou mapeamentos privados; adaptar os componentes de apresentação necessários sem quebrar as atividades existentes. Preservar validação de correção no servidor. Auditar todos os campos serializados, inclusive conexões.

Não enviar gabaritos de questões futuras ou dados privados do oponente. Definir contratos de entrada e saída, limites de tamanho e frequência e proteção contra requisições de origem indevida compatível com a autenticação por cookie. Ser honesto: isso não elimina automação ou consulta externa.

Não pressupor WebSocket persistente dentro de uma função serverless. Escolher um transporte compatível com a hospedagem real. Para o pequeno grupo, polling autenticado com snapshots versionados e intervalos moderados é um ponto de partida viável; notificações em tempo real podem acelerar a entrega, sem substituir autorização e persistência. Se adotar serviço externo, justificar dependências e verificar seus requisitos atuais antes de configurar.

Nenhuma correção pode depender apenas de timers em memória ou de uma aba aberta. Ao consultar ou modificar uma partida, reconciliar prazos vencidos transacionalmente; se necessário, complementar com mecanismo de execução durável compatível com a infraestrutura. Especificar como a próxima rodada e expirações avançam após reinício ou inatividade do servidor.

## 11. Estados, reconexão e saída

Modelar explicitamente busca, preparação, contagem, rodada ativa, rodada resolvida com linha do tempo, finalização e cancelamento. “Aguardando adversário” é um estado individual; desconexão é uma condição de presença, não uma nova partida. Rejeitar transições inválidas e eventos antigos por ID de rodada e versão.

Permitir restauração por até 15 segundos de ausência detectada por heartbeat, sem reiniciar relógios ou questão ativa. Retomar pela fonte autoritativa após reload. Definir frequência e tolerância do heartbeat para não equiparar simples atraso de rede a abandono.

Desistência explícita após confirmação concede vitória ao adversário se a partida já começou. Antes do início, falha de preparação cancela sem resultado competitivo. Após o início, ausência prolongada de um só participante concede vitória ao outro; ausência prolongada de ambos encerra como cancelada, sem inventar vencedor. Registrar motivo e prazos de ausência para resolver corridas entre reconexão, dano terminal e abandono uma única vez.

Em abas duplicadas, manter um único fluxo de resposta autoritativo, por lease ou mecanismo equivalente. Uma aba secundária não pode duplicar avanço, pontos ou heartbeat após perder o controle. Reconexão restaura a questão já disponibilizada e seu tempo original.

Não usar fechamento de aba como prova instantânea de desistência. Ao falhar uma requisição de resposta, consultar o estado e reutilizar seu identificador antes de enviar algo novo.

## 12. Resultado final

Após a animação do dano terminal, exibir vitória ou derrota com avatar, adversário, rodadas, acertos, precisão, tempo médio, dano efetivo causado e maior multiplicador aplicado. Explicar desistência ou desconexão quando esse for o motivo.

Definir denominadores: precisão sobre as cinco questões de cada rodada efetivamente iniciada, incluindo não respondidas como erros; tempo médio sobre respostas efetivamente recebidas e válidas, sem inventar tempo para ausências. Exibir indicação apropriada quando não houver respostas.

Oferecer “Jogar novamente” para nova fila e “Voltar ao início”. Não iniciar revanche automática. Atualizar contagens de vitórias reais a partir dos resultados persistidos, sem alterar RP.

## 13. Verificação e entrega

Implementar primeiro regras puras e persistência, depois matchmaking e sincronização, integrar exercícios e arena, finalizar animações e recuperação. Fazer a entrega completa, deixando documentadas apenas dependências externas realmente indisponíveis.

Testar de forma significativa:

- Desbloqueio real e interseção exata, inclusive módulos não sequenciais e geradores cumulativos.
- Cinco questões distintas por identidade canônica, permitindo tipos repetidos e todos os tipos existentes elegíveis; rejeitar duplicatas mesmo com IDs ou alternativas reordenadas. Questões/configuração idênticas para ambos e ausência de gabaritos nos payloads, inclusive conexões.
- Fórmula nos tempos 0, 6, 12 e acima de 12; erros/ausências; limites de 1.000 contra 1.020 e 800 contra 765.
- Multiplicador da primeira e segunda vitórias, alternância de vencedores, empates, arredondamento e HP terminal.
- Fila concorrente, cancelar versus formar par, submissões simultâneas, duplicação e resultado aplicado uma vez.
- Respostas antecipadas, fora de ordem e após o prazo; rodada encerrada cedo por ambos; expiração sem timers em memória.
- Reload, aba duplicada, perda de resposta HTTP, reconexão, ausência de ambos e colisão entre abandono e finalização.
- Linha do tempo compartilhada, evento atrasado, cliente lento e movimento reduzido.

Executar os testes pertinentes, lint e build do projeto. Fazer verificação visual em desktop e mobile, incluindo 1366×768, 1920×1080, 390×844 e viewport baixa/teclado aberto: sem rolagem geral, HUDs/cronômetro visíveis, nenhum exercício cortado e alvos utilizáveis.

Validar uma partida com dois usuários/sessões independentes: busca, VS, preparação, começo simultâneo, questões diferentes em ritmo individual, apuração coordenada, colisão do multiplicador, dano nos dois sentidos e encerramento. Distinguir testes automatizados de validação manual efetivamente realizada; não afirmar verificação que não ocorreu.

Ao concluir, informar o que foi implementado, arquivos principais, migrações e configuração necessárias, testes executados e limitações reais. Preservar todos os progressos, revisões e premiações existentes.
