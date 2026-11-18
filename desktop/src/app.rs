//! Janela e rodada. Mesmo comportamento da janelinha do site (`/flashcards/mini`):
//! escrevendo (Enter confere) ou no modo de confiança (↑ revela/volta, → acertei, ← não sei: a mão não sai das setas).
//! Ctrl+Alt+→ ← ↑ funcionam com outro programa em foco; Ctrl+Alt+N minimiza/restaura.

use crate::api::{self, Api, PendingReview, Request, Response};
use crate::audio::Sfx;
use crate::deck::{self, Direction, FlashWord, Mode, Module, WordStat};
use crate::roll::{FaceFont, RollDir, WordRoll};
use crate::motion::{presets, Spring};
use crate::kana::{self, Learned};
use crate::keyboard::{KanaKeyboard, KEYBOARD_MIN_BODY_H};
use crate::menu::{use_sheet, MenuUi, SpringMenu, MENU_FILL, MENU_STROKE};
use crate::goo::{self, GooShape};
use crate::ui::*;
use egui::{pos2, vec2, Align2, Color32, CursorIcon, Key, Pos2, Rect, Sense, Stroke, TextureHandle};
use global_hotkey::hotkey::{Code, HotKey, Modifiers};
use global_hotkey::{GlobalHotKeyEvent, GlobalHotKeyManager, HotKeyState};
use rand::rngs::ThreadRng;
use std::collections::HashMap;
use std::sync::mpsc::{channel, Receiver};
use std::time::{Duration, Instant};

const BAR_H: f32 = 34.0;
/// Mesmo raio do arredondamento nativo do Windows 11 (8 px).
const RADIUS: f32 = 8.0;
/// Abaixo desta altura a janela vira a faixa compacta.
const STRIP_BELOW: f32 = 190.0;
const FULL_SIZE: [f32; 2] = [340.0, 420.0];
const STRIP_SIZE: f32 = 104.0;
/// Acertou digitando: tempo para ler o "Certo!". Acertou no modo de confiança: só o brilho verde.
const ADVANCE_TYPED: Duration = Duration::from_millis(850);
const ADVANCE_SELF: Duration = Duration::from_millis(320);

#[derive(Clone, Copy, PartialEq)]
enum Phase { Asking, Right, Wrong, Summary }
#[derive(Clone, Copy, PartialEq)]
pub enum Action { Right, Left, Reveal, ToggleWindow }
#[derive(Clone, Copy, PartialEq)]
pub enum Panel { None, Mode, Menu, Modules, Missed }
enum Screen { Login, Loading, Study, Failed(String) }
#[derive(Clone, Copy)]
enum MsgAction { Retry, AllModules }

/// Teclas modificadoras dos atalhos globais. Ctrl+Alt+setas é o atalho de girar a tela em muitos drivers de vídeo Intel:
/// se o Windows recusar (ou a pessoa escolher no menu), usa Ctrl+Alt+Shift.
#[derive(Clone, Copy, PartialEq, Debug, serde::Serialize, serde::Deserialize)]
pub enum Combo { CtrlAlt, CtrlAltShift }
impl Combo {
    fn mods(self) -> Modifiers { match self { Combo::CtrlAlt => Modifiers::CONTROL | Modifiers::ALT, Combo::CtrlAltShift => Modifiers::CONTROL | Modifiers::ALT | Modifiers::SHIFT } }
    pub fn label(self) -> &'static str { match self { Combo::CtrlAlt => "Ctrl + Alt", Combo::CtrlAltShift => "Ctrl + Alt + Shift" } }
    fn short(self) -> &'static str { match self { Combo::CtrlAlt => "Ctrl+Alt", Combo::CtrlAltShift => "Ctrl+Alt+Shift" } }
    fn other(self) -> Combo { match self { Combo::CtrlAlt => Combo::CtrlAltShift, Combo::CtrlAltShift => Combo::CtrlAlt } }
}
const HOTKEY_ACTIONS: [(Code, Action); 4] = [(Code::ArrowRight, Action::Right), (Code::ArrowLeft, Action::Left), (Code::ArrowUp, Action::Reveal), (Code::KeyN, Action::ToggleWindow)];

/// Registra os quatro atalhos com a combinação preferida; se o Windows recusar algum, tenta a outra (tudo ou nada,
/// para as setas nunca ficarem metade numa combinação e metade na outra). Devolve as teclas e a combinação que valeu.
fn register_hotkeys(manager: &GlobalHotKeyManager, preferred: Combo) -> (Vec<(HotKey, Action)>, Option<Combo>) {
    for combo in [preferred, preferred.other()] {
        let mut done: Vec<(HotKey, Action)> = Vec::new();
        for (code, action) in HOTKEY_ACTIONS {
            let key = HotKey::new(Some(combo.mods()), code);
            if manager.register(key).is_err() { break; }
            done.push((key, action));
        }
        if done.len() == HOTKEY_ACTIONS.len() { return (done, Some(combo)); }
        for (key, _) in done { let _ = manager.unregister(key); }
    }
    (Vec::new(), None)
}

#[derive(Clone)]
struct Card { word: usize, repeat: bool, dir: Direction }

pub struct App {
    api: Api,
    hotkey_manager: Option<GlobalHotKeyManager>,
    hotkeys: Vec<(HotKey, Action)>,
    /// Combinação escolhida no menu (lembrada) e a que o Windows aceitou de fato (`None` = nenhuma funcionou).
    combo_pref: Combo,
    combo: Option<Combo>,
    hotkey_rx: Receiver<GlobalHotKeyEvent>,
    sfx: Sfx,
    bg: TextureHandle,
    flowers: TextureHandle,
    logo: TextureHandle,
    screen: Screen,
    token: Option<String>,
    name: String,
    username: String,
    password: String,
    login_error: String,
    busy: bool,
    all_words: Vec<FlashWord>,
    modules: Vec<Module>,
    selected: Vec<String>,
    words: Vec<FlashWord>,
    stats: HashMap<String, WordStat>,
    outbox: Vec<PendingReview>,
    /// Conta dona das respostas da fila. Só envia com a sessão DESSA conta: com outra conta, a fila é descartada.
    outbox_owner: Option<String>,
    /// Conta da sessão atual (vem com o baralho). Até chegar, nada da fila é enviado.
    user_id: Option<String>,
    /// A sessão veio salva da última vez (não de um login agora): uma fila antiga sem dono é desta conta.
    resumed: bool,
    /// Filas de outras contas que entraram neste computador, guardadas até a dona entrar de novo.
    parked: HashMap<String, Vec<PendingReview>>,
    inflight: Option<String>,
    retry_at: Option<Instant>,
    mode: Mode,
    writing: bool,
    pinned: bool,
    panel: Panel,
    rng: ThreadRng,
    queue: Vec<Card>,
    pos: usize,
    phase: Phase,
    revealed: bool,
    /// Palavra do cartão e linha da leitura, trocando em rolagem (Word roll).
    face_roll: WordRoll,
    reading_roll: WordRoll,
    /// Última face mostrada: (posição na fila, revelada). Voltar da resposta para a pergunta rola para baixo.
    last_face: Option<(usize, bool)>,
    /// Só demo: tempo desde a última troca, para `NIHONGO_ROLL` congelar a rolagem num ponto.
    roll_clock: f32,
    /// Teclas desenhadas que afundam, placar rolando, barra com mola e tremida do erro.
    pulses: KeyPulses,
    score_ok: CountRoll,
    score_err: CountRoll,
    progress: Spring,
    shake: Shake,
    /// Teclado de hiragana (menu ≡ liga/desliga; lembrado), kana liberados (das palavras) e se está na tela agora.
    kana_keyboard: bool,
    keyboard: KanaKeyboard,
    learned: Learned,
    keyboard_active: bool,
    /// "Treinar só estas": ids das até 10 palavras mais erradas, fixos até desligar (não lembrado ao fechar).
    missed_only: Option<Vec<String>>,
    /// Menus com mola (cada painel tem o seu, para um fechar enquanto o outro abre) e as barras do gráfico das mais erradas.
    menu_main: SpringMenu,
    menu_mode: SpringMenu,
    menu_modules: SpringMenu,
    menu_missed: SpringMenu,
    missed_bars: Vec<Spring>,
    input: String,
    given: String,
    first_right: usize,
    missed: Vec<usize>,
    last_word: Option<String>,
    round_id: String,
    phase_at: Instant,
    flash: Option<(bool, Instant)>,
    focus_input: bool,
    /// Redimensionamento pelo canto feito pelo próprio app: distância do ponteiro ao canto quando o arraste começou.
    resize_anchor: Option<egui::Vec2>,
    /// A escrita estava ligada quando a janela virou faixa (não dá para digitar nela): religa ao voltar ao tamanho normal.
    writing_before_strip: Option<bool>,
    last_resize: Instant,
    /// Despertador de reserva (thread): o eframe 0.29 às vezes perde o pedido de repintura feito dentro do quadro.
    waker: crate::waker::Waker,
    /// Faixa ⇄ janela inteira: largura e altura andam numa mola, com o canto superior esquerdo parado.
    size_anim: Option<(Spring, Spring)>,
    /// Só no build de desenvolvimento: `NIHONGO_DEMO` + `NIHONGO_SHOT` para conferir o visual sem login.
    demo: Option<crate::demo::Demo>,
}

/// Carrega uma imagem embutida como textura. Pré-multiplica antes de reduzir, para bordas transparentes não ganharem halo.
fn texture(ctx: &egui::Context, name: &str, bytes: &[u8], max_side: Option<u32>) -> TextureHandle {
    let mut img = image::load_from_memory(bytes).expect("imagem embutida").to_rgba8();
    if let Some(side) = max_side {
        let (w, h) = img.dimensions();
        let scale = side as f32 / w.max(h) as f32;
        if scale < 1.0 {
            for p in img.pixels_mut() { let a = p[3] as u32; for c in 0..3 { p[c] = ((p[c] as u32 * a + 127) / 255) as u8; } }
            img = image::imageops::resize(&img, (w as f32 * scale) as u32, (h as f32 * scale) as u32, image::imageops::FilterType::Lanczos3);
            let size = [img.width() as usize, img.height() as usize];
            return ctx.load_texture(name, egui::ColorImage::from_rgba_premultiplied(size, img.as_raw()), egui::TextureOptions::LINEAR);
        }
    }
    let size = [img.width() as usize, img.height() as usize];
    ctx.load_texture(name, egui::ColorImage::from_rgba_unmultiplied(size, img.as_raw()), egui::TextureOptions::LINEAR)
}

impl App {
    pub fn new(cc: &eframe::CreationContext<'_>) -> Self {
        let ctx = cc.egui_ctx.clone();
        let storage = cc.storage;
        let get = |key: &str| storage.and_then(|s| s.get_string(key));
        let token = get("token").filter(|t| !t.is_empty());
        let mode = get("mode").and_then(|m| serde_json::from_str(&m).ok()).unwrap_or(Mode::JpPt);
        let writing = get("writing").map(|w| w != "off").unwrap_or(true);
        let pinned = get("pinned").map(|p| p != "off").unwrap_or(true);
        let sound = get("sound").map(|p| p != "off").unwrap_or(true);
        let kana_keyboard = get("kana_keyboard").map(|p| p != "off").unwrap_or(true);
        let selected: Vec<String> = get("modules").and_then(|m| serde_json::from_str(&m).ok()).unwrap_or_default();
        let outbox: Vec<PendingReview> = get("outbox").and_then(|o| serde_json::from_str(&o).ok()).unwrap_or_default();
        let outbox_owner = get("outbox_owner").filter(|o| !o.is_empty());
        let parked: HashMap<String, Vec<PendingReview>> = get("outbox_parked").and_then(|o| serde_json::from_str(&o).ok()).unwrap_or_default();
        let resumed = token.is_some();

        // Atalhos globais: o evento chega mesmo com a janela sem foco e acorda a interface.
        let (hk_tx, hotkey_rx) = channel();
        let wake = ctx.clone();
        GlobalHotKeyEvent::set_event_handler(Some(move |event: GlobalHotKeyEvent| { let _ = hk_tx.send(event); wake.request_repaint(); }));
        let combo_pref: Combo = get("hotkeys").and_then(|c| serde_json::from_str(&c).ok()).unwrap_or(Combo::CtrlAlt);
        let hotkey_manager = GlobalHotKeyManager::new().ok();
        let (hotkeys, combo) = hotkey_manager.as_ref().map(|m| register_hotkeys(m, combo_pref)).unwrap_or((Vec::new(), None));

        let mut app = Self {
            api: api::start(crate::base_url(), ctx.clone()),
            hotkey_manager, hotkeys, combo_pref, combo, hotkey_rx, sfx: Sfx::new(sound),
            bg: texture(&ctx, "bg", include_bytes!("../assets/bg.jpg"), None),
            flowers: texture(&ctx, "flowers", include_bytes!("../assets/flowers.png"), None),
            logo: texture(&ctx, "logo", include_bytes!("../../public/images/logo-sun.png"), Some(96)),
            screen: if token.is_some() { Screen::Loading } else { Screen::Login },
            token, name: String::new(), username: String::new(), password: String::new(), login_error: String::new(), busy: false,
            all_words: Vec::new(), modules: Vec::new(), selected, words: Vec::new(), stats: HashMap::new(), outbox, outbox_owner, user_id: None, resumed, parked, inflight: None, retry_at: None,
            mode, writing, pinned, panel: Panel::None, rng: rand::thread_rng(),
            queue: Vec::new(), pos: 0, phase: Phase::Asking, revealed: false, face_roll: WordRoll::new(), reading_roll: WordRoll::new(), last_face: None, roll_clock: 0.0, pulses: KeyPulses::default(), score_ok: CountRoll::new(0), score_err: CountRoll::new(0), progress: Spring::new(0.0, presets::SETTLE), shake: Shake::new(), kana_keyboard, keyboard: KanaKeyboard::new(), learned: Learned::default(), keyboard_active: false, missed_only: None, menu_main: SpringMenu::default(), menu_mode: SpringMenu::default(), menu_modules: SpringMenu::default(), menu_missed: SpringMenu::default(), missed_bars: Vec::new(), input: String::new(), given: String::new(),
            first_right: 0, missed: Vec::new(), last_word: None, round_id: uuid::Uuid::new_v4().to_string(),
            phase_at: Instant::now(), flash: None, focus_input: true, resize_anchor: None, writing_before_strip: None, last_resize: Instant::now(), waker: { let c = ctx.clone(); let hwnd = crate::waker::window_handle(cc); crate::waker::Waker::new(move || { c.request_repaint(); crate::waker::invalidate(hwnd); }) }, size_anim: None, demo: None,
        };
        if !app.pinned { ctx.send_viewport_cmd(egui::ViewportCommand::WindowLevel(egui::WindowLevel::Normal)); }
        if let Some(demo) = crate::demo::Demo::from_env() {
            app.all_words = crate::demo::words(); app.modules = crate::demo::modules(); app.selected.clear();
            app.writing = demo.writing; app.mode = demo.mode; app.token = None; app.outbox.clear(); app.parked.clear(); app.sfx.enabled = false;
            app.screen = if demo.login { Screen::Login } else { Screen::Study }; app.name = "Demo".into();
            match demo.script_name.as_str() {
                "loading" => app.screen = Screen::Loading,
                "failed" => app.screen = Screen::Failed("Sem conexão com o NihongoClimb.".into()),
                "empty" => app.all_words.clear(),
                "nomods" => app.selected = vec!["linha-k".into()],
                "missed" | "missed-train" | "missed-empty" if demo.script_name != "missed-empty" => {
                    for (id, seen, wrong) in [("demo-0", 5, 3), ("demo-1", 4, 1), ("demo-3", 2, 2), ("demo-5", 6, 1)] {
                        app.stats.insert(id.into(), WordStat { seen, wrong, correct: seen - wrong, ..Default::default() });
                    }
                }
                _ => {}
            }
            app.learned = kana::learned_from_words(&app.all_words);
            app.apply_modules(); app.queue.sort_by_key(|c| c.word);
            if demo.script_name == "nomods" { app.words.clear(); app.queue.clear(); }
            app.demo = Some(demo);
            return app;
        }
        if let Some(token) = app.token.clone() { let _ = app.api.tx.send(Request::Deck { token }); }
        app
    }

    // ---------- rodada ----------

    fn apply_modules(&mut self) {
        // Ignora módulos que sumiram ou estão bloqueados.
        let modules = self.modules.clone();
        self.selected.retain(|id| modules.iter().any(|m| &m.id == id && m.unlocked));
        self.words = match &self.missed_only {
            Some(ids) => self.all_words.iter().filter(|w| ids.contains(&w.id)).cloned().collect(),
            None => deck::filter_by_modules(&self.all_words, &self.selected),
        };
        self.start_round();
    }

    /// Liga o filtro das mais erradas (até 10, calculadas agora). Sem nenhuma palavra errada, não faz nada.
    fn train_missed(&mut self) {
        let ids: Vec<String> = deck::missed_ranking(&self.all_words, &self.stats).into_iter().take(10).map(|m| self.all_words[m.word].id.clone()).collect();
        if ids.is_empty() { return; }
        self.missed_only = Some(ids);
        self.apply_modules();
    }

    /// Volta a treinar todas (o filtro de módulos guardado volta a valer).
    fn train_all(&mut self) { if self.missed_only.take().is_some() { self.apply_modules(); } }

    fn start_round(&mut self) {
        self.round_id = uuid::Uuid::new_v4().to_string();
        let now = deck::now_ms();
        let avoid = self.last_word.clone();
        self.queue = match self.mode {
            Mode::Both => deck::build_both_round(&self.words, &self.stats, now, &mut self.rng, avoid.as_deref()).into_iter().map(|(word, dir)| Card { word, repeat: false, dir }).collect(),
            mode => {
                let dir = if mode == Mode::JpPt { Direction::JpPt } else { Direction::PtRo };
                deck::build_round(&self.words, &self.stats, now, &mut self.rng, avoid.as_deref()).into_iter().map(|word| Card { word, repeat: false, dir }).collect()
            }
        };
        self.pos = 0; self.first_right = 0; self.missed.clear();
        self.score_ok.reset(0); self.score_err.reset(0); self.progress.aim(0.0, 0.0); self.progress.snap();
        self.reset_card();
        if self.queue.is_empty() { self.phase = Phase::Summary; }
    }

    fn reset_card(&mut self) {
        self.keyboard.close_fan();
        self.phase = Phase::Asking; self.revealed = false; self.input.clear(); self.given.clear(); self.focus_input = true; self.phase_at = Instant::now();
    }

    fn card(&self) -> Option<&Card> { if self.phase == Phase::Summary { None } else { self.queue.get(self.pos) } }
    fn cards(&self) -> usize { if self.mode == Mode::Both { self.words.len() * 2 } else { self.words.len() } }
    fn first_tries(&self) -> usize { self.first_right + self.missed.len() }

    fn record(&mut self, correct: bool, typed: String, method: Option<&str>) {
        let Some(card) = self.card().cloned() else { return };
        let word = self.words[card.word].clone();
        self.sfx.play(correct);
        if !card.repeat {
            let next = deck::next_stat(self.stats.get(&word.id), correct, deck::now_ms());
            self.stats.insert(word.id.clone(), next);
            if self.outbox.is_empty() { self.outbox_owner = self.user_id.clone(); }
            self.outbox.push(PendingReview {
                review_id: uuid::Uuid::new_v4().to_string(), word_id: word.id.clone(), direction: card.dir.api().into(), value: typed, correct,
                at: chrono::Utc::now().timestamp_millis(), round_id: Some(self.round_id.clone()), method: method.map(str::to_string),
            });
            if correct { self.first_right += 1 } else { self.missed.push(card.word) }
        }
        if !correct {
            self.shake.trigger();
            let remaining = self.queue.len().saturating_sub(self.pos + 1);
            let at = (self.pos + 1 + deck::reinsert_offset(remaining, &mut self.rng)).min(self.queue.len());
            self.queue.insert(at, Card { repeat: true, ..card });
        }
        self.flash = Some((correct, Instant::now()));
    }

    fn advance(&mut self) {
        if let Some(card) = self.queue.get(self.pos) { self.last_word = Some(self.words[card.word].id.clone()); }
        if self.pos + 1 >= self.queue.len() { self.phase = Phase::Summary; return; }
        self.pos += 1;
        self.reset_card();
    }

    fn submit(&mut self) {
        if self.phase != Phase::Asking || self.input.trim().is_empty() { return; }
        let Some(card) = self.card().cloned() else { return };
        let correct = deck::is_correct(&self.words[card.word], card.dir, &self.input);
        // Português → romaji: o que fica gravado é o hiragana final (um "n" sobrando vira ん), como no site.
        self.given = if card.dir == Direction::PtRo { deck::finalize_kana(&self.input).trim().to_string() } else { self.input.trim().to_string() };
        self.phase = if correct { Phase::Right } else { Phase::Wrong };
        self.phase_at = Instant::now();
        self.revealed = true;
        let typed = self.given.clone();
        self.record(correct, typed, None);
    }

    fn skip(&mut self) {
        if self.phase != Phase::Asking { return; }
        self.given.clear(); self.phase = Phase::Wrong; self.revealed = true; self.phase_at = Instant::now();
        self.record(false, String::new(), None);
    }

    fn grade(&mut self, correct: bool) {
        match self.phase {
            Phase::Wrong => self.advance(),
            Phase::Asking => {
                if correct { self.phase = Phase::Right; self.revealed = true; self.phase_at = Instant::now(); self.record(true, String::new(), Some("self")); }
                else {
                    self.record(false, String::new(), Some("self"));
                    if self.revealed { self.advance() } else { self.phase = Phase::Wrong; self.revealed = true; self.phase_at = Instant::now(); }
                }
            }
            _ => {}
        }
    }

    fn act(&mut self, ctx: &egui::Context, action: Action) {
        if action == Action::ToggleWindow {
            let minimized = ctx.input(|i| i.viewport().minimized).unwrap_or(false);
            ctx.send_viewport_cmd(egui::ViewportCommand::Minimized(!minimized));
            if minimized { ctx.send_viewport_cmd(egui::ViewportCommand::Focus); }
            return;
        }
        if !matches!(self.screen, Screen::Study) || self.words.is_empty() { return; }
        // A tecla desenhada responde na hora, mesmo quando a ação não muda nada (ex.: → antes de revelar no modo escrita).
        match action { Action::Left => self.pulses.left.trigger(), Action::Right => self.pulses.right.trigger(), Action::Reveal => self.pulses.up.trigger(), Action::ToggleWindow => {} }
        if self.phase == Phase::Summary { if action == Action::Right { self.start_round(); } return; }
        match action {
            Action::Reveal => { if !self.writing && self.phase == Phase::Asking { self.revealed = !self.revealed; } }
            Action::Right | Action::Left => {
                if self.writing { if self.phase == Phase::Wrong { self.advance(); } }
                else { self.grade(action == Action::Right); }
            }
            Action::ToggleWindow => {}
        }
    }

    /// Troca a combinação dos atalhos globais (menu ≡ → Atalhos).
    fn switch_hotkeys(&mut self) {
        let Some(manager) = &self.hotkey_manager else { return };
        for (key, _) in self.hotkeys.drain(..) { let _ = manager.unregister(key); }
        self.combo_pref = self.combo.unwrap_or(self.combo_pref).other();
        let (keys, combo) = register_hotkeys(manager, self.combo_pref);
        self.hotkeys = keys; self.combo = combo;
    }

    fn set_mode(&mut self, mode: Mode) { if self.mode != mode { self.mode = mode; self.start_round(); } }
    fn set_writing(&mut self, on: bool) { self.writing = on; self.revealed = false; self.focus_input = true; }

    /// Faixa ⇄ janela inteira, com o tamanho animado (mola `SOFT`; um pedido de tamanho por quadro no máximo).
    fn set_compact(&mut self, ctx: &egui::Context, compact: bool, width: f32) {
        let want = if compact { vec2(width.max(300.0), STRIP_SIZE) } else { vec2(width.max(FULL_SIZE[0]), FULL_SIZE[1]) };
        // Na faixa não há painel: virar faixa fecha o que estiver aberto.
        if compact { self.panel = Panel::None; }
        let now = ctx.screen_rect().size();
        let (mut w, mut h) = self.size_anim.take().unwrap_or((Spring::new(now.x, presets::SOFT), Spring::new(now.y, presets::SOFT)));
        w.aim(want.x, 0.0); h.aim(want.y, 0.0);
        self.size_anim = Some((w, h));
        ctx.request_repaint();
    }

    /// Avança a mola do tamanho e pede o tamanho novo (no máximo ~60 vezes por segundo). `true` enquanto anda.
    fn step_size(&mut self, ctx: &egui::Context, dt: f32) -> bool {
        let Some((w, h)) = &mut self.size_anim else { return false };
        w.step(dt); h.step(dt);
        let done = w.settled() && h.settled();
        let want = vec2(w.x, h.x.max(88.0)).max(vec2(200.0, 88.0)).round();
        let now = ctx.screen_rect().size();
        if (done || self.last_resize.elapsed() >= Duration::from_millis(16)) && (want - now).length() >= 1.0 {
            ctx.send_viewport_cmd(egui::ViewportCommand::InnerSize(want));
            self.last_resize = Instant::now();
        }
        if done { self.size_anim = None; }
        !done
    }

    // ---------- rede ----------

    fn pump(&mut self, ctx: &egui::Context) {
        while let Ok(response) = self.api.rx.try_recv() {
            match response {
                Response::LoggedIn { token } => {
                    self.token = Some(token.clone()); self.resumed = false; self.password.clear(); self.login_error.clear(); self.screen = Screen::Loading;
                    let _ = self.api.tx.send(Request::Deck { token });
                }
                Response::LoginFailed(message) => { self.busy = false; self.login_error = message; }
                Response::Deck(d) => {
                    self.claim_outbox(d.user_id.clone());
                    self.busy = false; self.name = d.display_name; self.all_words = d.words; self.modules = d.modules; self.stats = d.stats;
                    self.learned = kana::learned_from_words(&self.all_words);
                    self.screen = Screen::Study; self.apply_modules();
                }
                Response::DeckFailed { message, unauthorized } => {
                    self.busy = false;
                    if unauthorized { self.logout(); self.login_error = "Sua sessão expirou. Entre de novo.".into(); } else { self.screen = Screen::Failed(message); }
                }
                Response::ReviewSaved(id) => { self.outbox.retain(|r| r.review_id != id); self.inflight = None; self.retry_at = None; }
                Response::ReviewFailed { review_id, unauthorized, drop } => {
                    self.inflight = None;
                    if drop { self.outbox.retain(|r| r.review_id != review_id); } else { self.retry_at = Some(Instant::now() + Duration::from_secs(10)); }
                    if unauthorized { self.logout(); self.login_error = "Sua sessão expirou. Entre de novo para salvar as respostas.".into(); }
                }
            }
        }
        // Fila de envio: uma por vez, em ordem; sem rede, tenta de novo a cada 10 s.
        // Só com a sessão da conta dona da fila (a conta chega junto com o baralho).
        let owner_ok = self.user_id.is_some() && self.outbox_owner == self.user_id;
        if owner_ok && self.inflight.is_none() && self.retry_at.map_or(true, |t| Instant::now() >= t) {
            if let (Some(token), Some(review)) = (self.token.clone(), self.outbox.first().cloned()) {
                self.inflight = Some(review.review_id.clone());
                let _ = self.api.tx.send(Request::Review { token, review });
            }
        }
        if let Some(t) = self.retry_at { ctx.request_repaint_after(t.saturating_duration_since(Instant::now())); self.waker.wake_at(t); }
    }

    fn claim_outbox(&mut self, me: String) {
        if claim_outbox(&mut self.outbox, &mut self.outbox_owner, &mut self.parked, &me, self.resumed) { self.inflight = None; self.retry_at = None; }
        self.user_id = Some(me);
    }

    fn logout(&mut self) { self.token = None; self.user_id = None; self.screen = Screen::Login; self.all_words.clear(); self.words.clear(); self.queue.clear(); self.panel = Panel::None; }

    // ---------- fundo, barra e cartão ----------

    fn backdrop(&self, painter: &egui::Painter, rect: Rect) {
        // Wallpaper do site recortado na lua e no Fuji, com o fosco já aplicado na imagem; cantos arredondados.
        let img = self.bg.size_vec2();
        let (ia, ra) = (img.x / img.y, (rect.width() / rect.height().max(1.0)).max(0.01));
        let uv = if ra > ia { let h = ia / ra; Rect::from_min_max(pos2(0.0, (1.0 - h) * 0.35), pos2(1.0, (1.0 - h) * 0.35 + h)) }
                 else { let w = ra / ia; Rect::from_min_max(pos2((1.0 - w) * 0.7, 0.0), pos2((1.0 - w) * 0.7 + w, 1.0)) };
        rounded_image(painter, rect, RADIUS, self.bg.id(), uv, Color32::WHITE);
        // Escurece o topo (barra), como a vinheta do site.
        let top = Rect::from_min_size(rect.min + vec2(0.0, RADIUS * 0.6), vec2(rect.width(), 60.0_f32.min(rect.height() * 0.5)));
        let mut mesh = egui::Mesh::default();
        mesh.colored_vertex(top.left_top(), Color32::from_black_alpha(120)); mesh.colored_vertex(top.right_top(), Color32::from_black_alpha(120));
        mesh.colored_vertex(top.right_bottom(), Color32::TRANSPARENT); mesh.colored_vertex(top.left_bottom(), Color32::TRANSPARENT);
        mesh.add_triangle(0, 1, 2); mesh.add_triangle(0, 2, 3);
        painter.add(mesh);
        painter.rect_filled(Rect::from_min_size(rect.min, vec2(rect.width(), RADIUS * 0.6 + 1.0)), egui::Rounding { nw: RADIUS, ne: RADIUS, sw: 0.0, se: 0.0 }, Color32::from_black_alpha(120));
    }

    fn title_bar(&mut self, ui: &mut egui::Ui, ctx: &egui::Context, rect: Rect, strip: bool) {
        let bar = Rect::from_min_size(rect.min, vec2(rect.width(), BAR_H));
        let painter = ui.painter().clone();
        painter.line_segment([bar.left_bottom() + vec2(RADIUS * 0.5, 0.0), bar.right_bottom() - vec2(RADIUS * 0.5, 0.0)], Stroke::new(1.0_f32, Color32::from_white_alpha(10)));
        // Arrastar pela barra; duplo clique alterna faixa compacta / janela inteira.
        let drag = ui.interact(bar, ui.id().with("drag"), Sense::click_and_drag());
        if drag.drag_started() { ctx.send_viewport_cmd(egui::ViewportCommand::StartDrag); }
        if drag.double_clicked() { self.set_compact(ctx, !strip, rect.width()); }

        // Logo real do app (日 + ponto vermelho) e o nome com "Climb" em vermelho.
        let lh = 18.0;
        let ls = self.logo.size_vec2();
        let logo = Rect::from_min_size(pos2(bar.left() + 12.0, bar.center().y - lh / 2.0 - 0.5), vec2(lh * ls.x / ls.y, lh));
        painter.image(self.logo.id(), logo, Rect::from_min_max(pos2(0.0, 0.0), pos2(1.0, 1.0)), Color32::WHITE);
        if rect.width() > 250.0 {
            let n1 = painter.layout_no_wrap("Nihongo".into(), bold(12.5), Color32::from_rgb(236, 230, 232));
            let n2 = painter.layout_no_wrap("Climb".into(), bold(12.5), Color32::from_rgb(217, 56, 58));
            let y = bar.center().y - n1.size().y / 2.0;
            let x = logo.right() + 7.0;
            let w1 = n1.size().x;
            painter.galley(pos2(x, y), n1, Color32::WHITE);
            painter.galley(pos2(x + w1, y), n2, Color32::WHITE);
        }

        let slot = |i: usize| Rect::from_center_size(pos2(bar.right() - 20.0 - 30.0 * i as f32, bar.center().y), vec2(28.0, 24.0));
        let (close, min, compact, pin, menu) = (slot(0), slot(1), slot(2), slot(3), slot(4));
        let col = |t: f32| mix(Color32::from_rgb(168, 161, 165), Color32::WHITE, t);

        let (r, t) = hit(ui, close, "close"); hover_fill(&painter, close, t, true); icon_close(&painter, close.center(), 14.0, col(t));
        if r.on_hover_text("Fechar").clicked() { ctx.send_viewport_cmd(egui::ViewportCommand::Close); }
        let (r, t) = hit(ui, min, "min"); hover_fill(&painter, min, t, false); icon_minimize(&painter, min.center(), 14.0, col(t));
        let tip = match self.combo { Some(c) => format!("Minimizar ({}+N traz de volta)", c.short()), None => "Minimizar".to_string() };
        if r.on_hover_text(tip).clicked() { ctx.send_viewport_cmd(egui::ViewportCommand::Minimized(true)); }
        let (r, t) = hit(ui, compact, "compact"); hover_fill(&painter, compact, t, false); icon_compact(&painter, compact.center(), 16.0, col(t), strip);
        if r.on_hover_text(if strip { "Voltar à janela inteira" } else { "Deixar pequena (faixa)" }).clicked() { self.set_compact(ctx, !strip, rect.width()); }
        let (r, t) = hit(ui, pin, "pin"); hover_fill(&painter, pin, t, false); icon_pin(&painter, pin.center(), 15.0, if self.pinned { RED_SOFT } else { col(t) }, self.pinned);
        if r.on_hover_text(if self.pinned { "Sempre por cima (clique para soltar)" } else { "Fixar por cima das outras janelas" }).clicked() {
            self.pinned = !self.pinned;
            ctx.send_viewport_cmd(egui::ViewportCommand::WindowLevel(if self.pinned { egui::WindowLevel::AlwaysOnTop } else { egui::WindowLevel::Normal }));
        }
        let open = matches!(self.panel, Panel::Menu | Panel::Modules | Panel::Missed);
        let (r, t) = hit(ui, menu, "menu"); hover_fill(&painter, menu, t.max(if open { 1.0 } else { 0.0 }), false); icon_menu(&painter, menu.center(), 15.0, col(t));
        if r.on_hover_text("Conta, módulos e som").clicked() {
            self.panel = if open { Panel::None } else { Panel::Menu };
            // Na faixa compacta o painel não cabe: volta ao tamanho normal antes de mostrar.
            if !open && rect.height() < STRIP_BELOW { self.set_compact(ctx, false, rect.width()); }
        }

        // Ponto de sincronização: verde = tudo salvo na conta; amarelo = respostas guardadas esperando a internet.
        if self.token.is_some() {
            let synced = self.outbox.is_empty();
            let c = if synced { GREEN } else { Color32::from_rgb(250, 204, 21) };
            let at = pos2(menu.left() - 8.0, bar.center().y);
            painter.circle_filled(at, 6.0, alpha(c, 0.18));
            painter.circle_filled(at, 3.2, c);
            let tip = if synced { "Tudo salvo na sua conta".to_string() } else { format!("{} resposta(s) esperando para salvar", self.outbox.len()) };
            ui.interact(Rect::from_center_size(at, vec2(14.0, 14.0)), ui.id().with("sync"), Sense::hover()).on_hover_text(tip);
        }
    }

    /// Cartão de vidro (como o da tela de flashcards do site) com o galho de flores no canto e um raminho embaixo.
    fn glass_card(&self, painter: &egui::Painter, card: Rect) {
        painter.rect_filled(card.translate(vec2(0.0, 6.0)), 18.0_f32, Color32::from_black_alpha(60));
        painter.rect_filled(card, 16.0_f32, Color32::from_rgba_unmultiplied(16, 10, 12, 130));
        let clip = painter.with_clip_rect(card.shrink(1.0));
        let fw = card.width() * 0.66;
        let top = Rect::from_min_size(pos2(card.right() - fw * 0.86, card.top() - fw * 0.12), vec2(fw, fw * 2.0 / 3.0));
        clip.image(self.flowers.id(), top, Rect::from_min_max(pos2(0.0, 0.0), pos2(1.0, 1.0)), alpha(Color32::WHITE, 0.55));
        let sw = card.width() * 0.36;
        let low = Rect::from_min_size(pos2(card.left() - sw * 0.18, card.bottom() - sw * 0.52), vec2(sw, sw * 2.0 / 3.0));
        clip.image(self.flowers.id(), low, Rect::from_min_max(pos2(1.0, 1.0), pos2(0.0, 0.0)), alpha(Color32::WHITE, 0.38));
        painter.rect_stroke(card, 16.0_f32, Stroke::new(1.0_f32, Color32::from_rgba_unmultiplied(255, 160, 160, 60)));
    }

    // ---------- palavra ----------

    /// Mantém a palavra e a leitura em rolagem de acordo com a carta e a fase: chave nova = troca rolando.
    fn sync_roll(&mut self) {
        let Some(cur) = self.card().cloned() else { return };
        let word = &self.words[cur.word];
        let jp_front = cur.dir == Direction::JpPt;
        let show_jp = jp_front != self.revealed;
        let (text, font) = if show_jp { (word.kana.clone(), FaceFont::Kana) } else { (word.meaning.clone(), FaceFont::Bold) };
        let face = (self.pos, self.revealed);
        let dir = match self.last_face { Some((pos, true)) if pos == self.pos && !self.revealed => RollDir::Down, _ => RollDir::Up };
        let first = self.last_face.is_none();
        if self.last_face != Some(face) { self.roll_clock = 0.0; }
        self.last_face = Some(face);
        let key = { use std::hash::{Hash, Hasher}; let mut h = std::collections::hash_map::DefaultHasher::new(); (&self.round_id, self.pos, self.revealed, &word.id, cur.dir.api()).hash(&mut h); h.finish() };
        self.face_roll.show(key, &text, font, dir, 0.0, first);
        let line = if !self.revealed { String::new() } else if jp_front { format!("{} · {}", word.kana, word.romaji) } else { format!("{} · {}", word.romaji, word.meaning) };
        self.reading_roll.show(key, &line, FaceFont::Regular, dir, 0.04, first);
    }

    fn study(&mut self, ui: &mut egui::Ui, _ctx: &egui::Context, rect: Rect) {
        let painter = ui.painter().clone();
        let cards = self.cards();
        let progress = if cards > 0 { self.first_tries().min(cards) as f32 / cards as f32 } else { 0.0 };
        if (self.progress.t - progress).abs() > 1e-4 { self.progress.aim(progress, 0.0); }
        let shown = self.progress.x.clamp(0.0, 1.0);
        let line_y = rect.top() + BAR_H;
        let track = Rect::from_min_size(pos2(rect.left() + 12.0, line_y + 6.0), vec2(rect.width() - 24.0, 2.0));
        painter.rect_filled(track, 1.0_f32, Color32::from_white_alpha(14));
        let fill = Rect::from_min_size(track.min, vec2(track.width() * shown, 2.0));
        if shown > 0.0 { painter.rect_filled(fill.expand2(vec2(0.0, 2.0)), 3.0_f32, alpha(RED, 0.18)); painter.rect_filled(fill, 1.0_f32, RED); }

        let card = Rect::from_min_max(pos2(rect.left() + 10.0, line_y + 16.0), pos2(rect.right() - 10.0, rect.bottom() - 10.0));
        self.glass_card(&painter, card);

        // Cabeçalho do cartão: modo (abre a lista), placar e interruptor de escrita.
        let row_y = card.top() + 22.0;
        let mode_g = painter.layout_no_wrap(self.mode.label().into(), bold(12.0), FG);
        let mode_r = Rect::from_min_size(pos2(card.left() + 12.0, row_y - 13.0), vec2(mode_g.size().x + 36.0, 26.0));
        let (mresp, mt) = hit(ui, mode_r, "mode");
        let open = self.panel == Panel::Mode;
        painter.rect_filled(mode_r, 13.0_f32, mix(alpha(RED, 0.10), alpha(RED, 0.2), mt.max(if open { 1.0 } else { 0.0 })));
        painter.rect_stroke(mode_r, 13.0_f32, Stroke::new(1.0_f32, alpha(RED, 0.45 + 0.3 * mt)));
        painter.galley(pos2(mode_r.left() + 12.0, mode_r.center().y - mode_g.size().y / 2.0), mode_g, Color32::WHITE);
        icon_chevron_down(&painter, pos2(mode_r.right() - 13.0, mode_r.center().y + 0.5), 11.0, SOFT);
        // Treinando só as mais erradas: ponto vermelho no chip.
        if self.missed_only.is_some() { painter.circle_filled(mode_r.right_top() + vec2(-3.0, 3.0), 4.0, RED); painter.circle_stroke(mode_r.right_top() + vec2(-3.0, 3.0), 4.0, Stroke::new(1.5_f32, Color32::from_rgb(20, 12, 14))); }
        let tip = if self.missed_only.is_some() { format!("{} · treinando só as mais erradas · M troca", self.mode.name()) } else { format!("{} · M troca", self.mode.name()) };
        if mresp.on_hover_text(tip).clicked() { self.panel = if open { Panel::None } else { Panel::Mode }; }

        let sw = Rect::from_min_size(pos2(card.right() - 44.0, row_y - 9.0), vec2(32.0, 18.0));
        icon_pencil(&painter, pos2(sw.left() - 12.0, row_y), 14.0, if self.writing { FG } else { MUTED });
        if toggle(ui, sw, self.writing, "write").on_hover_text(if self.writing { "Escrevendo · W liga o modo de confiança" } else { "Modo de confiança · W liga a escrita" }).clicked() { let w = !self.writing; self.set_writing(w); }

        let score_right = sw.left() - 26.0;
        self.score_ok.set(self.first_right as u32);
        self.score_err.set(self.missed.len() as u32);
        let chip = |right: f32, n: &CountRoll, good: bool| -> f32 {
            let w = n.width(&painter, &bold(12.0));
            // O chip dá um pulinho enquanto o número gira.
            let lift = (n.spring.t - n.spring.x).abs().min(1.0) * 1.5;
            let r = Rect::from_min_size(pos2(right - w - 30.0, row_y - 11.0 - lift), vec2(w + 30.0, 22.0));
            painter.rect_filled(r, 11.0_f32, Color32::from_rgba_unmultiplied(255, 255, 255, (14.0 + 20.0 * lift) as u8));
            if good { icon_check(&painter, pos2(r.left() + 11.0, r.center().y), 12.0, OK, 1.8) } else { icon_cross(&painter, pos2(r.left() + 11.0, r.center().y), 12.0, ERR, 1.8) }
            n.paint(&painter, pos2(r.left() + 19.0, r.center().y), bold(12.0), if good { OK } else { ERR });
            r.left()
        };
        if card.width() > 250.0 {
            let left = chip(score_right, &self.score_err, false);
            chip(left - 5.0, &self.score_ok, true);
        }

        let body = Rect::from_min_max(pos2(card.left() + 14.0, row_y + 18.0), pos2(card.right() - 14.0, card.bottom() - 12.0));
        if self.phase == Phase::Summary { self.summary(ui, body); return; }
        let Some(cur) = self.card().cloned() else { return };

        let position = (if self.phase == Phase::Asking { self.first_tries() + 1 } else { self.first_tries() }).min(cards);
        let count = if cur.repeat { "Revendo uma que você errou".to_string() } else { format!("{position} / {cards}") };
        // Português → romaji escrevendo: teclado de hiragana, se ligado e se couber (senão, o campo de texto de sempre).
        self.keyboard_active = self.writing && cur.dir == Direction::PtRo && self.kana_keyboard && body.height() >= KEYBOARD_MIN_BODY_H;
        if self.keyboard_active { self.keyboard_card(ui, card, body, count); return; }
        let big = (body.height() * 0.21).clamp(30.0, 62.0);
        // Bloco (contador, palavra, leitura, resposta) centralizado na vertical do cartão.
        let block = 18.0 + big * 1.25 + 24.0 + if self.writing { 76.0 } else { 62.0 };
        let top = (body.center().y - block / 2.0).max(body.top());
        let mc = pos2(body.center().x, top + 18.0 + big * 0.62);
        painter.text(pos2(body.center().x, mc.y - big * 0.95 - 2.0), Align2::CENTER_CENTER, count, regular(11.5), MUTED);
        self.face_roll.paint(&painter, mc + vec2(self.shake.offset(), 0.0), body.width() - 8.0, big, WHITE, true);
        // Linha da leitura, que entra rolando logo depois da resposta.
        self.reading_roll.paint(&painter, pos2(body.center().x, mc.y + big * 0.62 + 4.0), body.width() - 8.0, 12.5, SOFT, false);

        let bottom_y = mc.y + big * 0.62 + 28.0;
        if self.writing { self.answer_field(ui, body, bottom_y, &cur); }
        else {
            let keys: Vec<(&str, &str, Option<Color32>)> = match (self.phase, self.revealed) {
                (Phase::Wrong, _) => vec![("→", "próxima", None)],
                (_, true) => vec![("←", "errei", Some(RED_SOFT)), ("↑", "voltar", None), ("→", "acertei", Some(GREEN))],
                _ => vec![("←", "não sei", None), ("↑", "revelar", None), ("→", "acertei", None)],
            };
            key_row(&painter, pos2(body.center().x, bottom_y + 14.0), &keys, &self.pulses, body.width());
            let (hint, color) = match self.combo {
                Some(c) => (format!("{} + teclas funcionam em qualquer programa", c.label()), alpha(MUTED, 0.85)),
                None => ("Atalhos globais em uso por outro programa · ≡ → Atalhos".to_string(), alpha(ERR, 0.85)),
            };
            let g = fitted(&painter, &hint, regular(10.5), body.width() - 8.0, color);
            // Janela estreita demais até para a fonte mínima: a dica some em vez de vazar do cartão.
            if g.size().x <= body.width() { painter.galley(pos2(body.center().x - g.size().x / 2.0, bottom_y + 44.0 - g.size().y / 2.0), g, Color32::WHITE); }
        }
    }

    /// Cartão com o teclado de hiragana: contador, palavra (menor), leitura depois de conferir, palavra montada com ✓,
    /// teclado e a linha de aviso (Pular / Certo! / Você escreveu…).
    fn keyboard_card(&mut self, ui: &mut egui::Ui, card: Rect, body: Rect, count: String) {
        let painter = ui.painter().clone();
        let cx = body.center().x;
        let bt = body.top();
        painter.text(pos2(cx, bt + 6.0), Align2::CENTER_CENTER, count, regular(11.5), MUTED);
        self.face_roll.paint(&painter, pos2(cx, bt + 38.0) + vec2(self.shake.offset(), 0.0), body.width() - 8.0, 36.0, WHITE, true);
        self.reading_roll.paint(&painter, pos2(cx, bt + 64.0), body.width() - 8.0, 12.5, SOFT, false);

        let strip = Rect::from_min_size(pos2(body.left(), bt + 78.0), vec2(body.width() - 42.0, 34.0));
        let tone = match self.phase { Phase::Right => GREEN, Phase::Wrong => RED, _ => alpha(RED, 0.6) };
        let shown = if self.phase == Phase::Asking { self.input.clone() } else { self.given.clone() };
        self.keyboard.paint_word(&painter, strip, &shown, tone, self.phase == Phase::Asking, "Monte em hiragana…");
        let btn = Rect::from_min_size(pos2(strip.right() + 8.0, strip.top()), vec2(34.0, 34.0));
        let enabled = (self.phase == Phase::Asking && !self.input.trim().is_empty()) || self.phase == Phase::Wrong;
        let (b, bt_hover) = hit(ui, btn, "kb-ok");
        painter.rect_filled(btn, 11.0_f32, if enabled { mix(RED, Color32::from_rgb(245, 95, 95), bt_hover) } else { alpha(RED, 0.35) });
        if self.phase == Phase::Wrong { icon_arrow_right(&painter, btn.center(), 16.0, Color32::WHITE, 2.0) } else { icon_check(&painter, btn.center(), 16.0, Color32::WHITE, 2.2) }
        if b.clicked() { if self.phase == Phase::Wrong { self.advance() } else { self.submit() } }

        let kb_h = (body.height() - 150.0).clamp(119.0, 151.0);
        let kb_w = body.width().min(280.0);
        let kb = Rect::from_min_size(pos2(cx - kb_w / 2.0, strip.bottom() + 10.0), vec2(kb_w, kb_h));
        let bounds = card.shrink(2.0);
        // Com um menu na tela (abrindo, aberto ou fechando), o teclado não recebe cliques.
        let menus = [&self.menu_main, &self.menu_mode, &self.menu_modules, &self.menu_missed].iter().any(|m| m.is_visible());
        let asking = self.phase == Phase::Asking && self.panel == Panel::None && !menus;
        let dim = self.phase == Phase::Asking;
        self.keyboard.show(ui, kb, bounds, &self.learned, &mut self.input, asking, dim);

        let msg_y = kb.bottom() + 15.0;
        match self.phase {
            Phase::Right => { painter.text(pos2(cx, msg_y), Align2::CENTER_CENTER, "Certo!", bold(13.0), OK); }
            Phase::Wrong => {
                let text = if self.given.is_empty() { "Enter continua".to_string() } else { format!("Você escreveu: {} · Enter continua", self.given) };
                let g = fitted(&painter, &text, regular(11.5), body.width(), ERR);
                painter.galley(pos2(cx - g.size().x / 2.0, msg_y - g.size().y / 2.0), g, ERR);
            }
            Phase::Asking => {
                let skip = Rect::from_center_size(pos2(cx, msg_y), vec2(64.0, 20.0));
                let (sresp, st) = hit(ui, skip, "kb-skip");
                painter.text(skip.center(), Align2::CENTER_CENTER, "Pular", regular(12.0), mix(MUTED, FG, st));
                if sresp.on_hover_text("Conta como não sei e mostra a resposta").clicked() { self.skip(); }
            }
            Phase::Summary => {}
        }
    }

    fn answer_field(&mut self, ui: &mut egui::Ui, body: Rect, y: f32, cur: &Card) {
        let painter = ui.painter().clone();
        let field = Rect::from_min_size(pos2(body.left(), y), vec2((body.width() - 46.0).max(40.0), 40.0));
        let edit_id = ui.id().with("answer");
        let focused = ui.memory(|m| m.has_focus(edit_id));
        let glow = ui.ctx().animate_bool_with_time(edit_id.with("glow"), focused, 0.15);
        let tone = match self.phase { Phase::Right => GREEN, Phase::Wrong => RED, _ => alpha(RED, 0.6 + 0.35 * glow) };
        if glow > 0.01 && self.phase == Phase::Asking { painter.rect_filled(field.expand(3.0), 15.0_f32, alpha(RED, 0.12 * glow)); }
        painter.rect_filled(field, 12.0_f32, Color32::from_rgba_unmultiplied(10, 6, 8, 150));
        painter.rect_stroke(field, 12.0_f32, Stroke::new(1.5_f32, tone));
        let hint = if cur.dir == Direction::JpPt { "Digite a tradução..." } else { "Digite em romaji..." };
        let japanese = cur.dir == Direction::PtRo;
        let mut shown = if self.phase == Phase::Asking { self.input.clone() } else { self.given.clone() };
        let edit = egui::TextEdit::singleline(&mut shown).id(edit_id).hint_text(egui::RichText::new(hint).italics().font(regular(14.5)).color(alpha(Color32::WHITE, 0.4)))
            .frame(false).font(if japanese { kana(15.5) } else { regular(14.5) }).char_limit(512).text_color(Color32::WHITE).margin(vec2(12.0, 0.0)).vertical_align(egui::Align::Center)
            .interactive(self.phase == Phase::Asking);
        let resp = ui.put(field.shrink2(vec2(2.0, 4.0)), edit);
        if self.phase == Phase::Asking {
            // Português → romaji: o que já forma sílaba vira hiragana enquanto digita, como no site (o resto fica em letras).
            if japanese && resp.changed() {
                let converted = deck::romaji_to_kana(&shown);
                if converted != shown {
                    shown = converted;
                    if let Some(mut state) = egui::TextEdit::load_state(ui.ctx(), edit_id) {
                        let end = egui::text::CCursor::new(shown.chars().count());
                        state.cursor.set_char_range(Some(egui::text::CCursorRange::one(end)));
                        state.store(ui.ctx(), edit_id);
                    }
                }
            }
            self.input = shown;
        }
        if self.focus_input && self.phase == Phase::Asking && self.panel == Panel::None { resp.request_focus(); self.focus_input = false; }
        let enter = ui.input(|i| i.key_pressed(Key::Enter));
        if resp.lost_focus() && enter && self.phase == Phase::Asking { self.submit(); }
        // Enter com a caixa vazia (ex.: logo depois de a carta avançar) não tira a seleção da caixa.
        if self.phase == Phase::Asking { keep_focus_if_empty(&resp, &self.input, enter); }

        let btn = Rect::from_min_size(pos2(field.right() + 6.0, y), vec2(40.0, 40.0));
        let enabled = (self.phase == Phase::Asking && !self.input.trim().is_empty()) || self.phase == Phase::Wrong;
        let (b, bt) = hit(ui, btn, "ok");
        painter.rect_filled(btn, 12.0_f32, if enabled { mix(RED, Color32::from_rgb(245, 95, 95), bt) } else { alpha(RED, 0.35) });
        if self.phase == Phase::Wrong { icon_arrow_right(&painter, btn.center(), 18.0, Color32::WHITE, 2.0) } else { icon_check(&painter, btn.center(), 18.0, Color32::WHITE, 2.2) }
        if b.clicked() { if self.phase == Phase::Wrong { self.advance() } else { self.submit() } }

        let msg_y = field.bottom() + 17.0;
        match self.phase {
            Phase::Right => { painter.text(pos2(body.center().x, msg_y), Align2::CENTER_CENTER, "Certo!", bold(13.0), OK); }
            Phase::Wrong => {
                let text = if self.given.is_empty() { "Enter continua".to_string() } else { format!("Você escreveu: {} · Enter continua", self.given) };
                painter.text(pos2(body.center().x, msg_y), Align2::CENTER_CENTER, text, regular(11.5), ERR);
            }
            Phase::Asking => {
                let skip = Rect::from_center_size(pos2(body.center().x, msg_y), vec2(64.0, 22.0));
                let (s, st) = hit(ui, skip, "skip");
                painter.text(skip.center(), Align2::CENTER_CENTER, "Pular", regular(12.0), mix(MUTED, FG, st));
                if s.on_hover_text("Conta como não sei e mostra a resposta").clicked() { self.skip(); }
            }
            Phase::Summary => {}
        }
    }

    fn strip(&mut self, ui: &mut egui::Ui, rect: Rect) {
        let painter = ui.painter().clone();
        let area = Rect::from_min_max(pos2(rect.left() + 8.0, rect.top() + BAR_H + 6.0), pos2(rect.right() - 8.0, rect.bottom() - 8.0));
        if area.height() < 20.0 { return; }
        painter.rect_filled(area, 12.0_f32, Color32::from_rgba_unmultiplied(16, 10, 12, 120));
        painter.rect_stroke(area, 12.0_f32, Stroke::new(1.0_f32, Color32::from_rgba_unmultiplied(255, 160, 160, 50)));
        if self.card().is_none() {
            painter.text(area.center(), Align2::CENTER_CENTER, "Rodada completa · → recomeça", regular(12.5), SOFT);
            return;
        }
        let keys_w = if area.width() > 260.0 { 108.0 } else { 0.0 };
        let ok_g = painter.layout_no_wrap(self.first_right.to_string(), bold(11.5), OK);
        let err_g = painter.layout_no_wrap(self.missed.len().to_string(), bold(11.5), ERR);
        let mut x = area.left() + 12.0;
        icon_check(&painter, pos2(x + 5.0, area.center().y - 9.0), 11.0, OK, 1.7);
        painter.galley(pos2(x + 13.0, area.center().y - 9.0 - ok_g.size().y / 2.0), ok_g.clone(), Color32::WHITE);
        icon_cross(&painter, pos2(x + 5.0, area.center().y + 9.0), 11.0, ERR, 1.7);
        painter.galley(pos2(x + 13.0, area.center().y + 9.0 - err_g.size().y / 2.0), err_g.clone(), Color32::WHITE);
        x += 13.0 + ok_g.size().x.max(err_g.size().x);
        let left = x + 10.0;
        let c = pos2((left + area.right() - keys_w) / 2.0, area.center().y);
        self.face_roll.paint(&painter, c + vec2(self.shake.offset(), 0.0), (area.right() - keys_w - left - 8.0).max(30.0), (area.height() * 0.5).clamp(16.0, 32.0), WHITE, true);
        if keys_w > 0.0 { key_row(&painter, pos2(area.right() - keys_w / 2.0 - 2.0, area.center().y), &[("←", "", None), ("↑", "", None), ("→", "", None)], &self.pulses, keys_w); }
    }

    fn summary(&mut self, ui: &mut egui::Ui, body: Rect) {
        let painter = ui.painter().clone();
        let cards = self.cards();
        let mut y = body.top() + body.height() * 0.18;
        painter.text(pos2(body.center().x, y), Align2::CENTER_CENTER, "RODADA COMPLETA", bold(11.0), RED_SOFT); y += 30.0;
        painter.text(pos2(body.center().x, y), Align2::CENTER_CENTER, format!("{} de {}", self.first_right, cards), title(30.0), WHITE); y += 26.0;
        painter.text(pos2(body.center().x, y), Align2::CENTER_CENTER, "de primeira", regular(12.5), SOFT); y += 30.0;
        let mut unique: Vec<usize> = Vec::new();
        for m in &self.missed { if !unique.contains(m) { unique.push(*m); } }
        if !unique.is_empty() {
            let chips: Vec<(String, String)> = unique.iter().take(3).map(|&i| (self.words[i].kana.clone(), self.words[i].meaning.clone())).collect();
            let gs: Vec<_> = chips.iter().map(|(k, m)| (painter.layout_no_wrap(k.clone(), kana(14.0), WHITE), painter.layout_no_wrap(m.clone(), regular(11.5), ERR))).collect();
            let widths: Vec<f32> = gs.iter().map(|(a, b)| a.size().x + b.size().x + 24.0).collect();
            let total: f32 = widths.iter().sum::<f32>() + 6.0 * (gs.len() as f32 - 1.0);
            let mut x = body.center().x - total.min(body.width()) / 2.0;
            for ((k, m), w) in gs.into_iter().zip(widths) {
                let r = Rect::from_min_size(pos2(x, y - 13.0), vec2(w, 26.0));
                painter.rect_filled(r, 9.0_f32, alpha(RED, 0.12)); painter.rect_stroke(r, 9.0_f32, Stroke::new(1.0_f32, alpha(RED, 0.35)));
                let kw = k.size().x;
                painter.galley(pos2(r.left() + 9.0, r.center().y - k.size().y / 2.0), k, Color32::WHITE);
                painter.galley(pos2(r.left() + 15.0 + kw, r.center().y - m.size().y / 2.0), m, Color32::WHITE);
                x = r.right() + 6.0;
            }
            if unique.len() > 3 { painter.text(pos2(x + 4.0, y), Align2::LEFT_CENTER, format!("+{}", unique.len() - 3), regular(12.0), MUTED); }
            y += 38.0;
        } else { painter.text(pos2(body.center().x, y), Align2::CENTER_CENTER, "Nenhuma palavra errada. Sensacional!", regular(12.5), OK); y += 34.0; }
        let btn = Rect::from_center_size(pos2(body.center().x, y + 6.0), vec2(168.0, 38.0));
        let (resp, t) = hit(ui, btn, "again");
        painter.rect_filled(btn.translate(vec2(0.0, 4.0)), 12.0_f32, alpha(RED, 0.25 + 0.15 * t));
        painter.rect_filled(btn, 12.0_f32, mix(RED, Color32::from_rgb(245, 95, 95), t));
        icon_refresh(&painter, pos2(btn.left() + 24.0, btn.center().y), 15.0, Color32::WHITE);
        painter.text(btn.center() + vec2(10.0, 0.0), Align2::CENTER_CENTER, "Próxima rodada", bold(13.0), Color32::WHITE);
        key_row(&painter, pos2(body.center().x, btn.bottom() + 20.0), &[("Enter", "", None)], &self.pulses, body.width());
        if resp.clicked() { self.start_round(); }
    }

    // ---------- painéis (por cima de tudo) ----------

    fn menu_for(&mut self, panel: Panel) -> &mut SpringMenu {
        match panel { Panel::Mode => &mut self.menu_mode, Panel::Modules => &mut self.menu_modules, Panel::Missed => &mut self.menu_missed, _ => &mut self.menu_main }
    }

    /// Painéis por cima de tudo, presos à área ABAIXO da barra: nunca cobrem os botões da barra. Cada painel abre e fecha
    /// com a sua mola; com a janela baixa viram folha dentro do cartão; na faixa a janela cresce antes (o painel espera).
    fn panels(&mut self, ctx: &egui::Context, rect: Rect) {
        let strip = rect.height() < STRIP_BELOW;
        let target = if strip { Panel::None } else { self.panel };
        for kind in [Panel::Menu, Panel::Mode, Panel::Modules, Panel::Missed] {
            let want = target == kind;
            let rows = match kind { Panel::Mode => 3, Panel::Missed => 10, Panel::Modules => 6, _ => 8 };
            let m = self.menu_for(kind);
            if want && !m.is_open() { m.open(rows); if kind == Panel::Missed { self.missed_bars.clear(); } } else if !want && m.is_open() { m.close(); }
        }
        if self.panel != Panel::None && strip {
            // Janela ainda na faixa crescendo depois do clique: espera (Esc ou qualquer clique cancela). Na faixa sem crescer
            // (encolheu com o painel aberto), o painel fecha — senão o app ficaria redesenhando parado.
            let cancel = ctx.input(|i| i.key_pressed(Key::Escape) || (i.pointer.any_pressed() && i.pointer.interact_pos().is_some_and(|p| p.y > rect.top() + BAR_H)));
            if cancel || self.size_anim.is_none() { self.panel = Panel::None; } else { ctx.request_repaint(); }
        }
        let bounds = Rect::from_min_max(pos2(rect.left() + 4.0, rect.top() + BAR_H + 2.0), pos2(rect.right() - 4.0, rect.bottom() - 4.0));
        let mut target_rect = None;
        let mut action = MenuAction::None;
        let mut origin = None;
        // Painel saindo de uma linha do menu ≡: o fundo dos dois é desenhado junto, pela gota.
        let melting = goo::available() && self.menu_main.is_visible() && (self.menu_modules.transitioning() || self.menu_missed.transitioning());
        for kind in [Panel::Menu, Panel::Modules, Panel::Missed] { self.menu_for(kind).external_bg = melting; }
        let mut goo_shapes: Vec<GooShape> = Vec::new();
        for kind in [Panel::Menu, Panel::Mode, Panel::Modules, Panel::Missed] {
            if !self.menu_for(kind).is_visible() { continue; }
            let live = target == kind;
            let mut menu = std::mem::take(self.menu_for(kind));
            let (a, r) = match kind {
                Panel::Mode => {
                    let width = (rect.width() - 50.0).clamp(200.0, 262.0);
                    let sheet = use_sheet(rect, menu.wanted_h(3.0 * 46.0 + 12.0));
                    let current = self.mode;
                    menu.show(ctx, "mode-panel", pos2(rect.left() + 22.0, rect.top() + BAR_H + 66.0), width, bounds, sheet, live, |mu| Self::mode_menu(mu, current, sheet))
                }
                Panel::Menu => {
                    let sheet = use_sheet(rect, menu.wanted_h(7.0 * 34.0 + 24.0));
                    let ctx_menu = self.menu_info();
                    let ((a, o), r) = menu.show(ctx, "menu-panel", pos2(rect.right() - 238.0, rect.top() + BAR_H + 4.0), 218.0, bounds, sheet, live, |mu| Self::main_menu(mu, &ctx_menu));
                    if live { origin = o; }
                    (a, r)
                }
                Panel::Modules => {
                    let width = (rect.width() - 36.0).clamp(190.0, 300.0);
                    let sheet = use_sheet(rect, menu.wanted_h(260.0));
                    let modules = self.modules.clone();
                    let mut selected = self.selected.clone();
                    let max_h = (bounds.height() - if sheet { 140.0 } else { 104.0 }).max(48.0);
                    let (a, r) = menu.show(ctx, "modules-panel", pos2(rect.center().x - width / 2.0 - 6.0, rect.top() + BAR_H + 6.0), width, bounds, sheet, live, |mu| Self::modules_menu(mu, &modules, &mut selected, max_h, sheet));
                    if live && selected != self.selected { self.selected = selected; self.apply_modules(); }
                    (a, r)
                }
                _ => {
                    let width = (rect.width() - 36.0).clamp(200.0, 300.0);
                    let sheet = use_sheet(rect, menu.wanted_h(320.0));
                    let list: Vec<(String, String, u32, u32, f32)> = deck::missed_ranking(&self.all_words, &self.stats).into_iter().take(8)
                        .map(|m| (self.all_words[m.word].kana.clone(), self.all_words[m.word].meaning.clone(), m.wrong, m.seen, m.rate)).collect();
                    while self.missed_bars.len() < list.len() { let i = self.missed_bars.len(); let mut b = Spring::new(0.0, presets::SETTLE); b.aim(1.0, 0.12 + 0.05 * i as f32); self.missed_bars.push(b); }
                    let bars: Vec<f32> = self.missed_bars.iter().map(|b| b.x).collect();
                    let training = self.missed_only.is_some();
                    menu.show(ctx, "missed-panel", pos2(rect.center().x - width / 2.0 - 6.0, rect.top() + BAR_H + 6.0), width, bounds, sheet, live, |mu| Self::missed_menu(mu, &list, &bars, training, sheet))
                }
            };
            *self.menu_for(kind) = menu;
            if melting && kind != Panel::Mode && r.height() > 1.0 { goo_shapes.push(GooShape { rect: r, radius: 14.0 }); }
            if live { target_rect = Some(r); action = a; }
        }
        if melting { goo::paint_goo(&ctx.layer_painter(egui::LayerId::new(egui::Order::Middle, egui::Id::new("menu-goo"))), &goo_shapes, MENU_FILL, MENU_STROKE); }
        let close = match action {
            MenuAction::None => false,
            MenuAction::Back => { self.panel = Panel::Menu; false }
            MenuAction::Open(p) => { self.menu_for(p).set_origin(origin); self.panel = p; false }
            MenuAction::Mode(mode) => { self.set_mode(mode); true }
            MenuAction::Sound => { self.sfx.enabled = !self.sfx.enabled; if self.sfx.enabled { self.sfx.play(true); } false }
            MenuAction::Site => { ctx.open_url(egui::OpenUrl::new_tab(format!("{}/flashcards", crate::base_url()))); true }
            MenuAction::Logout => { self.logout(); true }
            MenuAction::Hotkeys => { self.switch_hotkeys(); false }
            MenuAction::KanaKeyboard => { self.kana_keyboard = !self.kana_keyboard; self.keyboard.close_fan(); false }
            MenuAction::TrainMissed => { self.train_missed(); true }
            MenuAction::TrainAll => { self.train_all(); true }
            MenuAction::Done => true,
        };
        let Some(panel_rect) = target_rect else { return };
        // Clique fora fecha (o clique no botão que abriu já alternou o painel). Esc fecha o painel de dentro primeiro.
        let clicked_outside = ctx.input(|i| i.pointer.any_pressed() && i.pointer.interact_pos().is_some_and(|p| !panel_rect.contains(p) && p.y > rect.top() + BAR_H));
        let esc = ctx.input(|i| i.key_pressed(Key::Escape));
        if esc && matches!(self.panel, Panel::Modules | Panel::Missed) { self.panel = Panel::Menu; }
        else if close || clicked_outside || esc { self.panel = Panel::None; self.focus_input = true; }
    }

    fn menu_info(&self) -> MenuInfo {
        MenuInfo {
            name: self.name.clone(), logged: self.token.is_some() || self.demo.is_some(), has_modules: !self.modules.is_empty(),
            modules_label: module_label(&self.modules, &self.selected), sound: self.sfx.enabled, has_hotkeys: self.hotkey_manager.is_some(),
            combo: self.combo, kana_on: self.kana_keyboard, training: self.missed_only.is_some(), has_words: !self.all_words.is_empty(),
        }
    }

    /// Menu ≡. Devolve a escolha e, para Módulos e Mais erradas, a linha de onde o painel vai nascer.
    fn main_menu(mu: &mut MenuUi, i: &MenuInfo) -> (MenuAction, Option<Rect>) {
        let mut action = MenuAction::None;
        let mut from = None;
        if !i.name.is_empty() { mu.label(&format!("Conta: {}", i.name), regular(11.5), MUTED, 24.0); }
        if i.logged && i.has_modules { let it = mu.row("Módulos", &i.modules_label, |p, c, col| icon_layers(p, c, 16.0, col)); if it.clicked() { action = MenuAction::Open(Panel::Modules); from = Some(it.resp.rect); } }
        if i.logged && i.has_words {
            if i.training { if mu.row("Treinar todas", "", |p, c, col| icon_refresh(p, c, 15.0, col)).clicked() { action = MenuAction::TrainAll; } }
            else { let it = mu.row("Mais erradas", "", |p, c, col| icon_bars(p, c, 16.0, col)); if it.clicked() { action = MenuAction::Open(Panel::Missed); from = Some(it.resp.rect); } }
        }
        if mu.row(if i.sound { "Som ligado" } else { "Som desligado" }, "", |p, c, col| icon_volume(p, c, 16.0, col, i.sound)).clicked() { action = MenuAction::Sound; }
        if i.has_hotkeys {
            let tip = match i.combo {
                Some(c) => format!("{} + ← ↑ → em qualquer programa. Clique para usar {}", c.label(), c.other().label()),
                None => "Outro programa já usa essas teclas. Clique para tentar de novo".to_string(),
            };
            let item = mu.row("Atalhos", i.combo.map_or("em uso", |c| c.short()), |p, c, col| icon_keyboard(p, c, 16.0, col));
            if item.clicked() { action = MenuAction::Hotkeys; }
            item.resp.on_hover_text(tip);
        }
        let item = mu.row("Teclado de kana", if i.kana_on { "ligado" } else { "desligado" }, |p, c, col| { p.text(c, Align2::CENTER_CENTER, "あ", kana(14.0), col); });
        if item.clicked() { action = MenuAction::KanaKeyboard; }
        item.resp.on_hover_text("Responder Português → romaji com o teclado de hiragana na tela");
        if mu.row("Abrir o site", "", |p, c, col| icon_globe(p, c, 16.0, col)).clicked() { action = MenuAction::Site; }
        if i.logged && mu.row("Sair da conta", "", |p, c, col| icon_logout(p, c, 16.0, col)).clicked() { action = MenuAction::Logout; }
        (action, from)
    }

    fn mode_menu(mu: &mut MenuUi, current: Mode, sheet: bool) -> MenuAction {
        let mut action = MenuAction::None;
        if sheet { mu.label("Modo dos flashcards", bold(12.0), FG, 26.0); }
        for (mode, hint) in [(Mode::JpPt, "Veja o hiragana, responda em português"), (Mode::PtRo, "Veja em português, responda em romaji"), (Mode::Both, "Alterna a cada palavra")] {
            let sel = mode == current;
            let item = mu.item(46.0, true, |p, r, a| {
                if sel { p.rect_filled(r, 10.0_f32, alpha(RED, 0.15 * a)); }
                p.text(pos2(r.left() + 12.0, r.top() + 15.0), Align2::LEFT_CENTER, mode.name(), bold(13.0), alpha(FG, a));
                let g = fitted(p, hint, regular(11.0), r.width() - 44.0, alpha(MUTED, a));
                p.galley(pos2(r.left() + 12.0, r.top() + 32.0 - g.size().y / 2.0), g, MUTED);
                if sel { icon_check(p, pos2(r.right() - 16.0, r.center().y), 14.0, alpha(RED_SOFT, a), 1.8); }
            });
            if item.clicked() { action = MenuAction::Mode(mode); }
        }
        action
    }

    fn modules_menu(mu: &mut MenuUi, modules: &[Module], selected: &mut Vec<String>, max_h: f32, sheet: bool) -> MenuAction {
        let mut action = MenuAction::None;
        if sheet && mu.row("Voltar", "", |p, c, col| icon_arrow_left(p, c, 14.0, col, 1.6)).clicked() { action = MenuAction::Back; }
        mu.label("De quais módulos você quer as palavras?", bold(12.0), FG, 28.0);
        mu.scroll(max_h, |mu| {
            for m in modules {
                let on = selected.contains(&m.id);
                let item = mu.item(42.0, m.unlocked, |p, r, appear| {
                    let a = appear * if m.unlocked { 1.0 } else { 0.45 };
                    if on { p.rect_filled(r, 10.0_f32, alpha(RED, 0.13 * appear)); }
                    let badge = Rect::from_min_size(pos2(r.left() + 8.0, r.center().y - 15.0), vec2(30.0, 30.0));
                    p.rect_filled(badge, 9.0_f32, alpha(Color32::from_rgb(60, 52, 58), a));
                    p.text(badge.center(), Align2::CENTER_CENTER, &m.kana, kana(16.0), alpha(WHITE, a));
                    p.text(pos2(badge.right() + 10.0, r.top() + 14.0), Align2::LEFT_CENTER, &m.title, bold(13.0), alpha(FG, a));
                    let sub = if m.unlocked { format!("{} palavras", m.words) } else { "Chegue à prática com ajuda para liberar".into() };
                    let g = fitted(p, &sub, regular(11.0), r.width() - 90.0, alpha(MUTED, a.max(0.7 * appear)));
                    p.galley(pos2(badge.right() + 10.0, r.top() + 30.0 - g.size().y / 2.0), g, MUTED);
                    let bx = Rect::from_center_size(pos2(r.right() - 18.0, r.center().y), vec2(18.0, 18.0));
                    if on { p.rect_filled(bx, 5.0_f32, alpha(RED, appear)); icon_check(p, bx.center(), 12.0, alpha(Color32::WHITE, appear), 1.8); }
                    else if !m.unlocked { icon_lock(p, bx.center(), 17.0, alpha(Color32::from_rgb(156, 163, 175), appear)); }
                    else { p.rect_stroke(bx, 5.0_f32, Stroke::new(1.4_f32, alpha(Color32::from_gray(120), a))); }
                });
                if !m.unlocked { item.resp.clone().on_hover_text("Chegue à prática com ajuda do nível Palavras deste módulo para liberar"); }
                if item.clicked() && m.unlocked { if on { selected.retain(|s| s != &m.id) } else { selected.push(m.id.clone()) } }
            }
        });
        // Rodapé: Usar todos (link) e Pronto (botão), como no site.
        let foot = mu.item(38.0, false, |_, _, _| {}).resp.rect;
        let all_r = Rect::from_min_size(pos2(foot.left() + 4.0, foot.center().y - 12.0), vec2(84.0, 24.0));
        let ok_r = Rect::from_min_size(pos2(foot.right() - 76.0, foot.center().y - 14.0), vec2(72.0, 28.0));
        let (ra, ta) = hit(mu.ui, all_r, "m-all");
        let (ro, to) = hit(mu.ui, ok_r, "m-ok");
        let p = mu.ui.painter();
        let can = !selected.is_empty();
        p.text(pos2(all_r.left() + 6.0, all_r.center().y), Align2::LEFT_CENTER, "Usar todos", bold(12.5), if can { mix(RED_SOFT, Color32::WHITE, ta * 0.3) } else { Color32::from_rgb(107, 114, 128) });
        p.rect_filled(ok_r, 9.0_f32, mix(RED, Color32::from_rgb(245, 95, 95), to));
        p.text(ok_r.center(), Align2::CENTER_CENTER, "Pronto", bold(12.5), Color32::WHITE);
        if ra.clicked() && can { selected.clear(); }
        if ro.clicked() { action = MenuAction::Done; }
        action
    }

    fn missed_menu(mu: &mut MenuUi, list: &[(String, String, u32, u32, f32)], bars: &[f32], training: bool, sheet: bool) -> MenuAction {
        let mut action = MenuAction::None;
        if sheet && mu.row("Voltar", "", |p, c, col| icon_arrow_left(p, c, 14.0, col, 1.6)).clicked() { action = MenuAction::Back; }
        mu.label("Palavras que você mais erra", bold(12.0), FG, 28.0);
        if list.is_empty() {
            mu.label("Você ainda não errou nenhuma palavra.", regular(12.0), MUTED, 34.0);
            return action;
        }
        for (i, (k, m, wrong, seen, rate)) in list.iter().enumerate() {
            let grow = bars.get(i).copied().unwrap_or(0.0).max(0.0);
            mu.item(38.0, false, |p, r, a| {
                p.text(pos2(r.left() + 8.0, r.top() + 13.0), Align2::LEFT_CENTER, k, kana(15.0), alpha(WHITE, a));
                let g = fitted(p, m, regular(11.0), r.width() * 0.42, alpha(MUTED, a));
                p.galley(pos2(r.left() + 8.0, r.top() + 29.0 - g.size().y / 2.0), g, MUTED);
                let track = Rect::from_min_size(pos2(r.left() + r.width() * 0.48, r.top() + 11.0), vec2(r.width() * 0.5 - 8.0, 6.0));
                p.rect_filled(track, 3.0_f32, alpha(Color32::from_white_alpha(18), a));
                let fill = Rect::from_min_size(track.min, vec2((track.width() * rate * grow).max(if grow > 0.05 { 6.0 } else { 0.0 }), 6.0));
                if fill.width() > 0.5 { p.rect_filled(fill.expand(1.5), 4.5_f32, alpha(RED, 0.18 * a)); p.rect_filled(fill, 3.0_f32, alpha(RED, a)); }
                p.text(pos2(track.right(), r.top() + 29.0), Align2::RIGHT_CENTER, format!("errou {wrong} de {seen}"), regular(10.5), alpha(ERR, a));
            });
        }
        let label = if training { "Treinar todas" } else { "Treinar só estas" };
        let item = mu.item(44.0, true, |p, r, a| {
            let b = Rect::from_center_size(r.center(), vec2(r.width() - 16.0, 34.0));
            p.rect_filled(b.translate(vec2(0.0, 3.0)), 11.0_f32, alpha(RED, 0.25 * a));
            p.rect_filled(b, 11.0_f32, alpha(RED, a));
            p.text(b.center(), Align2::CENTER_CENTER, label, bold(13.0), alpha(Color32::WHITE, a));
        });
        if item.clicked() { action = if training { MenuAction::TrainAll } else { MenuAction::TrainMissed }; }
        action
    }

    // ---------- login e mensagens ----------

    fn login(&mut self, ui: &mut egui::Ui, rect: Rect) {
        let painter = ui.painter().clone();
        let card = Rect::from_min_max(pos2(rect.left() + 10.0, rect.top() + BAR_H + 10.0), pos2(rect.right() - 10.0, rect.bottom() - 10.0));
        self.glass_card(&painter, card);
        let w = (card.width() - 36.0).min(270.0);
        let x = card.center().x - w / 2.0;
        let mut y = card.top() + (card.height() * 0.1).max(16.0);
        painter.text(pos2(card.center().x, y), Align2::CENTER_CENTER, "フラッシュカード", regular(12.0), MUTED); y += 28.0;
        painter.text(pos2(card.center().x, y), Align2::CENTER_CENTER, "Flashcards", title(30.0), FG); y += 28.0;
        painter.text(pos2(card.center().x, y), Align2::CENTER_CENTER, "Entre com a sua conta do NihongoClimb", regular(12.0), SOFT); y += 30.0;

        let field = |ui: &mut egui::Ui, y: f32, value: &mut String, hint: &str, password: bool, id: &str| -> egui::Response {
            let r = Rect::from_min_size(pos2(x, y), vec2(w, 40.0));
            let eid = ui.id().with(id);
            let glow = ui.ctx().animate_bool_with_time(eid.with("g"), ui.memory(|m| m.has_focus(eid)), 0.15);
            if glow > 0.01 { painter.rect_filled(r.expand(3.0), 15.0_f32, alpha(RED, 0.12 * glow)); }
            painter.rect_filled(r, 12.0_f32, Color32::from_rgba_unmultiplied(10, 6, 8, 150));
            painter.rect_stroke(r, 12.0_f32, Stroke::new(1.4_f32, alpha(RED, 0.5 + 0.4 * glow)));
            let edit = egui::TextEdit::singleline(value).id(eid).password(password).frame(false).font(regular(14.0)).text_color(Color32::WHITE)
                .hint_text(egui::RichText::new(hint).color(alpha(Color32::WHITE, 0.4))).margin(vec2(12.0, 0.0)).vertical_align(egui::Align::Center);
            ui.put(r.shrink2(vec2(2.0, 4.0)), edit)
        };
        let user = field(ui, y, &mut self.username, "Usuário", false, "user"); y += 48.0;
        if self.username.is_empty() && !self.busy && ui.memory(|m| m.focused().is_none()) { user.request_focus(); }
        let pass = field(ui, y, &mut self.password, "Senha", true, "pass"); y += 54.0;
        let enter_pass = pass.lost_focus() && ui.input(|i| i.key_pressed(Key::Enter));
        if user.lost_focus() && ui.input(|i| i.key_pressed(Key::Enter)) { pass.request_focus(); }

        let btn = Rect::from_min_size(pos2(x, y), vec2(w, 40.0));
        let (resp, t) = hit(ui, btn, "login");
        painter.rect_filled(btn.translate(vec2(0.0, 4.0)), 12.0_f32, alpha(RED, 0.22 + 0.12 * t));
        painter.rect_filled(btn, 12.0_f32, if self.busy { alpha(RED, 0.55) } else { mix(RED, Color32::from_rgb(245, 95, 95), t) });
        painter.text(btn.center(), Align2::CENTER_CENTER, if self.busy { "Entrando…" } else { "Entrar" }, bold(14.0), Color32::WHITE);
        y += 60.0;
        if !self.login_error.is_empty() { painter.text(pos2(card.center().x, y - 6.0), Align2::CENTER_CENTER, &self.login_error, regular(12.0), ERR); y += 22.0; }
        let link = Rect::from_center_size(pos2(card.center().x, y + 4.0), vec2(150.0, 22.0));
        let (l, lt) = hit(ui, link, "signup");
        painter.text(link.center(), Align2::CENTER_CENTER, "Criar conta no site", regular(12.0), mix(MUTED, RED_SOFT, lt));
        if l.clicked() { ui.ctx().open_url(egui::OpenUrl::new_tab(format!("{}/register", crate::base_url()))); }

        let can = !self.busy && !self.username.trim().is_empty() && !self.password.is_empty();
        if (resp.clicked() || enter_pass) && can {
            self.busy = true; self.login_error.clear();
            let _ = self.api.tx.send(Request::Login { username: self.username.trim().to_string(), password: self.password.clone() });
        }
    }

    /// Telas de aviso (carregando, falha, sem palavras) no mesmo cartão de vidro do estudo, como os avisos da janelinha do site:
    /// título, texto em cinza e, quando faz sentido, um botão. Na faixa compacta vira uma linha só.
    fn message(&mut self, ui: &mut egui::Ui, rect: Rect, title_text: &str, text: &str, button: Option<(&str, MsgAction)>, spinner: bool) {
        let painter = ui.painter().clone();
        if rect.height() < STRIP_BELOW {
            let area = Rect::from_min_max(pos2(rect.left() + 8.0, rect.top() + BAR_H + 6.0), pos2(rect.right() - 8.0, rect.bottom() - 8.0));
            if area.height() < 20.0 { return; }
            painter.rect_filled(area, 12.0_f32, Color32::from_rgba_unmultiplied(16, 10, 12, 120));
            painter.rect_stroke(area, 12.0_f32, Stroke::new(1.0_f32, Color32::from_rgba_unmultiplied(255, 160, 160, 50)));
            let line = if title_text.is_empty() { text.to_string() } else { title_text.to_string() };
            let g = fitted(&painter, &line, regular(12.5), area.width() - 20.0, SOFT);
            painter.galley(area.center() - g.size() / 2.0, g, Color32::WHITE);
            if spinner { ui.ctx().request_repaint(); }
            return;
        }
        let card = Rect::from_min_max(pos2(rect.left() + 10.0, rect.top() + BAR_H + 10.0), pos2(rect.right() - 10.0, rect.bottom() - 10.0));
        self.glass_card(&painter, card);
        let width = (card.width() - 48.0).max(60.0);
        let body = painter.layout(text.to_string(), regular(12.5), alpha(Color32::from_rgb(156, 163, 175), 1.0), width);
        let body = { let mut job = (*body.job).clone(); job.halign = egui::Align::Center; painter.ctx().fonts(|f| f.layout_job(job)) };
        let title_h = if title_text.is_empty() { 0.0 } else { 30.0 };
        let block = if spinner { 40.0 } else { 0.0 } + title_h + body.size().y + if button.is_some() { 56.0 } else { 0.0 };
        let mut y = card.center().y - block / 2.0;
        if spinner {
            // Arco vermelho girando, com o trilho apagado por baixo.
            let c = pos2(card.center().x, y + 14.0);
            let t = ui.input(|i| i.time) as f32;
            painter.circle_stroke(c, 11.0, Stroke::new(2.5_f32, Color32::from_white_alpha(18)));
            let start = t * 5.0;
            let pts: Vec<Pos2> = (0..=20).map(|i| { let a = start + 1.9 * i as f32 / 20.0; c + vec2(11.0 * a.cos(), 11.0 * a.sin()) }).collect();
            painter.add(egui::Shape::line(pts, Stroke::new(2.5_f32, RED_SOFT)));
            ui.ctx().request_repaint();
            y += 40.0;
        }
        if !title_text.is_empty() {
            painter.text(pos2(card.center().x, y + 11.0), Align2::CENTER_CENTER, title_text, bold(17.0), WHITE);
            y += title_h;
        }
        // Centralizado linha a linha (`halign`): o x do galley é o centro.
        painter.galley(pos2(card.center().x, y), body.clone(), Color32::WHITE);
        y += body.size().y;
        if let Some((label, action)) = button {
            let g = painter.layout_no_wrap(label.to_string(), bold(13.0), Color32::WHITE);
            let btn = Rect::from_center_size(pos2(card.center().x, y + 34.0), vec2(g.size().x + 40.0, 38.0));
            let (resp, t) = hit(ui, btn, ("msg", label));
            painter.rect_filled(btn.translate(vec2(0.0, 4.0)), 12.0_f32, alpha(RED, 0.25 + 0.15 * t));
            painter.rect_filled(btn, 12.0_f32, mix(RED, Color32::from_rgb(245, 95, 95), t));
            painter.galley(btn.center() - g.size() / 2.0, g, Color32::WHITE);
            if resp.clicked() {
                match action {
                    MsgAction::Retry => if let Some(token) = self.token.clone() { self.screen = Screen::Loading; let _ = self.api.tx.send(Request::Deck { token }); },
                    MsgAction::AllModules => { self.selected.clear(); self.apply_modules(); }
                }
            }
        }
    }

    fn keyboard(&mut self, ctx: &egui::Context) {
        // Teclado só fica de lado enquanto um painel está realmente na tela (na faixa ele não aparece).
        let panel_shown = self.panel != Panel::None && ctx.screen_rect().height() >= STRIP_BELOW;
        if !matches!(self.screen, Screen::Study) || panel_shown { return; }
        let kb_typing = self.keyboard_active && self.writing && self.phase == Phase::Asking;
        let typing = (ctx.memory(|m| m.focused().is_some()) || kb_typing) && self.writing && self.phase == Phase::Asking;
        let (up, right, left, enter, m, w) = ctx.input(|i| {
            let plain = !i.modifiers.ctrl && !i.modifiers.alt && !i.modifiers.command;
            (plain && i.key_pressed(Key::ArrowUp), plain && i.key_pressed(Key::ArrowRight), plain && i.key_pressed(Key::ArrowLeft), i.key_pressed(Key::Enter), plain && i.key_pressed(Key::M), plain && i.key_pressed(Key::W))
        });
        if enter { self.pulses.enter.trigger(); }
        // Teclado de hiragana na tela: o teclado do computador continua valendo (romaji vira hiragana ao digitar).
        if kb_typing {
            let (typed, back) = ctx.input(|i| (i.events.iter().filter_map(|e| if let egui::Event::Text(t) = e { Some(t.as_str()) } else { None }).collect::<String>(), i.key_pressed(Key::Backspace)));
            if !typed.is_empty() { self.input = crate::keyboard::push_typed(&self.input, &typed); }
            if back { self.input = kana::backspace(&self.input); }
            if enter { self.submit(); return; }
        }
        if enter && self.phase == Phase::Summary { self.start_round(); return; }
        if enter && self.phase == Phase::Wrong && self.phase_at.elapsed() > Duration::from_millis(150) { self.advance(); return; }
        if typing { return; }
        if m { let next = self.mode.next(); self.set_mode(next); return; }
        if w && ctx.screen_rect().height() >= STRIP_BELOW { let on = !self.writing; self.set_writing(on); return; }
        if up { self.act(ctx, Action::Reveal); }
        if right { self.act(ctx, Action::Right); }
        if left { self.act(ctx, Action::Left); }
    }
}

/// A fila de respostas guardadas é de uma conta só. Ao carregar o baralho da conta `me`, a fila de outra conta fica guardada
/// à parte (volta quando a dona entrar de novo) e a fila guardada desta conta, se houver, volta a ser a fila de envio.
/// Devolve `true` se a fila de envio trocou de dona.
fn claim_outbox(outbox: &mut Vec<PendingReview>, owner: &mut Option<String>, parked: &mut HashMap<String, Vec<PendingReview>>, me: &str, resumed: bool) -> bool {
    let current = match owner.take() {
        Some(o) => Some(o),
        // Fila de antes de guardar a dona: é desta conta se a sessão veio salva; num login novo não dá para saber de quem é.
        None if resumed => Some(me.to_string()),
        None => None,
    };
    let switched = current.as_deref() != Some(me);
    if switched {
        let theirs = std::mem::take(outbox);
        if let Some(o) = current { if !theirs.is_empty() { parked.entry(o).or_default().extend(theirs); } }
    }
    if let Some(mine) = parked.remove(me) { outbox.extend(mine); }
    *owner = Some(me.to_string());
    switched
}

/// O que o usuário escolheu num menu (aplicado depois de desenhar).
#[derive(Clone, Copy, PartialEq)]
enum MenuAction { None, Back, Open(Panel), Mode(Mode), Sound, Site, Logout, Hotkeys, KanaKeyboard, TrainMissed, TrainAll, Done }

/// Fotografia do estado que o menu ≡ mostra (o menu é desenhado sem acesso ao app).
struct MenuInfo { name: String, logged: bool, has_modules: bool, modules_label: String, sound: bool, has_hotkeys: bool, combo: Option<Combo>, kana_on: bool, training: bool, has_words: bool }

pub fn module_label(modules: &[Module], selected: &[String]) -> String {
    match selected.len() {
        0 => "Todos".into(),
        1 => modules.iter().find(|m| m.id == selected[0]).map(|m| m.title.clone()).unwrap_or_else(|| "1".into()),
        n => format!("{n} selecionados"),
    }
}

impl eframe::App for App {
    fn clear_color(&self, _visuals: &egui::Visuals) -> [f32; 4] { [7.0 / 255.0, 7.0 / 255.0, 10.0 / 255.0, 1.0] }

    fn save(&mut self, storage: &mut dyn eframe::Storage) {
        if self.demo.is_some() { return; }
        storage.set_string("token", self.token.clone().unwrap_or_default());
        storage.set_string("mode", serde_json::to_string(&self.mode).unwrap_or_default());
        let writing = self.writing_before_strip.unwrap_or(self.writing);
        storage.set_string("writing", if writing { "on" } else { "off" }.into());
        storage.set_string("pinned", if self.pinned { "on" } else { "off" }.into());
        storage.set_string("kana_keyboard", if self.kana_keyboard { "on" } else { "off" }.into());
        storage.set_string("hotkeys", serde_json::to_string(&self.combo_pref).unwrap_or_default());
        storage.set_string("sound", if self.sfx.enabled { "on" } else { "off" }.into());
        storage.set_string("modules", serde_json::to_string(&self.selected).unwrap_or_else(|_| "[]".into()));
        storage.set_string("outbox", serde_json::to_string(&self.outbox).unwrap_or_else(|_| "[]".into()));
        storage.set_string("outbox_owner", self.outbox_owner.clone().unwrap_or_default());
        storage.set_string("outbox_parked", serde_json::to_string(&self.parked).unwrap_or_else(|_| "{}".into()));
    }

    fn auto_save_interval(&self) -> Duration { Duration::from_secs(5) }

    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        if let Some(mut demo) = self.demo.take() {
            for cmd in demo.step(ctx) {
                match cmd {
                    crate::demo::Cmd::Reveal => self.revealed = !self.revealed,
                    crate::demo::Cmd::Press => self.pulses.right.trigger(),
                    crate::demo::Cmd::TrainMissed => self.train_missed(),
                    crate::demo::Cmd::Grow => { let w = ctx.screen_rect().width(); self.set_compact(ctx, false, w); }
                    crate::demo::Cmd::OpenFromRow(panel) => {
                        // Linha "Módulos" do menu ≡ na posição da janela padrão (logo abaixo de "Conta").
                        let w = ctx.screen_rect().right();
                        self.menu_for(panel).set_origin(Some(Rect::from_min_size(pos2(w - 232.0, BAR_H + 4.0 + 6.0 + 24.0), vec2(206.0, 34.0))));
                        self.panel = panel;
                    }
                    crate::demo::Cmd::Fan(key) => self.keyboard.request_fan(key),
                    crate::demo::Cmd::Type(t) => { self.input = t; self.submit(); }
                    crate::demo::Cmd::Typing(t) => { self.input = deck::romaji_to_kana(&t); }
                    crate::demo::Cmd::Right => self.grade(true),
                    crate::demo::Cmd::Left => self.grade(false),
                    crate::demo::Cmd::Finish => { let mut guard = 0; while self.phase != Phase::Summary && guard < 100 { self.grade(true); if self.phase == Phase::Right { self.advance(); } guard += 1; } }
                    crate::demo::Cmd::Open(panel) => self.panel = panel,
                }
            }
            self.demo = Some(demo);
        }
        self.pump(ctx);
        // Faixa compacta não tem campo: com a escrita ligada as setas não passariam a carta. Desliga sozinha e religa ao crescer.
        let strip_now = ctx.screen_rect().height() < STRIP_BELOW;
        if strip_now && self.writing { self.writing_before_strip = Some(true); self.set_writing(false); }
        if !strip_now { if let Some(on) = self.writing_before_strip.take() { if on && !self.writing { self.set_writing(true); } } }
        let actions: Vec<Action> = std::iter::from_fn(|| self.hotkey_rx.try_recv().ok())
            .filter(|e| e.state == HotKeyState::Pressed)
            .filter_map(|e| self.hotkeys.iter().find(|(key, _)| key.id() == e.id).map(|(_, a)| *a))
            .collect();
        for action in actions { self.act(ctx, action); }
        self.keyboard(ctx);

        // Animações: troca de face e avanço automático depois do acerto.
        let dt = ctx.input(|i| i.stable_dt).min(0.05);
        if matches!(self.screen, Screen::Study) { self.sync_roll(); }
        // Demonstração: `NIHONGO_ROLL=0.4` congela a rolagem aos 0,4 × 0,5 s depois da troca, para conferir o meio.
        let freeze = self.demo.as_ref().and(std::env::var("NIHONGO_ROLL").ok()).and_then(|v| v.parse::<f32>().ok()).is_some_and(|t| self.roll_clock >= t * 0.5);
        self.roll_clock += dt;
        let rolling = !freeze && (self.face_roll.step(dt) | self.reading_roll.step(dt));
        if rolling { ctx.request_repaint(); }
        let moving = self.menu_main.step(dt) | self.menu_mode.step(dt) | self.menu_modules.step(dt) | self.menu_missed.step(dt)
            | self.missed_bars.iter_mut().fold(false, |m, b| { b.step(dt); m | !b.settled() }) | self.keyboard.step(dt) | self.pulses.step(dt) | self.score_ok.step(dt) | self.score_err.step(dt) | { self.progress.step(dt); !self.progress.settled() } | self.shake.step(dt);
        let sizing = self.step_size(ctx, dt);
        if moving || sizing { ctx.request_repaint(); }
        if self.phase == Phase::Right {
            let wait = if self.writing { ADVANCE_TYPED } else { ADVANCE_SELF };
            // Avanço depois do acerto: o pedido ao egui e, de reserva, o despertador na mesma hora.
            if self.phase_at.elapsed() >= wait { self.advance(); } else { ctx.request_repaint_after(wait - self.phase_at.elapsed()); self.waker.wake_at(self.phase_at + wait); }
        }
        if let Some((_, at)) = self.flash { if at.elapsed() > Duration::from_millis(500) { self.flash = None; } else { ctx.request_repaint(); } }
        // Enquanto algo anima, o despertador de reserva garante o próximo quadro se o eframe perder o pedido.
        if rolling || moving || sizing || self.flash.is_some() { self.waker.wake_at(Instant::now() + Duration::from_millis(40)); }

        let mut screen = Rect::NOTHING;
        egui::CentralPanel::default().frame(egui::Frame::none()).show(ctx, |ui| {
            let rect = ui.max_rect();
            screen = rect;
            // Janela minimizada ou pequena demais para desenhar: não faz nada neste quadro.
            if !rect.is_finite() || rect.width() < 60.0 || rect.height() < 40.0 { return; }
            let painter = ui.painter().clone();
            self.backdrop(&painter, rect);
            let strip = rect.height() < STRIP_BELOW;
            match self.screen {
                Screen::Login => if strip { self.message(ui, rect, "", "Aumente a janela para entrar.", None, false) } else { self.login(ui, rect) },
                Screen::Loading => self.message(ui, rect, "", "Carregando suas palavras…", None, true),
                Screen::Failed(ref message) => { let m = message.clone(); self.message(ui, rect, "Não deu para carregar", &m, Some(("Tentar de novo", MsgAction::Retry)), false) }
                Screen::Study => {
                    if self.all_words.is_empty() { self.message(ui, rect, "Ainda sem palavras", "Chegue à prática com ajuda do nível Palavras de um módulo no site.", Some(("Atualizar", MsgAction::Retry)), false); }
                    else if self.words.is_empty() { self.message(ui, rect, "Nenhuma palavra", "Os módulos escolhidos não têm palavras.", Some(("Usar todos os módulos", MsgAction::AllModules)), false); }
                    else if strip { self.strip(ui, rect); }
                    else { self.study(ui, ctx, rect); }
                }
            }
            self.title_bar(ui, ctx, rect, strip);
            // Brilho de acerto/erro na borda arredondada.
            if let Some((ok, at)) = self.flash {
                let a = 1.0 - at.elapsed().as_secs_f32() / 0.5;
                let c = if ok { GREEN } else { RED };
                painter.rect_stroke(rect.shrink(1.5), RADIUS - 1.0, Stroke::new(2.0_f32, alpha(c, a)));
                painter.rect_stroke(rect.shrink(4.0), RADIUS - 3.0, Stroke::new(4.0_f32, alpha(c, 0.18 * a)));
            }
            painter.rect_stroke(rect.shrink(0.5), RADIUS, Stroke::new(1.0_f32, Color32::from_white_alpha(30)));
            // Canto para redimensionar (a janela não tem moldura do sistema).
            let grip = Rect::from_min_size(rect.right_bottom() - vec2(18.0, 18.0), vec2(18.0, 18.0));
            let g = ui.interact(grip, ui.id().with("grip"), Sense::drag()).on_hover_cursor(CursorIcon::ResizeNwSe);
            for i in 0..2 { let d = 5.0 + i as f32 * 4.0; painter.line_segment([grip.right_bottom() - vec2(d, 4.0), grip.right_bottom() - vec2(4.0, d)], Stroke::new(1.2_f32, Color32::from_white_alpha(60))); }
            // Não usa o "modo de redimensionar" do Windows (BeginResize): com janela transparente e OpenGL ele recria a superfície
            // da placa de vídeo a cada passo e travava o computador. Aqui o canto acompanha o ponteiro e o app pede o tamanho novo,
            // no máximo uma vez por quadro (~60/s), com o canto superior esquerdo parado.
            if g.dragged() {
                // Arrastar o canto manda: a mola do tamanho para.
                self.size_anim = None;
                if let Some(p) = ctx.input(|i| i.pointer.latest_pos()) {
                    let anchor = *self.resize_anchor.get_or_insert(rect.max - p);
                    let want = (p + anchor - rect.min).max(vec2(200.0, 88.0)).round();
                    if (want - rect.size()).length() >= 1.0 && self.last_resize.elapsed() >= Duration::from_millis(16) {
                        ctx.send_viewport_cmd(egui::ViewportCommand::InnerSize(want));
                        self.last_resize = Instant::now();
                    }
                    ctx.request_repaint();
                }
            } else { self.resize_anchor = None; }
        });
        if screen.is_finite() && screen.width() >= 60.0 { self.panels(ctx, screen); }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn review(id: &str) -> PendingReview {
        PendingReview { review_id: id.into(), word_id: "w".into(), direction: "jp-pt".into(), value: String::new(), correct: true, at: 0, round_id: None, method: None }
    }
    fn ids(list: &[PendingReview]) -> Vec<&str> { list.iter().map(|r| r.review_id.as_str()).collect() }

    #[test]
    fn fila_de_outra_conta_nao_vai_para_a_conta_nova() {
        let (mut outbox, mut owner, mut parked) = (vec![review("a1")], Some("ana".to_string()), HashMap::new());
        assert!(claim_outbox(&mut outbox, &mut owner, &mut parked, "bia", false));
        assert!(outbox.is_empty());
        assert_eq!(owner.as_deref(), Some("bia"));
        assert_eq!(ids(&parked["ana"]), ["a1"]);
        // A Bia responde; depois a Ana entra de novo e recebe a fila dela de volta, sem levar a da Bia.
        outbox.push(review("b1"));
        assert!(claim_outbox(&mut outbox, &mut owner, &mut parked, "ana", false));
        assert_eq!(ids(&outbox), ["a1"]);
        assert_eq!(ids(&parked["bia"]), ["b1"]);
    }

    #[test]
    fn mesma_conta_mantem_a_fila() {
        let (mut outbox, mut owner, mut parked) = (vec![review("a1")], Some("ana".to_string()), HashMap::new());
        assert!(!claim_outbox(&mut outbox, &mut owner, &mut parked, "ana", false));
        assert_eq!(ids(&outbox), ["a1"]);
        assert!(parked.is_empty());
    }

    #[test]
    fn fila_antiga_sem_dona() {
        // Sessão salva: a fila é desta conta.
        let (mut outbox, mut owner, mut parked) = (vec![review("x")], None, HashMap::new());
        assert!(!claim_outbox(&mut outbox, &mut owner, &mut parked, "ana", true));
        assert_eq!(ids(&outbox), ["x"]);
        // Login novo: não dá para saber de quem é; não envia para a conta que entrou.
        let (mut outbox, mut owner, mut parked) = (vec![review("x")], None, HashMap::new());
        assert!(claim_outbox(&mut outbox, &mut owner, &mut parked, "bia", false));
        assert!(outbox.is_empty());
        assert_eq!(owner.as_deref(), Some("bia"));
    }
}
