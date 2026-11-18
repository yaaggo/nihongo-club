# App de flashcards (Rust): fluidez, teclado de hiragana e mais erradas — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar ao app nativo de flashcards troca de texto em rolagem, resposta visível a cada tecla, teclado de hiragana, menus com mola e gota, e o gráfico/treino das palavras mais erradas, tudo fluido.

**Architecture:** Um motor de molas em Rust (`motion.rs`, porte do `motion.js`) alimenta componentes desenhados à mão com o `Painter` do egui: `roll.rs` (Word roll), `keyboard.rs` (teclado), `menu.rs` (Spring dropdown + folha) e `goo.rs` (gota por sombreador wgpu). Regras puras (kana, mais erradas) ficam em módulos testáveis sem interface. O `app.rs` só guarda estado e chama os componentes.

**Tech Stack:** Rust 2021, eframe/egui 0.29.1 (wgpu), `eframe::egui_wgpu::CallbackTrait`, `windows-sys` 0.59.

**Spec:** [docs/superpowers/specs/2026-11-18-desktop-flashcards-fluidez-design.md](../specs/2026-11-18-desktop-flashcards-fluidez-design.md)

## Global Constraints

- Só `desktop/`. Nada no site nem no servidor.
- Sem comemoração, recompensa, confete, XP, RP ou conquistas.
- Nenhuma ação espera animação: a fase muda na hora; molas só perseguem o alvo.
- Sem molas em movimento, nenhum `request_repaint` (zero quadros parado).
- Física: aceleração `-k (x - t) - c v`, semi-implícita, 4 subpassos por quadro, passo máximo 1/30 s.
- Molas: follow 900/50, lead 620/36, trail 190/19, menu_trail 200/20, pop 520/16, fade 420/32, goo_out 520/26, goo_in 520/34, settle 280/22, soft 260/24, roll 420/26, roll_width 320/30, count 320/24, menu_height 300/23.
- Word roll: sai −1 com 22 ms por letra; entra de 1 para 0 a partir de 60 ms + 28 ms por letra; `y × 105%` da linha; opacidade `1 − |y| × 0,9`; leitura +40 ms; voltar rola para baixo.
- Menu: cascata 0,05 s + 0,045 s por linha.
- Janela: mín. 200 × 88, padrão 340 × 420, faixa abaixo de 190 px; painéis presos abaixo da barra (`BAR_H` = 34).
- Os 12 testes atuais continuam passando; `cargo build` sem avisos novos.
- Commits locais, sem push. Mensagens em português, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Comandos rodam em `desktop/`. Prints de conferência: `NIHONGO_DEMO=<roteiro> NIHONGO_SHOT=<arquivo>.png target/debug/NihongoClimbFlashcards.exe`.

## Review Focus

- **Tecla apertada no meio de uma rolagem ou com o leque aberto**: o estado muda na hora, sem letras presas a meio caminho nem dupla resposta (teste em Task 2 e Task 5).
- **Redimensionar com menu, folha ou leque aberto** (inclusive cruzar 190/300/400 px de altura): nada fica desenhado por cima da barra, nada trava cliques, sem queda (roteiro `resize` + `menu-sheet` em Task 7 e Task 9).
- **Palavra muito longa ou janela estreita (200 px)**: a rolagem encolhe a fonte como hoje e não vaza do recorte; o teclado não estoura o cartão (teste de layout em Task 2 e Task 5).
- **Baralho sem estatísticas ou sem nenhum erro**: o gráfico mostra o texto vazio e "Treinar só estas" não aparece (teste em Task 6).
- **Animações do Windows desligadas**: tudo pula para o fim, sem quadros extras (teste em Task 1).

---

### Task 1: Motor de molas

**Files:**
- Create: `desktop/src/motion.rs`
- Modify: `desktop/src/main.rs` (declarar `mod motion;`; chamar `motion::detect_reduced_motion()` antes de `run_native`)

**Interfaces:**
- Produces:
  - `pub type Preset = (f32, f32);` e `pub mod presets { pub const FOLLOW, LEAD, TRAIL, MENU_TRAIL, POP, FADE, GOO_OUT, GOO_IN, SETTLE, SOFT, ROLL, ROLL_WIDTH, COUNT, MENU_HEIGHT: Preset }` com os valores das Global Constraints.
  - `#[derive(Clone, Debug)] pub struct Spring { pub x: f32, pub v: f32, pub t: f32, k: f32, c: f32, pending: Option<(f32, f32)> }`
  - `Spring::new(x: f32, preset: Preset) -> Spring` (alvo = x)
  - `Spring::aim(&mut self, target: f32, delay: f32)`: delay 0 muda o alvo já; >0 guarda em `pending` e aplica quando o tempo passar.
  - `Spring::step(&mut self, dt: f32)`: consome `pending`, integra em 4 subpassos com `dt.min(1/30)`; com movimento reduzido ligado, `x = t; v = 0`.
  - `Spring::kick(&mut self, velocity: f32)` (soma em `v`), `Spring::snap(&mut self)` (`x = t`, `v = 0`, aplica `pending`).
  - `Spring::settled(&self) -> bool`: `pending.is_none() && (x - t).abs() < 0.001 && v.abs() < 0.01`.
  - `pub fn reduced_motion() -> bool` e `pub fn detect_reduced_motion()` (Windows: `SystemParametersInfoW(SPI_GETCLIENTAREAANIMATION)`, false fora do Windows; guarda num `AtomicBool`; `NIHONGO_REDUCED=1` força ligado para teste).

- [ ] **Step 1: Escrever os testes** em `motion.rs`:
  - `mola_converge`: `Spring::new(0.0, presets::ROLL)`, `aim(1.0, 0.0)`, 60 passos de 1/60 → `settled()` e `(x - 1.0).abs() < 0.001`.
  - `atraso_segura_o_alvo`: `aim(1.0, 0.1)`; após 5 passos de 1/60 `x == 0.0` e `!settled()`; após 60 passos `x ≈ 1.0`.
  - `passo_grande_nao_explode`: `presets::FOLLOW`, passos de 0.5 s × 10 → `x.is_finite()` e |x − 1| < 0.05.
  - `pop_passa_do_alvo`: `presets::POP`, máximo de `x` durante 1 s > 1.02 (há overshoot).
  - `movimento_reduzido_pula`: com o `AtomicBool` ligado por uma função de teste `set_reduced_for_test(true)`, um `step(1/60)` já deixa `x == t`; desligar no fim do teste.
- [ ] **Step 2:** `cargo test motion` → falha (módulo não existe).
- [ ] **Step 3:** Implementar as interfaces acima.
- [ ] **Step 4:** `cargo test` → 17 testes passam; `cargo build` sem avisos novos (marque `#[allow(dead_code)]` só no que as próximas tarefas usam, e remova ao usar).
- [ ] **Step 5: Commit** `feat(desktop): motor de molas igual ao do site`.

---

### Task 2: Word roll na troca de texto

**Files:**
- Create: `desktop/src/roll.rs`
- Modify: `desktop/src/app.rs` (substituir `morph`, `self.morph`, `MORPH_SECS` e a animação em `update`; usar em `study` e `strip`), `desktop/src/demo.rs` (`NIHONGO_ROLL`, roteiro `roll-mid`)

**Interfaces:**
- Consumes: `Spring`, `presets::{ROLL, ROLL_WIDTH}` (Task 1).
- Produces:
  - `#[derive(Clone, Copy, PartialEq)] pub enum RollDir { Up, Down }` (Down = voltar).
  - `#[derive(Clone, Copy, PartialEq)] pub enum FaceFont { Kana, Bold, Regular }`
  - `pub struct WordRoll { words: Vec<RollWord>, width: Spring, key: Option<u64> }` e `struct RollWord { text: Vec<char>, font: FaceFont, letters: Vec<Spring>, leaving: bool, dir: RollDir }`.
  - `WordRoll::new() -> Self`
  - `WordRoll::show(&mut self, key: u64, text: &str, font: FaceFont, dir: RollDir, delay: f32, first: bool)`: se `key` igual ao atual, nada; senão marca as palavras vivas como saindo (alvo `-1` para Up, `+1` para Down, `aim(.., k as f32 * 0.022)`), cria a nova com letras em `+1` (Up) ou `-1` (Down) e `aim(0.0, delay + 0.06 + k as f32 * 0.028)`; `first` = já no lugar. Remove palavras que saíram e estão `settled`.
  - `WordRoll::step(&mut self, dt: f32) -> bool` (true enquanto alguma mola anda).
  - `WordRoll::paint(&mut self, painter: &Painter, center: Pos2, max_w: f32, size: f32, color: Color32, shadow: bool)`: para cada palavra, faz o layout do texto inteiro com `fitted` (fonte reduzida se não couber), pega o x de cada glifo de `galley.rows[0].glyphs`, desenha cada caractere no seu x com `y × 1.05 × altura da linha` e opacidade `1 − |y| × 0.9`, recortado por `painter.with_clip_rect` na faixa vertical da linha (sem recorte lateral). O alvo de `width` é a largura da palavra que entra; as letras são posicionadas a partir de `center.x − width.x / 2`. Alinhamento vertical igual ao `optically_centered` atual (referência "あ" para `Kana`, "x" para os outros).
  - `WordRoll::freeze(&mut self, t: f32)` (só demo): põe cada letra na posição que teria no instante `t` × 0,5 s.
- App: campos `face_roll: WordRoll` e `reading_roll: WordRoll`; chave = hash de `(round_id, pos, revealed, mode)`; direção `Down` quando `revealed` passou de true para false. A leitura usa `delay = 0.04` e só existe quando revelada (chave com texto vazio faz a anterior sair).

- [ ] **Step 1: Testes** em `roll.rs`:
  - `troca_faz_a_antiga_sair_e_a_nova_entrar`: `show(1, "ねこ", Kana, Up, 0.0, true)`, depois `show(2, "gato", Bold, Up, 0.0, false)`; 2 palavras vivas; após 1,5 s de `step(1/60)` sobra só "gato" com todas as letras em `x ≈ 0`.
  - `mesma_chave_nao_reinicia`: `show` duas vezes com a mesma chave → 1 palavra.
  - `voltar_rola_para_baixo`: `show(.., Down, ..)` → a nova começa com letras em `-1` e a velha vai para `+1`.
  - `cascata`: logo após `show(2, "gato", ..)`, depois de 0,07 s a 1ª letra já se moveu (`x < 1`) e a 4ª ainda está em `1.0`.
  - `troca_no_meio_continua_de_onde_esta`: `show(3, ..)` 0,1 s depois de `show(2, ..)` → as letras de "gato" passam a sair a partir da posição atual (nenhuma volta para `1.0`); após 1,5 s só resta a palavra da chave 3.
- [ ] **Step 2:** `cargo test roll` → falha.
- [ ] **Step 3:** Implementar `roll.rs` e trocar no `app.rs`; `update` chama `face_roll.step(dt) | reading_roll.step(dt)` e só pede quadro se true. `NIHONGO_ROLL=<0..1>` chama `freeze`.
- [ ] **Step 4:** `cargo test` passa; prints `ask`, `reveal`, `roll-mid`, `typed`, faixa (`NIHONGO_SIZE=340x104`) e `NIHONGO_SIZE=200x420` com palavra longa: a palavra fica centrada, sem vazar para o contador nem para o campo.
- [ ] **Step 5: Commit** `feat(desktop): troca de texto rolando letra por letra`.

---

### Task 3: Resposta visível a cada tecla

**Files:**
- Modify: `desktop/src/ui.rs` (`key_cap`, `key_row`, `hit`, `toggle`), `desktop/src/app.rs` (`act`, `keyboard`, placar, barra, erro), `desktop/src/demo.rs` (roteiro `keys-press`)

**Interfaces:**
- Consumes: `Spring`, `presets::{POP, COUNT, SETTLE, FADE}`.
- Produces:
  - `pub struct KeyPulse { press: Spring, pop: Spring }` com `KeyPulse::new()`, `trigger(&mut self)` (`press` vai a 1 e volta a 0 com `aim(0.0, 0.08)`; `pop.kick(6.0)`), `step(&mut self, dt) -> bool`.
  - `key_cap(p, left_center, label, tone, pulse: Option<&KeyPulse>) -> f32`: afunda `1.5 × press.x` px, sombra encolhe junto, escala `1 + 0.08 × (pop.x - 1)` em volta do centro; borda acende na cor do tom com `press.x`.
  - `key_row(p, center, keys: &[(&str, &str, Option<Color32>)], pulses: &KeyPulses)` com `pub struct KeyPulses { pub left: KeyPulse, pub up: KeyPulse, pub right: KeyPulse, pub enter: KeyPulse }` e `KeyPulses::get(label) -> Option<&KeyPulse>`.
  - `pub struct CountRoll { value: u32, spring: Spring }` com `set(&mut self, n: u32)` (alvo = n), `step`, e `paint(p, pos, font, color)` desenhando cada dígito como coluna que rola (dígito atual e o próximo, deslocados pela fração).
  - `pub struct Shake { s: Spring }` com `trigger()` (`kick(-260.0)`, alvo 0, preset `SETTLE`), `offset() -> f32` limitado a ±6 px.
  - `hit` e `toggle` passam a usar a mola `FADE` (guardada em `ctx.data` por id) no lugar de `animate_bool_with_time`.
- App: `pulses: KeyPulses`, `score_ok: CountRoll`, `score_err: CountRoll`, `progress: Spring` (`SETTLE`), `shake: Shake`. `act()` dispara o pulso da ação (inclusive por atalho global); Enter dispara `enter`. Erro (`record(false, ..)`) chama `shake.trigger()`.

- [ ] **Step 1: Testes** em `ui.rs`: `pulso_afunda_e_volta` (após `trigger`, `press.x` chega perto de 1 em ~0,08 s e volta a < 0,01 em 0,6 s); `contador_gira_ate_o_valor` (`set(3)` depois de 1 s → `spring.x ≈ 3`); `tremida_e_curta` (após `trigger`, |offset| ≤ 6 sempre e `settled` em 0,6 s).
- [ ] **Step 2:** `cargo test` → falha.
- [ ] **Step 3:** Implementar e ligar no app.
- [ ] **Step 4:** `cargo test` passa; print `keys-press` (→ afundada e verde); `typed-wrong` mostra a palavra no lugar depois de assentar.
- [ ] **Step 5: Commit** `feat(desktop): teclas, placar e barra respondem com mola`.

---

### Task 4: Regras do teclado de kana e kana liberados

**Files:**
- Create: `desktop/src/kana.rs`

**Interfaces:**
- Produces (porte de `src/components/kana-keyboard/layout.ts`, `kana-input.ts`, `learned.ts`):
  - `pub struct KanaRow { pub id: &'static str, pub face: char, pub choices: &'static [(char, &'static str)] }` e `pub const KANA_ROWS: [KanaRow; 10]` (linhas a k s t n h m y r w; w = わ を ん).
  - `#[derive(Clone, Copy, PartialEq)] pub enum KeyKind { Row(usize), Dakuten, Small, Back }` e `pub struct KeySpec { pub kind: KeyKind, pub face: &'static str, pub col: u8, pub row: u8, pub col_span: u8, pub row_span: u8 }` com `pub const KEYS: [KeySpec; 13]` igual à grade do site.
  - `pub fn append_kana(value: &str, ch: char, max: usize) -> String`, `pub fn backspace(value: &str) -> String`, `pub fn cycle_mark(value: &str) -> String`, `pub fn toggle_small(value: &str) -> String` (ciclos e pares iguais aos de `kana-input.ts`).
  - `pub struct Learned { pub chars: HashSet<char>, pub mark: bool, pub small: bool }` e `pub fn learned_from_words(words: &[FlashWord]) -> Learned`: `chars` = todo caractere hiragana dos `kana` das palavras, mais o kana "inteiro" de onde vêm っ ゃ ゅ ょ (つ や ゆ よ) e a base de cada kana com marca (が → か); `mark` = algum kana com ゛ ou ゜; `small` = algum っ ゃ ゅ ょ.
  - `pub fn tooltip(kind: KeyKind) -> &'static str` ("Pequeno っ ゃ" para `Small`, "wa · wo · n" para a linha w, "" para o resto).

- [ ] **Step 1: Testes**: `ciclo_da_marca` (か→が→か; は→ば→ぱ→は; あ fica あ); `pequeno_alterna` (つ↔っ, や↔ゃ, か fica か); `apagar_e_limite` (`backspace("ねこ") == "ね"`, `backspace("") == ""`, `append_kana` respeita `max`); `liberados_das_palavras` (palavras がっこう e ねこ → `chars` contém が, か, っ, つ, こ, う, ね; `mark == true`; `small == true`; palavra só あい → `mark == false`, `small == false`); `grade_igual_ao_site` (13 teclas; `KEYS[11]` é `Back` com `row_span == 2`; `KEYS[12]` é a linha w com `col_span == 3`).
- [ ] **Step 2:** `cargo test kana` → falha.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `cargo test` passa.
- [ ] **Step 5: Commit** `feat(desktop): regras do teclado de kana`.

---

### Task 5: Teclado de hiragana na tela

**Files:**
- Create: `desktop/src/keyboard.rs`
- Modify: `desktop/src/app.rs` (`answer_field`, `submit`, `study`, menu ≡, `save`/`new`), `desktop/src/ui.rs` (ícone ⌫ `icon_backspace`), `desktop/src/demo.rs` (`keyboard`, `keyboard-fan`, `keyboard-typed`)

**Interfaces:**
- Consumes: `kana::{KEYS, KANA_ROWS, KeyKind, Learned, append_kana, backspace, cycle_mark, toggle_small, tooltip}`, `deck::romaji_to_kana`, `Spring`, `presets::{LEAD, TRAIL, GOO_OUT, GOO_IN, POP, FADE}`.
- Produces:
  - `pub struct KanaKeyboard { highlight: [Spring; 4] /* left, right, top, bottom */, fan: Option<usize>, bubbles: Vec<[Spring; 3]> /* x, y, scale */, pops: Vec<Spring>, pressed: Option<(usize, Pos2)>, repeat: Option<Instant> }`
  - `KanaKeyboard::new() -> Self`
  - `pub const KEYBOARD_MIN_BODY_H: f32 = 236.0;` (altura mínima do corpo do cartão para mostrar o teclado; abaixo disso, campo de texto)
  - `pub enum KeyboardOutcome { None, Changed, Submit }`
  - `KanaKeyboard::show(&mut self, ui: &mut Ui, rect: Rect, learned: &Learned, value: &mut String, enabled: bool) -> KeyboardOutcome`: desenha a grade 4 × 4 de `kana::KEYS` em `rect` (o ⌫ ocupa as linhas 3–4 da coluna 4; o ✓ não faz parte da grade: fica à direita da palavra montada, no lugar do botão ✓ do campo de hoje); tooltip de `kana::tooltip` só no 小 e na linha w, acima da tecla em hover; hover move o realce com `LEAD`/`TRAIL`; clique numa linha abre o leque (bolhas em volta da tecla, `aim` com 18 ms entre bolhas, preset `GOO_OUT`; fechar com `GOO_IN`); clique de novo fecha; arrastar a partir da tecla e soltar numa bolha escolhe; kana fora de `learned.chars` apagado e sem toque; ⌫ segurado repete a cada 70 ms após 350 ms; `enabled == false` (fase Right/Wrong) desenha apagado e não responde.
  - `KanaKeyboard::paint_word(&mut self, painter, rect: Rect, value: &str, tone: Color32)`: faixa da palavra montada; cada kana novo entra com `POP`.
  - `KanaKeyboard::close_fan(&mut self)` e `KanaKeyboard::step(&mut self, dt) -> bool`.
- App: campo `kana_keyboard: bool` (lembrado em `kana_keyboard`, padrão `true`), `keyboard: KanaKeyboard`, `learned: Learned` (recalculado ao receber o baralho). Usa o teclado quando `writing && dir == PtRo && kana_keyboard && body.height() >= KEYBOARD_MIN_BODY_H`; nesse caso a palavra da pergunta usa `size = 36.0` e a leitura só aparece revelada. Teclado físico continua: texto digitado (`Event::Text`) passa por `romaji_to_kana` e vai para `input`; Backspace usa `kana::backspace`; Enter confere. Menu ≡ ganha a linha "Teclado de kana" (liga/desliga, detalhe "ligado"/"desligado").

- [ ] **Step 1: Testes** em `keyboard.rs` (lógica sem pintar, via funções puras extraídas): `fn fan_targets(key_rect: Rect, count: usize, bounds: Rect) -> Vec<Pos2>` — `bolhas_ficam_dentro` (com `bounds` = cartão de 340 × 420 e cada tecla da grade, todas as posições ficam dentro de `bounds` e acima de `BAR_H`); `fn grid_rects(rect: Rect) -> [Rect; 13]` — `grade_cabe` (em `rect` de 300 × 150 nenhuma tecla sai de `rect` e teclas não se sobrepõem); `fn choice_at(fan: &[Pos2], p: Pos2, radius: f32) -> Option<usize>` — `soltar_na_bolha` (ponto a 5 px do centro da 2ª bolha → `Some(1)`, longe de todas → `None`).
- [ ] **Step 2:** `cargo test keyboard` → falha.
- [ ] **Step 3:** Implementar e ligar no app.
- [ ] **Step 4:** `cargo test` passa; prints `keyboard`, `keyboard-fan` (leque de か aberto), `keyboard-typed` (ねこ montado e conferido, verde), `NIHONGO_SIZE=340x360` com teclado (volta ao campo de texto) e faixa com escrita (desliga como hoje).
- [ ] **Step 5: Commit** `feat(desktop): teclado de hiragana para responder`.

---

### Task 6: Palavras mais erradas (regra e filtro)

**Files:**
- Modify: `desktop/src/deck.rs`, `desktop/src/app.rs` (`apply_modules`, novo filtro)

**Interfaces:**
- Produces:
  - `pub struct Missed { pub word: usize, pub wrong: u32, pub seen: u32, pub rate: f32 }`
  - `pub fn missed_ranking(words: &[FlashWord], stats: &HashMap<String, WordStat>) -> Vec<Missed>`: só `wrong >= 1`; ordena por `(wrong + 1) / (seen + 2)` desc, depois `wrong` desc, depois `last_wrong_at` mais recente; `rate = wrong / seen`.
  - App: `missed_only: Option<Vec<String>>` (ids, até 10, calculados ao ligar). `apply_modules` usa esse filtro no lugar dos módulos quando `Some`. `fn train_missed(&mut self)` e `fn train_all(&mut self)`.

- [ ] **Step 1: Testes**: `mais_erradas_ordem` (A 3/4, B 1/1, C 0/5, D 2/10 → ordem A, B, D; C fora); `empate_desfaz_pelo_erro_recente`; `sem_estatisticas_vazio` (`missed_ranking(&words, &HashMap::new()).is_empty()`).
- [ ] **Step 2:** `cargo test deck` → falha.
- [ ] **Step 3:** Implementar a regra e o filtro.
- [ ] **Step 4:** `cargo test` passa.
- [ ] **Step 5: Commit** `feat(desktop): regra das palavras mais erradas`.

---

### Task 7: Menus em mola (Spring dropdown e folha)

**Files:**
- Create: `desktop/src/menu.rs`
- Modify: `desktop/src/app.rs` (substituir `popup`, `row` e `panels`; `Panel` ganha `Missed`), `desktop/src/demo.rs` (`menu-sheet`, `missed`, `missed-train`)

**Interfaces:**
- Consumes: `Spring`, `presets::{MENU_HEIGHT, LEAD, MENU_TRAIL, FADE, SOFT, SETTLE}`, `deck::missed_ranking`.
- Produces:
  - `pub enum Placement { Dropdown { anchor: Pos2, width: f32 }, Sheet }`
  - `pub struct SpringMenu { height: Spring, rows: Vec<Spring> /* cascata */, hl_top: Spring, hl_bottom: Spring, focus: Option<usize>, open: bool }` com `open(&mut self, rows: usize)` (cascata `aim(1.0, 0.05 + 0.045 × i)`), `close(&mut self)` (inverso, sem atraso), `is_visible(&self) -> bool`, `step(dt) -> bool`.
  - `pub fn placement(window: Rect, wanted_h: f32) -> Placement`: `Sheet` quando a área abaixo da barra tem menos que `wanted_h + 12`; senão `Dropdown`.
  - `SpringMenu::show<R>(&mut self, ctx, id: &str, placement: Placement, bounds: Rect, add: impl FnOnce(&mut MenuUi) -> R) -> (R, Rect)` onde `MenuUi` oferece `row(title, detail, icon) -> Response` (registra a linha para o destaque e a cascata) e `ui(&mut self) -> &mut Ui` para conteúdo livre (lista de módulos, gráfico). Teclado: ↑/↓ movem `focus`, Enter clica a linha em foco, Esc devolve `Escape` para o app fechar o painel interno primeiro.
  - Folha: sobe de baixo do cartão (`SOFT`), ocupa `bounds`, tem "← Voltar" quando é painel interno.
  - Painel "Mais erradas": até 8 linhas com kana, significado, barra (largura = `rate`, cresce com `SETTLE` em cascata) e "errou W de S"; vazio → "Você ainda não errou nenhuma palavra."; botão "Treinar só estas" (some se vazio). Com o filtro ligado, a linha do menu vira "Treinar todas" e o chip do modo mostra um ponto vermelho.
- Faixa compacta: o ≡ pede o tamanho normal com o tamanho animado (Task 9) e abre quando a altura passar de `PANEL_MIN_H`.

- [ ] **Step 1: Testes** em `menu.rs`: `cascata_em_ordem` (após `open(4)` e 0,1 s, `rows[0].x > rows[3].x`); `folha_quando_nao_cabe` (`placement(Rect 340×260, 220)` → `Sheet`; `Rect 340×420` → `Dropdown`); `fechar_esconde` (após `close` e 0,6 s, `!is_visible()`).
- [ ] **Step 2:** `cargo test menu` → falha.
- [ ] **Step 3:** Implementar e trocar os painéis no app (menu ≡, modo, módulos, mais erradas).
- [ ] **Step 4:** `cargo test` passa; prints `menu`, `mode`, `modules`, `missed`, `missed-train`, `menu-sheet` (`NIHONGO_SIZE=340x260`); roteiro `strip-menu` sem travar; clicar fora e Esc fecham.
- [ ] **Step 5: Commit** `feat(desktop): menus em mola e painel das mais erradas`.

---

### Task 8: Gota (goo) entre o menu e o painel

**Files:**
- Create: `desktop/src/goo.rs`, `desktop/src/goo.wgsl`
- Modify: `desktop/src/menu.rs` (painel interno nasce da linha), `desktop/src/demo.rs` (`menu-goo`)

**Interfaces:**
- Consumes: `eframe::egui_wgpu::{CallbackTrait, Callback, CallbackResources, ScreenDescriptor}`, `eframe::wgpu`, `SpringMenu`.
- Produces:
  - `pub struct GooShape { pub rect: Rect, pub radius: f32 }`
  - `pub fn goo_available(frame: &eframe::Frame) -> bool` (há `wgpu_render_state`); guardado no app na primeira chamada.
  - `pub fn init(render_state: &egui_wgpu::RenderState)`: cria o pipeline (uniform com até 4 formas, cor, raio de união `k = 16.0` px, `pixels_per_point`) e guarda em `callback_resources`.
  - `pub fn paint_goo(painter: &Painter, area: Rect, shapes: &[GooShape], fill: Color32, stroke: Color32)`: adiciona `egui_wgpu::Callback::new_paint_callback(area, GooCallback { .. })`.
  - `goo.wgsl`: SDF de retângulo arredondado por forma, união `smin(a, b, k)` polinomial, preenchimento com borda de 1 px antialiased (`smoothstep` em ±0,5 px).
  - No menu: o painel interno começa como forma do tamanho da linha clicada e cresce com `GOO_OUT` até o tamanho final; as duas formas (menu e painel) são desenhadas juntas pelo goo enquanto a distância entre elas < 16 px; o conteúdo do painel é recortado pelo retângulo atual.
  - Sem `goo_available`, `paint_goo` desenha cada forma com `rect_filled` (sem gota) e o painel cresce só com mola de escala e opacidade.

- [ ] **Step 1: Teste** em `goo.rs` da função pura `fn smin(a: f32, b: f32, k: f32) -> f32` espelhada do WGSL: `uniao_suave` (`smin(0, 0, 16) < 0`, `smin(5, 100, 16) == 5`, `smin(a, b, 16) <= a.min(b)`).
- [ ] **Step 2:** `cargo test goo` → falha.
- [ ] **Step 3:** Implementar o pipeline e ligar no menu.
- [ ] **Step 4:** `cargo test` passa; print `menu-goo` mostra a gota ligando a linha "Módulos" ao painel; `NIHONGO_NO_GOO=1` força o caminho sem gota e o painel abre normalmente.
- [ ] **Step 5: Commit** `feat(desktop): painel sai do menu como gota`.

---

### Task 9: Tamanho animado, fluidez e documentação

**Files:**
- Modify: `desktop/src/app.rs` (`set_compact` animado, repintura só com movimento), `docs/FLASHCARDS.md`, `docs/AI_CONTEXT.md` (uma linha no índice, se mudar o resumo)

**Interfaces:**
- Consumes: todos os componentes acima.
- Produces:
  - `window_h: Option<Spring>` (preset `SOFT`): `set_compact` passa a aim do tamanho; a cada quadro, se a mola andou ≥ 1 px e passaram 16 ms, envia `InnerSize` com o canto superior esquerdo parado (mesmo cuidado do arraste atual). O arraste do canto cancela a mola.
  - `fn animating(&self) -> bool` = OR de todos os `step` do quadro; `update` só chama `ctx.request_repaint()` quando true.

- [ ] **Step 1:** Implementar o tamanho animado e a repintura condicional.
- [ ] **Step 2:** No build `release-check`, rodar os roteiros `resize`, `shrink`, `minimize`, `strip-writing`, `strip-menu`, `menu-sheet` → todos saem com código 0; com `NIHONGO_REDUCED=1`, `reveal` fotografa a resposta já no lugar.
- [ ] **Step 3:** Conferir parado: com a janela sem interação por 2 s, nenhum quadro novo (log de debug temporário contando `update` por segundo; remover depois).
- [ ] **Step 4:** Atualizar `docs/FLASHCARDS.md` (seção do app nativo): rolagem, teclas, teclado de kana, menus, gota, mais erradas, janela pequena, roteiros novos de demo, e que a janelinha do site não acompanha mais o app.
- [ ] **Step 5:** `cargo test` passa; `cargo build --release` sem avisos; commit `feat(desktop): tamanho animado e documentação da fluidez`.
