# App de flashcards (Rust): fluidez, teclado de hiragana e palavras mais erradas

Data: 18/11/2026 · Área: `desktop/` (só o app nativo) · Doc da área: [FLASHCARDS.md](../../FLASHCARDS.md)

## Por que

O dono faz os flashcards todo dia, mas sente que faltam estímulos visuais **durante** o estudo. Ele quer que cada toque e cada troca de texto pareçam vivos, com a mesma sensação de mola do teclado de kana e do menu da foto do site. Também quer ver quais palavras mais erra e poder treinar só com elas.

## Objetivos

1. **Troca de texto em rolagem (Word roll)**: pergunta ⇄ resposta e uma carta → a próxima trocam letra por letra, na janela inteira e na faixa compacta.
2. **Resposta visível a cada tecla**: as teclas ← ↑ → desenhadas no cartão afundam e dão um pulo quando a tecla é apertada (também pelos atalhos globais); os números do placar giram; a barra de progresso anda com mola; o erro dá uma tremida curta.
3. **Teclado de hiragana** para responder em Português → romaji, no formato do teclado do site (4 × 4, leque em gota, realce que estica entre as teclas).
4. **Menus no padrão do menu da foto do site** (Spring dropdown + painel que sai como gota), com solução para a janela pequena.
5. **Palavras mais erradas**: gráfico com as que você mais erra e o filtro "Treinar só estas".
6. **Tudo fluido**: nada espera a animação; o app dorme quando nada se mexe.

## Fora do escopo

- Comemoração, tela de recompensa, confete, XP, RP e conquistas. **Pedido explícito do dono: nada disso.**
- A janelinha do site (`/flashcards/mini`) e o servidor. Por enquanto só o app Rust. A janelinha deixa de ser idêntica ao app, e a doc deve dizer isso.
- Voz japonesa no app (fica para depois).

## Anti-objetivos (não pode acontecer)

- Animação que atrase a resposta. A tecla vale na hora e o desenho alcança depois. A rolagem nunca bloqueia ←/→/Enter.
- Voltar a cair ao redimensionar, ou piscar na troca de tamanho.
- Gastar processador parado: sem molas em movimento, o app não pede quadros novos.
- Painel por cima da barra que trava os cliques (bug já resolvido; não pode voltar).

## Restrições

- egui/eframe 0.29 com wgpu; tudo desenhado à mão com o `Painter`, como hoje.
- A lógica da rodada, da fila e da conferência continua igual, e os 12 testes atuais continuam passando.
- A janela vai de 200 × 88 até qualquer tamanho; padrão 340 × 420; faixa abaixo de 190 px de altura.
- Atualizar o `docs/FLASHCARDS.md` com o estado final; o modo de demonstração (`NIHONGO_DEMO`) ganha um roteiro para cada estado novo.

## Caminhos considerados

1. **Continuar no egui e portar o motor de molas do site para Rust** (escolhido pelo dono). Mantém o `.exe` leve, sempre por cima e sem navegador; tudo é reescrito em Rust com a mesma física e os mesmos números.
2. Trocar a tela por uma página web embutida (WebView2) e reaproveitar os componentes React. Descartado: dependência do navegador embutido, app mais pesado, e o que já funciona em Rust (redimensionar, faixa, atalhos) teria que ser refeito.
3. Outra biblioteca de interface em Rust (Slint, Iced). Descartado: refaz tudo sem ganhar o visual do site.

## Desenho

### 1. Motor de molas (`src/motion.rs`, novo)

Porte do `motion.js` das referências (designbookmark.com/motion-src/shared), igual ao `src/components/kana-keyboard/springs.ts`:

- `Spring { x, v, t, k, c }`, aceleração `-k (x - t) - c v`, integração semi-implícita, **4 subpassos por quadro**, passo máximo 1/30 s.
- `settled()` quando |x − t| e |v| ficam abaixo de um limiar; o app só chama `request_repaint` enquanto houver mola em movimento ou tarefa agendada.
- Agenda `after(segundos, ação)` para as cascatas (pode ser uma fila de `(Instant, alvo)` aplicada a cada quadro).
- Presets iguais ao `tokens.css`/`springs.ts`: `follow 900/50`, `lead 620/36`, `trail 190/19` (menu: `200/20`), `pop 520/16`, `fade 420/32`, `gooOut 520/26`, `gooIn 520/34`, `settle 280/22`, `soft 260/24`, `roll 420/26` (letras), `roll_width 320/30`, `count 320/24` (dígitos), `menu_height 300/23`.
- **Reduzir movimento**: se o Windows estiver com animações desligadas (`SPI_GETCLIENTAREAANIMATION`), as molas pulam direto para o alvo.

### 2. Word roll (substitui o `morph` atual)

Referência: designbookmark.com/motion#db-word-roll. Cada caractere (kana ou letra) tem uma mola `roll 420/26` com posição 1 = abaixo, 0 = no lugar, −1 = acima.

- **Sai**: cada letra vai para −1, com 22 ms entre letras.
- **Entra**: começa em 1 e vai para 0, primeiro aos 60 ms e depois a cada 28 ms.
- **Desenho**: deslocamento vertical de `y × 105%` da altura da linha, opacidade `1 − |y| × 0,9`, recorte só em cima e embaixo da linha (a palavra não vaza para o contador nem para o campo).
- **Largura**: o centro da palavra é a referência; a largura ocupada anda com a mola `320/30`, e as letras são posicionadas a partir dela, para que uma palavra curta trocando por uma longa "estique" em vez de pular.
- **Quando**: revelar (↑, Enter, acerto/erro), voltar (↑ de novo) e passar para a próxima carta. **Voltar rola para baixo** (sai para +1, entra de −1), para a pessoa sentir que desfez. É uma escolha de desenho; o dono pode trocar.
- A linha da leitura ("ねこ · neko") entra rolando junto, com atraso de mais 40 ms.
- Mantém o alinhamento óptico atual (centro da tinta na horizontal; altura de "x"/"あ" na vertical) e o encolhimento da fonte quando a palavra não cabe.
- Na faixa compacta, o mesmo efeito, com a fonte menor.
- Tecla apertada no meio da rolagem: o estado muda na hora e as molas mudam de alvo (sem esperar o fim).

### 3. Resposta visível a cada tecla

- **Teclas desenhadas** (← ↑ → e Enter, no cartão e na faixa): ao apertar (teclado local ou atalho global), a tecla afunda 1,5 px (sombra encolhe) e dá um pulo de escala com `pop 520/16`; a borda acende na cor da ação (vermelho ←, verde →) por um instante.
- **Placar**: cada dígito é uma coluna que gira até o valor novo (`count 320/24`); o chip dá um leve pulo.
- **Barra de progresso**: mola `settle 280/22` no lugar da animação linear.
- **Erro**: a palavra treme na horizontal (impulso na velocidade de uma mola `settle`, amplitude ~6 px, assenta em ~0,3 s). O brilho verde/vermelho da borda continua como está.
- **Hover** dos botões continua, agora com mola `fade` em vez de tempo fixo.

### 4. Teclado de hiragana

Porte do teclado do site (`src/components/kana-keyboard/`: `layout.ts`, `kana-input.ts`, `learned.ts`, `KanaKeyboard.tsx`) para `src/keyboard.rs`.

- **Quando aparece**: escrita ligada e carta em Português → romaji (modos PT → あ e "os dois"). Na carta Japonês → Português continua o campo de texto.
- **Preferência**: menu ≡ → "Teclado de kana" liga/desliga (padrão ligado, lembrado em `kana_keyboard`). Desligado, fica o campo de texto com conversão ao vivo, como hoje.
- **Grade 4 × 4** igual ao site: `あ か さ ゛゜ / た な は 小 / ま や ら ⌫ / わ(3 colunas) ⌫(2 linhas)`. Abaixo do teclado, ou ao lado do ⌫, o botão ✓ confere (o egui não tem o Confirmar da questão do site; o ✓ do campo atual vira a ação do teclado).
- **Palavra montada**: faixa no lugar do campo de texto, com o kana entrando com `pop` a cada toque e o ⌫ tirando o último com a mola de saída. Depois de conferir, a faixa fica verde ou vermelha como o campo de hoje, e "Você escreveu…" continua embaixo.
- **Leque**: clicar numa linha abre as bolhas em gota (`gooOut 520/26`, 18 ms entre bolhas; fecha com `gooIn`). Clicar de novo na mesma tecla fecha. Apertar, arrastar até o kana e soltar também escolhe (flick). O leque pode subir por cima da palavra, mas nunca por cima da barra da janela.
- **Realce**: um retângulo arredondado que estica entre as teclas no hover (borda da frente `lead 620/36`, de trás `trail 190/19`), como o Morph tooltip do site. Tooltip só no 小 ("Pequeno っ ゃ") e no わ ("wa · wo · n").
- **Regras**: ゛゜ gira o último kana (か → が; は → ば → ぱ → は); 小 alterna (つ ↔ っ, や ↔ ゃ); ⌫ segurado repete; limite de 512 caracteres.
- **Teclado físico continua valendo**: digitar romaji converte ao vivo na palavra montada; Backspace apaga; Enter confere. As setas não abrem o teclado na tela.
- **Kana liberados**: o app não recebe a lista de kana aprendidos. Ela é calculada a partir dos kana de **todas** as palavras do baralho (`all_words`, não só as do filtro). Os kana fora dela aparecem apagados e sem toque; uma linha sem nenhum kana liberado fica apagada inteira. ゛゜ só fica ativo se algum kana liberado tem marca (が, ぱ…), e 小 só se aparece っ/ゃ/ゅ/ょ (mesma regra de `learned.ts`).
- **Espaço**: com o teclado, a palavra da pergunta usa uma fonte menor (cerca de 36 px) e a linha da leitura só aparece depois de conferir. Se a área do cartão não tiver altura para o teclado (janela abaixo de ~400 px de altura), usa o campo de texto automaticamente e volta ao teclado quando houver espaço, como a escrita faz na faixa.

### 5. Menus no padrão do site

Vale para o menu ≡, o seletor de modo (chip "日 → PT") e os painéis que saem do menu (Módulos e Mais erradas).

- **Spring dropdown** (designbookmark.com/motion#db-spring-dropdown, igual ao menu da foto): altura em mola `300/23`; linhas caindo em cascata (0,05 s + 0,045 s por linha, `fade`); destaque do hover que estica entre as linhas (frente `620/36`, trás `200/20`). Fechar faz o caminho inverso, mais rápido.
- **Teclado**: ↑/↓ andam pelos itens com o destaque, Enter escolhe e Esc fecha (primeiro o painel de dentro, depois o menu). Enquanto um menu estiver aberto, as setas não mexem na carta, como hoje.
- **Painel que sai como gota**: Módulos e Mais erradas saem da própria linha do menu como uma gota (goo) e se separam dela. O efeito goo é desenhado por um **sombreador wgpu** (callback do eframe), com união suave (`smooth min`) das formas arredondadas do menu e do painel, sem desfoque. O conteúdo do painel fica parado e é recortado pela forma da gota. Posição: ao lado do menu se couber, senão embaixo dele, dentro da área abaixo da barra.
- **Janela pequena**:
  - Altura entre 190 e ~300 px (sem espaço para menu e painel): o menu vira uma **folha** que sobe de dentro do cartão (`soft 260/24`), ocupando a área do cartão, com "← Voltar" para sair de um painel interno. Não muda o tamanho da janela.
  - Faixa compacta (abaixo de 190 px): não há área de cartão. O ≡ faz a janela crescer para o tamanho normal (como hoje), mas com o tamanho animado por mola em vez de um pulo (no máximo um pedido de tamanho por quadro, com o canto superior esquerdo parado, o mesmo cuidado do redimensionamento atual), e a folha abre quando houver altura.
  - Os painéis nunca cobrem os botões da barra (`constrain_to` continua).

### 6. Palavras mais erradas

- **Pontuação de erro** de uma palavra (das estatísticas locais, que já se atualizam a cada resposta): só entram palavras com `wrong ≥ 1`. Ordem: taxa suavizada `(wrong + 1) / (seen + 2)` (maior primeiro), depois `wrong`, depois o erro mais recente (`last_wrong_at`). Função pura em `deck.rs`, com testes.
- **Gráfico** (menu ≡ → "Mais erradas"; painel em gota ou folha, conforme o tamanho da janela): as até 8 piores, uma por linha, com o kana, o significado, uma barra da taxa de erro e "errou 3 de 5". As barras crescem em cascata com `settle`. Sem nenhum erro registrado: "Você ainda não errou nenhuma palavra."
- **"Treinar só estas"**: botão no fim do painel. Liga um filtro de rodada com as até **10** palavras de maior pontuação, calculadas na hora de ligar e fixas até desligar. Rodada, envio das respostas e regras continuam iguais.
- **Indicação**: com o filtro ligado, o chip do modo ganha um selo "Mais erradas" (ou um ponto vermelho) e o menu mostra "Treinar todas" para desligar. O filtro de módulos fica guardado e volta ao desligar. O filtro não é lembrado ao fechar o app.
- Os dados são por palavra (o servidor não guarda por direção).

### 7. Fluidez e desempenho

- Quadros só enquanto houver mola em movimento, tarefa agendada, hover em transição ou rolagem; parado, zero quadros (como hoje).
- Nenhum estado espera a animação: a fase muda na hora e as molas perseguem o alvo novo.
- Testar no build otimizado com verificações (`release-check`) e com os roteiros de robustez (redimensionar, encolher, minimizar, faixa).

### 8. Modo de demonstração e testes

- Roteiros novos: `roll-mid` (meio da rolagem), `keyboard` (teclado aberto), `keyboard-fan` (leque aberto), `keyboard-typed`, `menu-sheet` (folha com a janela baixa), `menu-goo` (painel Módulos saindo), `missed` (gráfico), `missed-train` (filtro ligado), `keys-press` (tecla afundada). `NIHONGO_MORPH` vira `NIHONGO_ROLL=<0..1>` para congelar a rolagem.
- Testes unitários: mola (converge, `settled`, 4 subpassos), regras do teclado (゛゜, 小, ⌫), kana liberados a partir das palavras, pontuação das mais erradas.
- Conferir os prints na janela inteira, na faixa e com a janela baixa (≈ 260 px de altura).

## Deixado para quem constrói

- Divisão dos arquivos (`motion.rs`, `roll.rs`, `keyboard.rs`, `menu.rs`, `goo.wgsl`) e como o `app.rs` passa a usá-los.
- Limiar exato de `settled()`, tamanhos finos das teclas e da fonte com o teclado, desde que caibam em 340 × 420.
- Se o sombreador goo falhar ao iniciar (placa sem suporte), desenhar o painel sem a gota (só com mola de escala e opacidade), sem quebrar nada.
