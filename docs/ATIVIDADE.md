# Sequência e atividade no cabeçalho

A chama e o número de dias aparecem ao lado do avatar nas telas que usam o cabeçalho autenticado `Navbar`, incluindo Início, Aprender, Duelo, Rankings, Quadros e Perfil. O hover ou o foco por teclado abre somente a fileira de domingo a sábado, com o dia atual contornado na cor da chama. O clique ou toque troca a fileira por um gráfico compacto na mesma posição, abaixo da chama e ajustado à largura da tela. Os ícones das categorias e o seletor de período ficam acima do gráfico em todas as larguras. Só a categoria selecionada mostra seu nome e a métrica atual. Escape, clique fora e o botão de fechar dispensam o gráfico. A chama, a entrada escalonada dos dias, os rótulos e a transição da linha respeitam a preferência por movimento reduzido.

## Dias ativos

A fileira e o gráfico somem com uma transição curta de opacidade e deslocamento. O vidro reduz o desfoque no mesmo intervalo em que o traçado e os rótulos desaparecem. Durante a saída, os controles do gráfico ficam indisponíveis.

Usa o calendário de `America/Bahia`. Um dia conta com tempo de estudo creditado, conclusão com respostas de exercício, desafio ou revisão, duelo finalizado ou resposta de flashcard registrada. A sequência de ontem fica visível enquanto ainda for possível mantê-la hoje. Cada dia da semana usa a sequência atingida naquele dia, inclusive quando ela começou antes do domingo. As chamas são cinza com zero, amarelas de 1 a 6, laranja de 7 a 14, vermelhas de 15 a 29 e vermelho intenso a partir de 30, com aumento gradual de tamanho.

## Gráfico

O gráfico usa vidro translúcido com desfoque e bordas esfumadas. No celular, a camada tem um pouco mais de contraste para manter os eixos legíveis sobre o conteúdo do Início.

Abre em **Exercícios tentados** nos últimos 30 dias e permite mudar para 7. Escolher outra categoria mostra sua métrica atual. Clicar novamente na categoria selecionada avança pelo ciclo.

Os períodos de 7 e 30 dias são janelas móveis que terminam hoje. Quando o histórico é mais curto, o eixo começa na primeira atividade registrada da conta, incluindo tentativas de exercício. Dias sem atividade depois desse início têm valor zero. Um único dia aparece como ponto e uma conta sem histórico vê uma mensagem.

- **Exercícios** alterna tentados e finalizados. O início conta no dia da abertura e a conclusão no dia registrado pelo servidor. Recomeçar abre outra tentativa.
- **Duelos** alterna disputados, vencidos e perdidos. Empates entram só em disputados e partidas canceladas ficam fora.
- **Flashcards** alterna **Respostas** (total de respostas registradas no dia: a primeira tentativa de cada palavra em cada rodada; a repetição de uma palavra errada na mesma rodada não conta), **Únicos** (palavras diferentes) e **Rodadas** com ao menos uma resposta registrada no dia; Respostas é a opção inicial. Ex.: duas rodadas com 58 palavras = 116 respostas, 58 únicos, 2 rodadas. A contagem de respostas vem da migração `20261113233900_flashcard_answers_activity.sql` (só substitui `get_dashboard_activity`); antes dela aplicada, o código completa o campo com 0. Uma rodada que cruza a meia-noite pode aparecer nos dois dias. Recibos anteriores à migração contam para palavras únicas, mas não têm identificador de rodada.

## Dados e publicação

`GET /api/profile/activity` usa apenas a sessão da conta e retorna a semana e até 30 pontos agregados. Os dados são atualizados quando o cabeçalho é montado, ao voltar à aba e a cada minuto com a aba visível. `get_dashboard_activity` é acessível ao papel de serviço.

A migração `20261112231030_dashboard_activity.sql` cria os contadores diários de exercícios e os alimenta a partir das tentativas ainda disponíveis nos últimos 30 dias. Inícios removidos anteriormente pela limpeza do admin não podem ser recuperados. O gatilho mantém os novos totais mesmo depois dessa limpeza. A migração também adiciona o identificador de rodada aos recibos idempotentes de flashcards. Aplique a migração antes de publicar o código.

Para prévias no servidor de desenvolvimento sem Supabase, `scratch/dashboard-activity.json` pode fornecer uma atividade fictícia para uma conta local. O arquivo, ignorado pelo Git, contém `userId`, `activeDays` (datas ISO) e `points` (a mesma estrutura do gráfico). A prévia fica restrita à conta com esse ID.
