# Duelos PvP

## Regras implementadas

O acesso exige todas as atividades configuradas do primeiro módulo de Hiragana concluídas. Administradores não participam. O servidor revalida o progresso ao entrar na fila e ao formar um par, inclusive o do adversário em espera. O conteúdo da partida é a interseção dos módulos concluídos e disponíveis dos dois participantes; geradores cumulativos não ampliam esse conjunto.

Cada rodada usa cinco questões distintas, com tipos repetidos permitidos. Todos os tipos existentes elegíveis participam do sorteio. A identidade de uma questão considera tipo e conteúdo; alterar ID ou ordem das alternativas não permite repetir uma questão na mesma rodada. Evita-se repetir conteúdo das últimas quatro rodadas quando existem alternativas.

Ambos recebem as mesmas questões e alternativas, mas avançam individualmente. Há 60 segundos para as cinco questões juntas. Cada resposta correta vale `200 + round(70 × max(0, 1 − t/6))`, com `t` em segundos (270 se imediata, 200 a partir de 6 s); erros e ausências valem zero. Responder rápido pesa mais que antes (era 55 pontos em 12 s), mas errar continua custando mais que qualquer bônus: duas respostas ultrarrápidas valem menos que três lentas. Não há prioridade lexicográfica por acertos.

Cada jogador começa com 1.000 HP. O dano é a diferença de pontos vezes o multiplicador individual do vencedor, arredondado. Esse multiplicador vale `1 + 0,5 × vitórias anteriores em rodadas`; a primeira vitória aplica 1×. A partir da 5ª rodada entra a **pressão**: o dano cresce 25% por rodada (×1,25 na 5ª, ×1,5 na 6ª…), multiplicando o multiplicador individual, para o duelo não se arrastar entre quem não erra. As constantes ficam em `DUEL` (`types.ts`). Derrotas não reiniciam a progressão e empates não a alteram. Estatísticas contam apenas dano efetivamente retirado da vida. Duelos não alteram RP.

## Persistência e execução

- `src/lib/duels/rules.ts`: pontuação, identidade, geração filtrada, DTO público e estatísticas.
- `engine.ts`: transições, prazo, resposta única, presença, leases de abas e resultados.
- `service.ts`: progresso real, persistência e repetição de operações em caso de concorrência.
- `src/app/api/duels/route.ts`: API autenticada, validação de origem e comandos, tamanho de requisição limitado e respostas sem cache.
- `src/components/duels/DuelArena.tsx`: busca, VS, prontidão, contagem, exercícios, apuração, impacto e resultado final.

A migração `20261105003738_synchronous_duels.sql` adiciona um coordenador privado versionado e uma tabela de resultados. Para o pequeno grupo, a fila e as partidas ativas ficam em um documento JSON com compare-and-swap transacional. Isso serializa a formação de pares e as mutações sem depender da memória de uma função serverless. O coordenador é um ponto de contenção deliberado: para muitos jogos simultâneos, separar coordenação da fila e locks por partida.

O banco fornece o horário oficial via `read_duel_state`. `commit_duel_state` rejeita versões antigas e arquiva resultados terminais na mesma transação, uma vez por ID. Os resultados guardam participantes, vencedor, questões privadas, respostas, tempos, pontuação e dano. O coordenador mantém partidas encerradas por um dia, depois elas são recuperadas do arquivo quando um participante abre seu endereço. O arquivo persistente também é a fonte da contagem de vitórias no perfil e no Elo.

RLS está ativada nas duas tabelas. `anon`, `authenticated` e `PUBLIC` não têm acesso às tabelas nem execução dos RPCs. Somente o servidor com `service_role` pode operar; a identidade da aplicação continua sendo o cookie próprio, não `auth.uid()`. As funções usam `SECURITY INVOKER` e `search_path` vazio. Nenhuma tabela ou regra de RP existente é modificada.

Sem configuração do banco, o modo local usa o mesmo motor em memória deste processo e mostra uma indicação na arena. Ele não persiste após reiniciar nem compartilha estado entre processos. Não usar esse fallback em produção.

## Sincronização e recuperação

O cliente consulta a API aproximadamente a cada 900 ms. O payload contém só a questão atual de quem consulta, HP, multiplicadores e estados públicos; não contém respostas, hashes de respostas aceitas ou verificadores de pares. Conexões enviam o primeiro tabuleiro completo uma vez, sem correção local ou tentativas de reparo no duelo. Atividades educacionais mantêm seu comportamento anterior.

Após a prontidão dos dois, a rodada começa em um horário absoluto quatro segundos à frente: um segundo de margem e três segundos de contagem. Respostas antecipadas e posteriores ao prazo são rejeitadas no servidor. A disponibilização individual de uma questão e o recebimento da resposta determinam o tempo, incluindo transporte de rede; o cliente não informa seu próprio tempo oficial.

Ao resolver uma rodada, o motor persiste todo o resultado e define uma linha do tempo comum com 750 ms de margem de entrega e 5,5 segundos de apresentação. Contagem, formação do dano, colisão com multiplicador e impacto usam esses horários. O frontend pode saltar trechos vencidos após atraso ou reconexão. Um golpe terminal já resolvido não pode ter o vencedor alterado por desconexão ou desistência durante a animação.

Todo comando reconcilia prazos vencidos antes de agir. Não existe timer autoritativo em memória. Se ninguém consultar, não há animação ou avanço em segundo plano; na próxima requisição, o estado vencido é materializado transacionalmente. Portanto, o sistema não depende de uma função serverless ficar aberta. Não foi criado cron ou serviço de WebSocket.

A preparação expira em 15 segundos sem resultado. Após o início, ausência de heartbeat por mais de 60 segundos concede vitória ao outro (quem sai pode voltar nesse prazo, e a rodada segue com zero pontos para quem está fora); ausência prolongada de ambos cancela. Uma lease de cinco segundos impede controle simultâneo por abas diferentes. Reload assume após a lease expirar, preservando questão e relógios. O orçamento persistido permite até 50 comandos por jogador em uma janela de dez segundos. Identificadores de requisição e questão tornam retentativas de respostas idempotentes.

## Implantação e validação

A migração aditiva foi aplicada em 05/11/2026 ao Supabase vinculado `japanese-classes` (`usfxddwlsytfravzwyff`), pelo CLI, preservando a versão `20261105003738`. Na mesma aplicação entraram `20261104223331_replace_uo_with_ooi.sql` e `20261105023346_vocabulary_card_content.sql`. O dry-run posterior confirmou nenhuma migração pendente. Configuração de Supabase e cookie continua igual à existente. Não foi usado `db:reset`.

A verificação remota confirmou o RPC de leitura, RLS nas duas tabelas e ausência de privilégios públicos de leitura/execução, com execução permitida a `service_role`. Usuários (4), tentativas de exercícios (104), desenhos (60), etapas concluídas (22) e RP total (1.270) permaneceram iguais antes/depois. As 42 palavras receberam exemplos; `word-uo` foi substituída por `word-ooi`. O advisor de segurança retornou apenas avisos informativos de [RLS sem políticas](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), esperados nas tabelas privadas operadas exclusivamente pelo servidor; não houve alertas de nível warning/error. Isso não substitui o deploy do código da aplicação nem a partida manual com duas contas elegíveis.

Os testes cobrem fórmula, conteúdo filtrado, gabaritos, início comum, prazos, ordem e duplicação de respostas, resultados idempotentes, multiplicadores, golpes terminais, leases, ausências, concorrência de CAS, permissões SQL, admissão, duas sessões independentes no serviço e limites da API. Há teste de componente para submissão de conexões sem verificadores locais.

Verificação final: `npx vitest run src --maxWorkers=2 --reporter=verbose` passou com 347 testes em 66 arquivos. A execução foi feita fora do sandbox após timeouts ao iniciar workers na execução restrita. Lint sem erros; os avisos existentes em outras áreas foram preservados. O build de produção também foi verificado, com execução fora do sandbox porque o Turbopack precisa criar um junction do pacote `sharp` no Windows.

Foram inspecionadas prévias estáticas produzidas pelo componente real nos quatro formatos de resposta, em 1366×768, 1920×1080, 390×844 e 844×390. Não houve overflow geral; HUDs permaneceram visíveis. No formato horizontal baixo, o exercício usa rolagem interna. A arena também acompanha `visualViewport` para ajustar a altura quando o teclado virtual abre, com teste automatizado desse redimensionamento. A tela autenticada de bloqueio foi conferida no aplicativo em desenvolvimento. Essas prévias não substituem uma partida manual de ponta a ponta entre duas contas reais elegíveis; essa validação ainda deve ser feita no ambiente com o banco configurado, incluindo perda de rede e teclado virtual real.

## Sair e voltar

Ao tocar em sair no meio do duelo, a arena oferece **Continuar duelo**, **Sair e voltar depois** (a partida segue em andamento) e **Desistir** (o adversário vence na hora, motivo `surrender`). Enquanto houver duelo ativo, o card de Duelos do início vira **Voltar ao duelo** (com **Desistir do duelo**, em duas etapas), usando `activeDuel()` em `service.ts`. Entrar em `/duels` também retoma a partida ativa. Passados 60 s sem sinal, o abandono dá a vitória ao adversário.

## Visual

A pergunta do duelo usa o mesmo `QuestionStage` dos exercícios e revisões (sem painel em volta); o duelo só acrescenta o cabeçalho (rodada, progresso, relógio) e os HUDs de vida.

## Modos e KanaClimb (08/11/2026)

`/duels` é o seletor de modos; a fila é por modo (`QueueEntry.mode`, `join` com `mode`), e só se forma par entre quem procura o mesmo. O modo de perguntas segue exatamente como acima. O **KanaClimb** é uma corrida de digitação em cinco fases (`TYPING` em `types.ts`, regras em `typing.ts`): cada fase tem cinco palavras (ou uma frase completada com palavras) do conteúdo concluído pelos dois; quem termina a fase primeiro leva o checkpoint, com 1,5 s de penalidade por palavra errada; sem ninguém terminar em 45 s, ganha quem acertou mais palavras. Entre fases há 4,5 s de pausa (resultado + contagem). Comandos: `type` (uma palavra, idempotente por `requestId`, só a palavra atual e dentro do prazo) e `sync` com `progress` (cursor). O servidor marca como erro palavras num ritmo acumulado acima de ~1.300 kana/min. As partidas `TypingMatch` ficam em `DuelStore.matches` e são arquivadas em `duel_results` pelo mesmo `commit_duel_state` (vitórias contam no perfil). Desistência e ausência seguem as mesmas regras e prazos do modo de perguntas.

## Rapidez e justiça (08/11/2026)

- Duelos encerrados saem do coordenador em 2 min (`DUEL.keepFinishedMs`); antes ficavam 24 h e o documento crescia a cada duelo, deixando toda resposta mais lenta. Continuam no arquivo `duel_results`, de onde a página os recupera.
- A consulta periódica não grava quando nada mudou (presença renovada a cada `DUEL.heartbeatMs` = 2 s, e a consulta não entra no limite de 50 comandos/10 s). Isso tira a maior parte das colisões de versão com as respostas.
- O tempo de cada resposta é o da CHEGADA ao servidor (primeira tentativa), não o da gravação que só passou depois de colisões (`applyCommand(..., receivedAt)`): quem colidia mais perdia pontos de rapidez mesmo respondendo antes.
- O cliente consulta exatamente na largada, para a primeira questão (ou fase do KanaClimb) aparecer sem esperar o próximo ciclo de 900 ms.

## Karuta (09/11/2026)

Terceiro modo (`KARUTA` em `types.ts`, regras em `karuta.ts`). Dez cartas na mesa; a cada vez o servidor sorteia uma das que restam e define `readAt` (4 s de contagem na primeira, depois 1,7 s de revelação + 1,3 s). O texto lido só vai no snapshot a partir de `readAt`, para tocar a voz; a mesa nunca marca a carta da vez. Comando `grab` (`turn`, `cardId`, `requestId`): carta certa → leva (vale `receivedAt`, a chegada ao servidor); errada → congela 1 s e conta erro (cliques congelados ou antes da leitura são recusados); vez sem ninguém em 9 s → a carta sai sem dono. Termina quando ninguém alcança mais quem está na frente (ou acabam as cartas); empate em cartas decide por menos erros. As partidas ficam no mesmo coordenador e são arquivadas em `duel_results`.

## Sincronia entre as telas (09/11/2026)

- **Cutucão em tempo real** (`lib/duels/signal.ts`): depois de qualquer comando que muda algo (responder, clicar carta, mandar palavra, pronto, sair), a tela manda um aviso sem dados pelo Supabase Realtime (canal `duel-signal:<id>`, chave pública) e a tela do adversário consulta o servidor na hora, em vez de esperar o próximo ciclo (400–900 ms). O estado continua só no servidor. Sem a chave pública, `BroadcastChannel` entre abas (desenvolvimento).
- **Voz do Karuta junto nas duas telas**: o texto da vez chega `KARUTA.leadMs` (1,1 s) antes de `readAt`; cada tela agenda a voz para `readAt` pelo relógio do servidor e, sem voz japonesa no navegador, baixa antes o áudio do servidor (`preloadJapaneseText`, cache de 30 dias). Cliques antes de `readAt` continuam recusados.
- **Sem toque para ouvir**: quem chega pelo botão "Buscar partida" já interagiu com a página (`navigator.userActivation.hasBeenActive`), então a voz toca direto; o aviso "toque para ouvir" só aparece para quem abriu a partida recarregando a página (regra do navegador).

## Desempate global: jo-ken-pô (09/11/2026, geral desde 11/11/2026)

O jo-ken-pô é o desempate de **todos** os duelos. A lógica fica em `lib/duels/janken.ts` (`startJanken`, `pickJanken`, `advanceJanken`, `publicJanken`; tempos em `JANKEN` de `types.ts`) e a tela em `components/duels/janken/JankenTiebreak.tsx`, que recebe o desempate público, os nomes e, opcionalmente, um placar e uma frase para o "EMPATE". Cada modo só precisa, ao empatar, chamar `startJanken(match, now + JANKEN.introMs)`, mudar a própria fase para `janken` e, na reconciliação, chamar `advanceJanken` até sair um vencedor (`reason: 'janken'`). Usam hoje: **Karuta** (empate em cartas, mostra o placar de cartas) e **Cabo de guerra** (corda no centro ao fim do tempo, frase "A corda terminou no centro."). Desistir durante o desempate conta como desistência, e sumir conta como perda de conexão. Introdução de 3,2 s ("EMPATE", placar, bordas pulsando como batida de coração), depois rodadas de 6 s para escolher pedra, papel ou tesoura (comando `janken`, uma escolha por rodada). A escolha do adversário nunca vai no snapshot antes do resultado (só `rivalPicked`). Fecha quando os dois escolhem ou o tempo acaba; quem não escolheu recebe uma escolha aleatória (a partida não trava). Revelação de 3,4 s (mãos tremem no "じゃん・けん・ぽん" e abrem). Mesma escolha (あいこ) repete; acaba no primeiro que perder (`reason: 'janken'`). Ícones desenhados (lucide `HandFist`, `Hand`, `Scissors`), sem emojis.

## Cabo de guerra (11/11/2026)

O modo `tug` tem fila própria e usa o cenário e os componentes de pergunta dos outros duelos. Após a contagem regressiva, começa uma partida de 90 segundos sem rodadas. O servidor guarda uma sequência compartilhada de perguntas de escolha e digitação, incluindo perguntas de áudio, geradas em lotes a partir do conteúdo concluído pelos dois. A próxima pergunta depende de quantas respostas cada jogador enviou. Assim, ambos veem a mesma sequência e as mesmas alternativas, mesmo quando respondem em ritmos diferentes. O cliente só recebe a pergunta atual e o histórico de acertos dele mesmo.

Cada acerto move o nó da corda um passo para o lado de quem respondeu; cada erro, um passo no sentido oposto. Atingir a marca de oito passos de vantagem termina a partida. Ao acabar o tempo, vence quem está à frente. Com o nó no centro, o desempate é o jo-ken-pô (ver "Desempate global"), e o resultado aparece na tela padrão com a corda no centro e a frase "A corda terminou no centro. X venceu no jo-ken-pô.". O servidor corta novas respostas aos 90 segundos e reserva 300 ms para concluir gravações concorrentes de respostas já recebidas. O coordenador e o histórico de partidas existentes registram a posição e o resultado, sem migração de banco.

A ilustração em `public/images/duel-tug-rope.webp` usa a corda fornecida como referência e prolonga suas pontas com a textura original. Em `TugArena.tsx/.css`, a corda fica no alto e a pergunta logo abaixo, sem cards de vida ou faixa separada de jogadores. No computador, retratos grandes e nomes legíveis ficam sobre as extremidades; no celular aparecem apenas os retratos, com nomes acessíveis a leitores de tela. Os retratos permanecem fixos enquanto o nó se move entre as marcas. O cenário continua sendo o fundo compartilhado da aplicação.

Quando a posição muda, o nó deixa um rastro curto de vento logo atrás dele, na cor do lado favorecido pela puxada. O efeito é vermelho quando o nó vai para a esquerda e azul quando vai para a direita, inclusive quando volta ao centro. O rastro desaparece no tempo da transição da corda e fica oculto com movimento reduzido.

A arena carrega antecipadamente `public/audio/tug-pull.wav` e toca o puxão a cada mudança observada da posição, de qualquer lado. O WAV usa ganho menor que os efeitos sintetizados e segue a opção de ligar/desligar e o volume em Editar perfil → Sons. A arena reaproveita os sons da contagem, largada, acerto, erro, vitória e derrota. A resposta confirmada pelo servidor acende as bordas em verde ou vermelho, mostra o passo junto à corda e é anunciada ao leitor de tela sem atrasar a próxima pergunta. Ao reabrir a partida, a posição e as respostas já recebidas não disparam efeitos.

## Tela de resultado padrão (11/11/2026)

`components/duels/result/DuelResult.tsx/.css` é a tela de fim dos quatro modos de duelo, sem layouts próprios. O fundo e o cabeçalho continuam os de cada arena. De cima para baixo:

1. **Faixa em japonês:** 勝利 (vitória) e 敗北 (derrota) em imagem (`public/images/duels/result-victory.webp` e `result-defeat.webp`, 900 px, fundo transparente). Empate (引き分け) e partida cancelada (中止) usam texto no mesmo estilo, marfim sobre pincelada vermelha.
2. **Título e frase:** "Você venceu!" (com "venceu" em vermelho), "Você perdeu!", "Empate!" ou "Partida cancelada". A frase diz quem venceu e, se for o caso, o motivo (desistência ou perda de conexão).
3. **Cena (`scene`):** o elemento do modo congelado no momento da decisão. No Cabo de guerra é a própria corda (`Rope`) na posição final, com os retratos nas pontas. No Karuta, pares de cartas da partida ficam nas laterais do título (`headDecoration`), usando `karuta-card.webp`. No KanaClimb, a cena central usa `public/images/duels/typing-result-keyboard.webp`.
4. **Quadro "Resultado do duelo" (`sides`):** você sempre à esquerda (vermelho) e o adversário à direita (azul), com foto junto ao nome, um × entre os jogadores e a coroa no vencedor. Cada lado tem um número em destaque, o rótulo (`countLabel` para singular e plural) e uma linha pequena. No duelo de perguntas e respostas, mostra a vida final de cada jogador em HP e uma barra proporcional (também nos casos de desistência ou perda de conexão); no Cabo de guerra, são os acertos e, abaixo, os erros; no Karuta, a quantidade de cartas recolhidas. No KanaClimb, cada lado mostra precisão, kana/min e três bandeirinhas centralizadas, preenchidas conforme as fases vencidas; os dados completos dos dois só chegam ao fim. Se o Karuta termina no jo-ken-pô, a frase explica o empate em cartas e identifica quem venceu o desempate.
5. **Botões:** "Jogar novamente" (contorno, volta à fila do modo) e "Voltar aos duelos" (vermelho).

O servidor só envia o placar dos dois (`PublicTug.tally`, de acertos e erros) depois do tempo, no desempate ou em `finished`. Durante o jogo, cada jogador continua vendo apenas os próprios acertos. Para adotar a tela em outro modo: inclua no snapshot público um placar apropriado e os números que fazem sentido nele.

A tela permite rolagem quando o conteúdo não cabe na altura disponível. Em telas baixas, a faixa e o título diminuem. Com movimento reduzido, as animações de entrada (carimbo da faixa e subida dos blocos) ficam desligadas.
