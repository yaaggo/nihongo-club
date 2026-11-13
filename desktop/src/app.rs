//! Janela e rodada. Mesmo comportamento da janelinha do site (`/flashcards/mini`):
//! escrevendo (Enter confere) ou no modo de confiança (espaço revela/volta, → acertei, ← não sei).
//! Ctrl+Alt+→ ← Espaço funcionam com outro programa em foco; Ctrl+Alt+N minimiza/restaura.

use crate::api::{self, Api, PendingReview, Request, Response};
use crate::deck::{self, Direction, FlashWord, Mode, WordStat};
use egui::{pos2, vec2, Align2, Color32, CursorIcon, FontFamily, FontId, Key, Pos2, Rect, Rounding, Sense, Stroke, TextureHandle, Vec2};
use global_hotkey::hotkey::{Code, HotKey, Modifiers};
use global_hotkey::{GlobalHotKeyEvent, GlobalHotKeyManager, HotKeyState};
use rand::rngs::ThreadRng;
use std::collections::HashMap;
use std::sync::mpsc::{channel, Receiver};
use std::time::{Duration, Instant};

const RED: Color32 = Color32::from_rgb(239, 68, 68);
const RED_SOFT: Color32 = Color32::from_rgb(248, 113, 113);
const OK: Color32 = Color32::from_rgb(134, 239, 172);
const ERR: Color32 = Color32::from_rgb(252, 165, 165);
const FG: Color32 = Color32::from_rgb(240, 232, 226);
const SOFT: Color32 = Color32::from_rgb(201, 193, 196);
const MUTED: Color32 = Color32::from_rgb(143, 136, 140);
const BAR_H: f32 = 32.0;
/// Acertou digitando: tempo para ler o "Certo!". Acertou no modo de confiança: só o brilho verde.
const ADVANCE_TYPED: Duration = Duration::from_millis(850);
const ADVANCE_SELF: Duration = Duration::from_millis(320);
/// Duração da troca pergunta ⇄ resposta.
const MORPH_SECS: f32 = 0.24;

#[derive(Clone, Copy, PartialEq)]
enum Phase { Asking, Right, Wrong, Summary }
#[derive(Clone, Copy, PartialEq)]
enum Action { Right, Left, Reveal, ToggleWindow }
enum Screen { Login, Loading, Study, Failed(String) }

#[derive(Clone)]
struct Card { word: usize, repeat: bool, dir: Direction }

fn bold(size: f32) -> FontId { FontId::new(size, FontFamily::Name("bold".into())) }
fn regular(size: f32) -> FontId { FontId::new(size, FontFamily::Proportional) }
fn kana(size: f32) -> FontId { FontId::new(size, FontFamily::Name("kana".into())) }
fn title(size: f32) -> FontId { FontId::new(size, FontFamily::Name("title".into())) }
fn alpha(c: Color32, a: f32) -> Color32 { c.gamma_multiply(a.clamp(0.0, 1.0)) }
fn ease_out(t: f32) -> f32 { 1.0 - (1.0 - t).powi(3) }
fn ease_in(t: f32) -> f32 { t * t }
/// Leve mola no fim (a resposta "assenta" no lugar).
fn ease_out_back(t: f32) -> f32 { let c = 1.6; 1.0 + (c + 1.0) * (t - 1.0).powi(3) + c * (t - 1.0).powi(2) }

pub struct App {
    api: Api,
    hotkeys: Option<(GlobalHotKeyManager, Vec<(u32, Action)>)>,
    hotkey_rx: Receiver<GlobalHotKeyEvent>,
    bg: TextureHandle,
    flowers: TextureHandle,
    screen: Screen,
    token: Option<String>,
    name: String,
    username: String,
    password: String,
    login_error: String,
    busy: bool,
    words: Vec<FlashWord>,
    stats: HashMap<String, WordStat>,
    outbox: Vec<PendingReview>,
    inflight: Option<String>,
    retry_at: Option<Instant>,
    mode: Mode,
    writing: bool,
    pinned: bool,
    compact: bool,
    menu: bool,
    rng: ThreadRng,
    queue: Vec<Card>,
    pos: usize,
    phase: Phase,
    revealed: bool,
    morph: f32,
    input: String,
    given: String,
    first_right: usize,
    missed: Vec<usize>,
    last_word: Option<String>,
    round_id: String,
    phase_at: Instant,
    flash: Option<(bool, Instant)>,
    focus_input: bool,
    /// Só no build de desenvolvimento: `NIHONGO_DEMO` + `NIHONGO_SHOT` para conferir o visual sem login.
    demo: Option<crate::demo::Demo>,
}

fn texture(ctx: &egui::Context, name: &str, bytes: &[u8]) -> TextureHandle {
    let img = image::load_from_memory(bytes).expect("imagem embutida").to_rgba8();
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
        let outbox: Vec<PendingReview> = get("outbox").and_then(|o| serde_json::from_str(&o).ok()).unwrap_or_default();

        // Atalhos globais: o evento chega mesmo com a janela sem foco e acorda a interface.
        let (hk_tx, hotkey_rx) = channel();
        let wake = ctx.clone();
        GlobalHotKeyEvent::set_event_handler(Some(move |event: GlobalHotKeyEvent| { let _ = hk_tx.send(event); wake.request_repaint(); }));
        let hotkeys = GlobalHotKeyManager::new().ok().map(|manager| {
            let mods = Some(Modifiers::CONTROL | Modifiers::ALT);
            let mut ids = Vec::new();
            for (code, action) in [(Code::ArrowRight, Action::Right), (Code::ArrowLeft, Action::Left), (Code::Space, Action::Reveal), (Code::KeyN, Action::ToggleWindow)] {
                let key = HotKey::new(mods, code);
                if manager.register(key).is_ok() { ids.push((key.id(), action)); }
            }
            (manager, ids)
        });

        let mut app = Self {
            api: api::start(crate::base_url(), ctx.clone()),
            hotkeys, hotkey_rx,
            bg: texture(&ctx, "bg", include_bytes!("../assets/bg.jpg")),
            flowers: texture(&ctx, "flowers", include_bytes!("../assets/flowers.png")),
            screen: if token.is_some() { Screen::Loading } else { Screen::Login },
            token, name: String::new(), username: String::new(), password: String::new(), login_error: String::new(), busy: false,
            words: Vec::new(), stats: HashMap::new(), outbox, inflight: None, retry_at: None,
            mode, writing, pinned, compact: false, menu: false, rng: rand::thread_rng(),
            queue: Vec::new(), pos: 0, phase: Phase::Asking, revealed: false, morph: 0.0, input: String::new(), given: String::new(),
            first_right: 0, missed: Vec::new(), last_word: None, round_id: uuid::Uuid::new_v4().to_string(),
            phase_at: Instant::now(), flash: None, focus_input: true, demo: None,
        };
        if !app.pinned { ctx.send_viewport_cmd(egui::ViewportCommand::WindowLevel(egui::WindowLevel::Normal)); }
        if let Some(demo) = crate::demo::Demo::from_env() {
            app.words = crate::demo::words(); app.writing = demo.writing; app.mode = demo.mode; app.token = None; app.outbox.clear();
            app.screen = if demo.login { Screen::Login } else { Screen::Study }; app.name = "Demo".into(); app.start_round(); app.queue.sort_by_key(|c| c.word); app.demo = Some(demo);
            return app;
        }
        if let Some(token) = app.token.clone() { let _ = app.api.tx.send(Request::Deck { token }); }
        app
    }

    // ---------- rodada ----------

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
        self.reset_card();
        self.phase = if self.queue.is_empty() { Phase::Summary } else { Phase::Asking };
    }

    fn reset_card(&mut self) {
        self.phase = Phase::Asking; self.revealed = false; self.morph = 0.0; self.input.clear(); self.given.clear(); self.focus_input = true; self.phase_at = Instant::now();
    }

    fn card(&self) -> Option<&Card> { if self.phase == Phase::Summary { None } else { self.queue.get(self.pos) } }
    fn cards(&self) -> usize { if self.mode == Mode::Both { self.words.len() * 2 } else { self.words.len() } }
    fn first_tries(&self) -> usize { self.first_right + self.missed.len() }

    fn record(&mut self, correct: bool, typed: String, method: Option<&str>) {
        let Some(card) = self.card().cloned() else { return };
        let word = self.words[card.word].clone();
        if !card.repeat {
            let next = deck::next_stat(self.stats.get(&word.id), correct, deck::now_ms());
            self.stats.insert(word.id.clone(), next);
            self.outbox.push(PendingReview {
                review_id: uuid::Uuid::new_v4().to_string(), word_id: word.id.clone(), direction: card.dir.api().into(), value: typed, correct,
                at: chrono::Utc::now().timestamp_millis(), round_id: Some(self.round_id.clone()), method: method.map(str::to_string),
            });
            if correct { self.first_right += 1 } else { self.missed.push(card.word) }
        }
        if !correct {
            let at = self.pos + 1 + deck::reinsert_offset(self.queue.len() - self.pos - 1, &mut self.rng);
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
        self.given = self.input.trim().to_string();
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
        if !matches!(self.screen, Screen::Study) { return; }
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

    fn set_mode(&mut self, mode: Mode) { if self.mode != mode { self.mode = mode; self.start_round(); } }

    // ---------- rede ----------

    fn pump(&mut self, ctx: &egui::Context) {
        while let Ok(response) = self.api.rx.try_recv() {
            match response {
                Response::LoggedIn { token } => {
                    self.token = Some(token.clone()); self.password.clear(); self.login_error.clear(); self.screen = Screen::Loading;
                    let _ = self.api.tx.send(Request::Deck { token });
                }
                Response::LoginFailed(message) => { self.busy = false; self.login_error = message; }
                Response::Deck(d) => {
                    self.busy = false; self.name = d.display_name; self.words = d.words;
                    // Notas ainda não enviadas continuam valendo localmente.
                    self.stats = d.stats;
                    self.screen = Screen::Study; self.start_round();
                }
                Response::DeckFailed { message, unauthorized } => {
                    self.busy = false;
                    if unauthorized { self.logout(); self.login_error = "Sua sessão expirou. Entre de novo.".into(); } else { self.screen = Screen::Failed(message); }
                }
                Response::ReviewSaved(id) => { self.outbox.retain(|r| r.review_id != id); self.inflight = None; self.retry_at = None; }
                Response::ReviewFailed { review_id, unauthorized, drop } => {
                    self.inflight = None;
                    if drop { self.outbox.retain(|r| r.review_id != review_id); }
                    else { self.retry_at = Some(Instant::now() + Duration::from_secs(10)); }
                    if unauthorized { self.logout(); self.login_error = "Sua sessão expirou. Entre de novo para salvar as respostas.".into(); }
                }
            }
        }
        // Fila de envio: uma por vez, em ordem; sem rede, tenta de novo a cada 10 s.
        if self.inflight.is_none() && self.retry_at.map_or(true, |t| Instant::now() >= t) {
            if let (Some(token), Some(review)) = (self.token.clone(), self.outbox.first().cloned()) {
                self.inflight = Some(review.review_id.clone());
                let _ = self.api.tx.send(Request::Review { token, review });
            }
        }
        if let Some(t) = self.retry_at { ctx.request_repaint_after(t.saturating_duration_since(Instant::now())); }
    }

    fn logout(&mut self) { self.token = None; self.screen = Screen::Login; self.words.clear(); self.queue.clear(); }

    // ---------- desenho ----------

    fn backdrop(&self, painter: &egui::Painter, rect: Rect) {
        // Wallpaper do site recortado na lua e no Fuji, com o vidro fosco já aplicado na imagem.
        let img = self.bg.size_vec2();
        let (ia, ra) = (img.x / img.y, rect.width() / rect.height());
        let uv = if ra > ia { let h = ia / ra; Rect::from_min_max(pos2(0.0, (1.0 - h) * 0.4), pos2(1.0, (1.0 - h) * 0.4 + h)) } else { let w = ra / ia; Rect::from_min_max(pos2((1.0 - w) * 0.7, 0.0), pos2((1.0 - w) * 0.7 + w, 1.0)) };
        painter.image(self.bg.id(), rect, uv, Color32::WHITE);
        painter.rect_filled(rect, 0.0_f32, Color32::from_rgba_unmultiplied(7, 7, 10, 40));
        let fw = (rect.width() * 0.8).min(300.0);
        let fr = Rect::from_min_size(pos2(rect.right() - fw * 0.84, rect.top() + BAR_H - 6.0), vec2(fw, fw * 2.0 / 3.0));
        painter.image(self.flowers.id(), fr, Rect::from_min_max(pos2(0.0, 0.0), pos2(1.0, 1.0)), alpha(Color32::WHITE, 0.45));
    }

    fn icon_button(&self, ui: &mut egui::Ui, rect: Rect, id: &str, draw: impl Fn(&egui::Painter, Rect, Color32)) -> bool {
        let resp = ui.interact(rect, ui.id().with(id), Sense::click()).on_hover_cursor(CursorIcon::PointingHand);
        if resp.hovered() { ui.painter().rect_filled(rect, 7.0_f32, Color32::from_white_alpha(22)); }
        draw(ui.painter(), rect, if resp.hovered() { Color32::WHITE } else { Color32::from_rgb(168, 161, 165) });
        resp.clicked()
    }

    fn title_bar(&mut self, ui: &mut egui::Ui, ctx: &egui::Context, rect: Rect) {
        let bar = Rect::from_min_size(rect.min, vec2(rect.width(), BAR_H));
        let painter = ui.painter().clone();
        painter.rect_filled(bar, 0.0_f32, Color32::from_rgba_unmultiplied(0, 0, 0, 80));
        painter.line_segment([bar.left_bottom(), bar.right_bottom()], Stroke::new(1.0_f32, Color32::from_white_alpha(14)));
        // Arrastar a janela pela barra.
        let drag = ui.interact(bar, ui.id().with("drag"), Sense::click_and_drag());
        if drag.drag_started() { ctx.send_viewport_cmd(egui::ViewportCommand::StartDrag); }
        // Torii desenhado (sem depender de emoji na fonte).
        let o = pos2(bar.left() + 12.0, bar.center().y - 6.0);
        let s = Stroke::new(1.8_f32, RED_SOFT);
        painter.line_segment([o, o + vec2(14.0, 0.0)], s);
        painter.line_segment([o + vec2(2.0, 4.0), o + vec2(12.0, 4.0)], s);
        painter.line_segment([o + vec2(3.5, 1.0), o + vec2(3.5, 13.0)], s);
        painter.line_segment([o + vec2(10.5, 1.0), o + vec2(10.5, 13.0)], s);
        painter.text(pos2(bar.left() + 32.0, bar.center().y), Align2::LEFT_CENTER, "NihongoClimb", bold(12.0), SOFT);

        let mut x = bar.right() - 4.0;
        let mut slot = || { x -= 28.0; Rect::from_center_size(pos2(x + 14.0, bar.center().y), vec2(26.0, 24.0)) };
        let close = slot(); let min = slot(); let compact = slot(); let pin = slot(); let menu = slot();
        if self.icon_button(ui, close, "close", |p, r, c| { let s = Stroke::new(1.5_f32, c); let d = 4.5; p.line_segment([r.center() - vec2(d, d), r.center() + vec2(d, d)], s); p.line_segment([r.center() + vec2(-d, d), r.center() + vec2(d, -d)], s); }) {
            ctx.send_viewport_cmd(egui::ViewportCommand::Close);
        }
        if self.icon_button(ui, min, "min", |p, r, c| { p.line_segment([r.center() - vec2(5.0, 0.0), r.center() + vec2(5.0, 0.0)], Stroke::new(1.5_f32, c)); }) {
            ctx.send_viewport_cmd(egui::ViewportCommand::Minimized(true));
        }
        let compacted = self.compact;
        if self.icon_button(ui, compact, "compact", move |p, r, c| { let b = Rect::from_center_size(r.center(), if compacted { vec2(10.0, 8.0) } else { vec2(10.0, 4.0) }); p.rect_stroke(b, 1.5_f32, Stroke::new(1.4_f32, c)); }) {
            self.compact = !self.compact;
            let size = if self.compact { vec2(rect.width().max(300.0), 112.0) } else { vec2(rect.width().max(300.0), 420.0) };
            ctx.send_viewport_cmd(egui::ViewportCommand::InnerSize(size));
        }
        let pinned = self.pinned;
        if self.icon_button(ui, pin, "pin", move |p, r, c| {
            let col = if pinned { RED_SOFT } else { c };
            p.circle_stroke(r.center() - vec2(0.0, 2.5), 3.2, Stroke::new(1.4_f32, col));
            p.line_segment([r.center() + vec2(0.0, 0.8), r.center() + vec2(0.0, 6.0)], Stroke::new(1.4_f32, col));
            if pinned { p.circle_filled(r.center() - vec2(0.0, 2.5), 1.6, col); }
        }) {
            self.pinned = !self.pinned;
            ctx.send_viewport_cmd(egui::ViewportCommand::WindowLevel(if self.pinned { egui::WindowLevel::AlwaysOnTop } else { egui::WindowLevel::Normal }));
        }
        if self.icon_button(ui, menu, "menu", |p, r, c| { for dy in [-3.5, 0.0, 3.5] { p.line_segment([r.center() + vec2(-5.0, dy), r.center() + vec2(5.0, dy)], Stroke::new(1.4_f32, c)); } }) {
            self.menu = !self.menu;
        }
        // Ponto de sincronização: verde = tudo salvo na conta; amarelo = respostas guardadas esperando a internet.
        if self.token.is_some() {
            let synced = self.outbox.is_empty();
            let c = if synced { Color32::from_rgb(74, 222, 128) } else { Color32::from_rgb(250, 204, 21) };
            let at = pos2(menu.left() - 8.0, bar.center().y);
            painter.circle_filled(at, 6.0, alpha(c, 0.16));
            painter.circle_filled(at, 3.5, c);
            let tip = if synced { "Tudo salvo na sua conta".to_string() } else { format!("{} resposta(s) esperando para salvar", self.outbox.len()) };
            ui.interact(Rect::from_center_size(at, vec2(14.0, 14.0)), ui.id().with("sync"), Sense::hover()).on_hover_text(tip);
        }
    }

    fn menu_panel(&mut self, ui: &mut egui::Ui, ctx: &egui::Context, rect: Rect) {
        let panel = Rect::from_min_size(pos2(rect.right() - 212.0, rect.top() + BAR_H + 4.0), vec2(204.0, 0.0));
        let items: Vec<(&str, u8)> = if self.token.is_some() { vec![("Abrir o site", 1), ("Sair da conta", 2)] } else { vec![("Abrir o site", 1)] };
        let h = 12.0 + items.len() as f32 * 32.0 + if self.name.is_empty() { 0.0 } else { 22.0 };
        let panel = Rect::from_min_size(panel.min, vec2(panel.width(), h));
        let painter = ui.painter();
        painter.rect_filled(panel, 12.0_f32, Color32::from_rgba_unmultiplied(18, 14, 18, 248));
        painter.rect_stroke(panel, 12.0_f32, Stroke::new(1.0_f32, Color32::from_white_alpha(26)));
        let mut y = panel.top() + 6.0;
        if !self.name.is_empty() { painter.text(pos2(panel.left() + 12.0, y + 9.0), Align2::LEFT_CENTER, format!("Conta: {}", self.name), regular(11.5), MUTED); y += 22.0; }
        for (label, id) in items {
            let row = Rect::from_min_size(pos2(panel.left() + 4.0, y), vec2(panel.width() - 8.0, 30.0));
            let resp = ui.interact(row, ui.id().with(("menu", id)), Sense::click()).on_hover_cursor(CursorIcon::PointingHand);
            if resp.hovered() { ui.painter().rect_filled(row, 8.0_f32, alpha(RED, 0.14)); }
            ui.painter().text(pos2(row.left() + 8.0, row.center().y), Align2::LEFT_CENTER, label, regular(13.0), FG);
            if resp.clicked() {
                self.menu = false;
                match id { 1 => ctx.open_url(egui::OpenUrl::new_tab(format!("{}/flashcards", crate::base_url()))), _ => self.logout() }
            }
            y += 32.0;
        }
        if ui.input(|i| i.pointer.any_click()) && !ui.rect_contains_pointer(panel) && !ui.rect_contains_pointer(Rect::from_min_size(pos2(rect.right() - 150.0, rect.top()), vec2(150.0, BAR_H))) { self.menu = false; }
    }

    fn chip(painter: &egui::Painter, rect: Rect, red: bool) {
        painter.rect_filled(rect, rect.height() / 2.0, if red { alpha(RED, 0.10) } else { Color32::from_white_alpha(16) });
        if red { painter.rect_stroke(rect, rect.height() / 2.0, Stroke::new(1.0_f32, alpha(RED, 0.42))); }
    }

    fn key_cap(painter: &egui::Painter, at: Pos2, label: &str, tone: Option<Color32>) -> f32 {
        let galley = painter.layout_no_wrap(label.into(), regular(11.0), tone.unwrap_or(Color32::from_rgb(229, 231, 235)));
        let w = galley.size().x.max(10.0) + 12.0;
        let r = Rect::from_min_size(pos2(at.x, at.y - 11.0), vec2(w, 22.0));
        painter.rect_filled(r, 6.0_f32, Color32::from_white_alpha(14));
        painter.rect_stroke(r, 6.0_f32, Stroke::new(1.0_f32, tone.map(|c| alpha(c, 0.6)).unwrap_or(Color32::from_white_alpha(50))));
        painter.galley(pos2(r.center().x - galley.size().x / 2.0, r.center().y - galley.size().y / 2.0), galley, Color32::WHITE);
        w
    }

    /// Fileira de teclas centralizada: (tecla, legenda, cor).
    fn key_row(painter: &egui::Painter, center: Pos2, keys: &[(&str, &str, Option<Color32>)]) {
        let widths: Vec<f32> = keys.iter().map(|(k, l, _)| {
            let kw = painter.layout_no_wrap((*k).into(), regular(11.0), Color32::WHITE).size().x.max(10.0) + 12.0;
            if l.is_empty() { return kw; }
            let lw = painter.layout_no_wrap((*l).into(), regular(11.5), MUTED).size().x;
            kw + 5.0 + lw
        }).collect();
        let gap = if keys.iter().all(|(_, l, _)| l.is_empty()) { 5.0 } else { 12.0 };
        let total: f32 = widths.iter().sum::<f32>() + gap * (keys.len().saturating_sub(1)) as f32;
        let mut x = center.x - total / 2.0;
        for ((k, l, tone), w) in keys.iter().zip(widths) {
            let kw = Self::key_cap(painter, pos2(x, center.y), k, *tone);
            if !l.is_empty() { painter.text(pos2(x + kw + 5.0, center.y), Align2::LEFT_CENTER, *l, regular(11.5), MUTED); }
            x += w + gap;
        }
    }

    /// Texto ajustado à largura: reduz a fonte se a palavra não couber.
    fn fitted(painter: &egui::Painter, text: &str, font: FontId, max_w: f32, color: Color32) -> std::sync::Arc<egui::Galley> {
        let galley = painter.layout_no_wrap(text.into(), font.clone(), color);
        if galley.size().x <= max_w { return galley; }
        let size = (font.size * max_w / galley.size().x).max(12.0);
        painter.layout_no_wrap(text.into(), FontId::new(size, font.family), color)
    }

    /// Pergunta ⇄ resposta no mesmo lugar: a que sai sobe e some depressa; a que entra vem de baixo, ganha opacidade e assenta.
    fn morph(&self, painter: &egui::Painter, center: Pos2, max_w: f32, word: &FlashWord, dir: Direction, big: f32) {
        let t = self.morph;
        let face = |japanese: bool, scale: f32, a: f32, dy: f32| {
            let (text, font) = if japanese { (word.kana.as_str(), kana(big * scale)) } else { (word.meaning.as_str(), bold(big * 0.64 * scale)) };
            let g = Self::fitted(painter, text, font.clone(), max_w, alpha(Color32::from_rgb(251, 248, 248), a));
            let shadow = Self::fitted(painter, text, font, max_w, alpha(Color32::BLACK, 0.45 * a));
            let at = pos2(center.x - g.size().x / 2.0, center.y - g.size().y / 2.0 + dy);
            // sombra suave por trás, como o drop-shadow do site
            painter.galley(at + vec2(0.0, 3.0), shadow, Color32::BLACK);
            painter.galley(at, g, Color32::WHITE);
        };
        let jp_front = dir == Direction::JpPt;
        let out = ease_in((t / 0.6).min(1.0));
        if t < 0.999 { face(jp_front, 1.0 + 0.05 * out, 1.0 - out, -12.0 * out); }
        let u = ((t - 0.18) / 0.82).clamp(0.0, 1.0);
        if u > 0.0 { face(!jp_front, 0.92 + 0.08 * ease_out_back(u), ease_out(u), 12.0 * (1.0 - ease_out(u))); }
    }

    fn study(&mut self, ui: &mut egui::Ui, _ctx: &egui::Context, rect: Rect) {
        let painter = ui.painter().clone();
        let cards = self.cards();
        let progress = if cards > 0 { self.first_tries().min(cards) as f32 / cards as f32 } else { 0.0 };
        let line_y = rect.top() + BAR_H;
        painter.rect_filled(Rect::from_min_size(pos2(rect.left(), line_y), vec2(rect.width(), 2.0)), 0.0, Color32::from_white_alpha(18));
        painter.rect_filled(Rect::from_min_size(pos2(rect.left(), line_y), vec2(rect.width() * progress, 2.0)), 0.0, RED);

        // Placar
        let row_y = line_y + 22.0;
        let score = |x: f32, text: String, color: Color32| -> f32 {
            let g = painter.layout_no_wrap(text, bold(12.0), color);
            let r = Rect::from_min_size(pos2(x, row_y - 11.0), vec2(g.size().x + 16.0, 22.0));
            Self::chip(&painter, r, false);
            painter.galley(pos2(r.left() + 8.0, r.center().y - g.size().y / 2.0), g, Color32::WHITE);
            r.right()
        };
        let after = score(rect.left() + 12.0, format!("✓ {}", self.first_right), OK);
        score(after + 5.0, format!("✗ {}", self.missed.len()), ERR);

        if self.compact { self.compact_strip(ui, rect); return; }

        // Modo (clique troca; M também)
        let mode_g = painter.layout_no_wrap(format!("{}  ▾", self.mode.label()), bold(12.0), FG);
        let mode_r = Rect::from_center_size(pos2(rect.center().x, row_y), vec2(mode_g.size().x + 22.0, 26.0));
        let mode_resp = ui.interact(mode_r, ui.id().with("mode"), Sense::click()).on_hover_cursor(CursorIcon::PointingHand).on_hover_text(format!("{} · clique ou M para trocar", self.mode.name()));
        Self::chip(&painter, mode_r, true);
        if mode_resp.hovered() { painter.rect_filled(mode_r, 13.0_f32, alpha(RED, 0.08)); }
        painter.galley(pos2(mode_r.center().x - mode_g.size().x / 2.0, mode_r.center().y - mode_g.size().y / 2.0), mode_g, Color32::WHITE);
        if mode_resp.clicked() { let next = self.mode.next(); self.set_mode(next); }

        // Interruptor de escrita (W também)
        let sw = Rect::from_min_size(pos2(rect.right() - 40.0, row_y - 8.0), vec2(28.0, 16.0));
        let sw_resp = ui.interact(sw.expand2(vec2(20.0, 4.0)), ui.id().with("write"), Sense::click()).on_hover_cursor(CursorIcon::PointingHand)
            .on_hover_text(if self.writing { "Escrita ligada · W desliga (modo de confiança)" } else { "Modo de confiança · W liga a escrita" });
        painter.text(pos2(sw.left() - 7.0, row_y), Align2::RIGHT_CENTER, "✎", regular(14.0), if self.writing { FG } else { MUTED });
        painter.rect_filled(sw, 8.0_f32, if self.writing { RED } else { Color32::from_white_alpha(40) });
        painter.circle_filled(pos2(if self.writing { sw.right() - 8.0 } else { sw.left() + 8.0 }, sw.center().y), 6.0, Color32::WHITE);
        if sw_resp.clicked() { self.writing = !self.writing; self.revealed = false; self.focus_input = true; }

        let body = Rect::from_min_max(pos2(rect.left() + 14.0, row_y + 16.0), pos2(rect.right() - 14.0, rect.bottom() - 12.0));
        if self.phase == Phase::Summary { self.summary(ui, body); return; }
        let Some(card) = self.card().cloned() else { return };
        let word = self.words[card.word].clone();

        let position = (if self.phase == Phase::Asking { self.first_tries() + 1 } else { self.first_tries() }).min(cards);
        let count = if card.repeat { "Revendo uma que você errou".to_string() } else { format!("{position} de {cards}") };
        let big = (body.height() * 0.2).clamp(30.0, 64.0);
        let morph_c = pos2(body.center().x, body.top() + body.height() * 0.36);
        painter.text(pos2(body.center().x, morph_c.y - big * 0.95 - 4.0), Align2::CENTER_CENTER, count, regular(11.5), MUTED);
        self.morph(&painter, morph_c, body.width(), &word, card.dir, big);
        // Linha da leitura, que aparece junto com a resposta.
        let line = if card.dir == Direction::JpPt { format!("{} · {}", word.kana, word.romaji) } else { format!("{} · {}", word.romaji, word.meaning) };
        let la = ease_out(((self.morph - 0.3) / 0.7).clamp(0.0, 1.0));
        painter.text(pos2(body.center().x, morph_c.y + big * 0.72 + 4.0 * (1.0 - la)), Align2::CENTER_CENTER, line, regular(12.5), alpha(SOFT, la));

        let bottom_y = morph_c.y + big * 0.72 + 30.0;
        if self.writing {
            let field = Rect::from_min_size(pos2(body.left(), bottom_y), vec2(body.width() - 46.0, 40.0));
            let tone = match self.phase { Phase::Right => Color32::from_rgb(74, 222, 128), Phase::Wrong => RED, _ => alpha(RED, 0.75) };
            painter.rect_filled(field, 12.0_f32, Color32::from_rgba_unmultiplied(10, 6, 8, 120));
            painter.rect_stroke(field, 12.0_f32, Stroke::new(1.5_f32, tone));
            let hint = if card.dir == Direction::JpPt { "Digite a tradução..." } else { "Digite em romaji..." };
            let mut shown = if self.phase == Phase::Asking { self.input.clone() } else { self.given.clone() };
            let edit = egui::TextEdit::singleline(&mut shown).hint_text(egui::RichText::new(hint).italics().color(alpha(Color32::WHITE, 0.42)))
                .frame(false).font(regular(14.5)).text_color(Color32::WHITE).margin(vec2(10.0, 0.0)).vertical_align(egui::Align::Center)
                .interactive(self.phase == Phase::Asking);
            let resp = ui.put(field.shrink2(vec2(2.0, 4.0)), edit);
            if self.phase == Phase::Asking { self.input = shown; }
            if self.focus_input && self.phase == Phase::Asking { resp.request_focus(); self.focus_input = false; }
            let entered = resp.lost_focus() && ui.input(|i| i.key_pressed(Key::Enter));
            if entered && self.phase == Phase::Asking { self.submit(); }
            let btn = Rect::from_min_size(pos2(field.right() + 6.0, bottom_y), vec2(40.0, 40.0));
            let enabled = self.phase == Phase::Asking && !self.input.trim().is_empty() || self.phase == Phase::Wrong;
            let b = ui.interact(btn, ui.id().with("ok"), Sense::click()).on_hover_cursor(CursorIcon::PointingHand);
            painter.rect_filled(btn, 12.0_f32, alpha(RED, if enabled { 1.0 } else { 0.4 }));
            painter.text(btn.center(), Align2::CENTER_CENTER, if self.phase == Phase::Wrong { "→" } else { "✓" }, bold(17.0), Color32::WHITE);
            if b.clicked() { if self.phase == Phase::Wrong { self.advance() } else { self.submit() } }
            let msg_y = field.bottom() + 16.0;
            match self.phase {
                Phase::Right => { painter.text(pos2(body.center().x, msg_y), Align2::CENTER_CENTER, "Certo!", bold(13.0), OK); }
                Phase::Wrong => {
                    let text = if self.given.is_empty() { "Enter continua".to_string() } else { format!("Você escreveu: {} · Enter continua", self.given) };
                    painter.text(pos2(body.center().x, msg_y), Align2::CENTER_CENTER, text, regular(11.5), ERR);
                }
                Phase::Asking => {
                    let skip = Rect::from_center_size(pos2(body.center().x, msg_y), vec2(70.0, 20.0));
                    let s = ui.interact(skip, ui.id().with("skip"), Sense::click()).on_hover_cursor(CursorIcon::PointingHand).on_hover_text("Conta como não sei e mostra a resposta");
                    painter.text(skip.center(), Align2::CENTER_CENTER, "Pular", regular(11.5), if s.hovered() { FG } else { MUTED });
                    if s.clicked() { self.skip(); }
                }
                Phase::Summary => {}
            }
        } else {
            let keys: Vec<(&str, &str, Option<Color32>)> = match (self.phase, self.revealed) {
                (Phase::Wrong, _) => vec![("→", "próxima", None)],
                (_, true) => vec![("←", "errei", Some(RED)), ("Espaço", "voltar", None), ("→", "acertei", Some(Color32::from_rgb(74, 222, 128)))],
                _ => vec![("←", "não sei", None), ("Espaço", "revelar", None), ("→", "acertei", None)],
            };
            Self::key_row(&painter, pos2(body.center().x, bottom_y + 14.0), &keys);
            painter.text(pos2(body.center().x, bottom_y + 44.0), Align2::CENTER_CENTER, "Ctrl+Alt + teclas funcionam em qualquer programa", regular(10.5), alpha(MUTED, 0.8));
        }
    }

    fn compact_strip(&mut self, ui: &mut egui::Ui, rect: Rect) {
        let painter = ui.painter().clone();
        let Some(card) = self.card().cloned() else {
            painter.text(pos2(rect.center().x, rect.top() + BAR_H + 52.0), Align2::CENTER_CENTER, "Rodada completa · → recomeça", regular(12.5), SOFT);
            return;
        };
        let word = self.words[card.word].clone();
        let c = pos2(rect.left() + (rect.width() - 120.0) / 2.0 + 60.0, rect.top() + BAR_H + 56.0);
        self.morph(&painter, c, rect.width() - 230.0, &word, card.dir, 30.0);
        Self::key_row(&painter, pos2(rect.right() - 58.0, c.y), &[("←", "", None), ("Espaço", "", None), ("→", "", None)]);
        let _ = ui;
    }

    fn summary(&mut self, ui: &mut egui::Ui, body: Rect) {
        let painter = ui.painter().clone();
        let cards = self.cards();
        let mut y = body.top() + body.height() * 0.26;
        painter.text(pos2(body.center().x, y), Align2::CENTER_CENTER, "RODADA COMPLETA", bold(11.0), RED_SOFT); y += 28.0;
        painter.text(pos2(body.center().x, y), Align2::CENTER_CENTER, format!("{} de {} de primeira", self.first_right, cards), bold(20.0), Color32::WHITE); y += 34.0;
        let mut unique: Vec<usize> = Vec::new();
        for m in &self.missed { if !unique.contains(m) { unique.push(*m); } }
        if !unique.is_empty() {
            let chips: Vec<String> = unique.iter().take(3).map(|&i| format!("{} {}", self.words[i].kana, self.words[i].meaning)).collect();
            let gs: Vec<_> = chips.iter().map(|t| painter.layout_no_wrap(t.clone(), regular(12.0), FG)).collect();
            let total: f32 = gs.iter().map(|g| g.size().x + 18.0).sum::<f32>() + 6.0 * (gs.len() as f32 - 1.0);
            let mut x = body.center().x - total.min(body.width()) / 2.0;
            for g in gs {
                let r = Rect::from_min_size(pos2(x, y - 12.0), vec2(g.size().x + 18.0, 24.0));
                painter.rect_filled(r, 9.0_f32, alpha(RED, 0.1)); painter.rect_stroke(r, 9.0_f32, Stroke::new(1.0_f32, alpha(RED, 0.3)));
                painter.galley(pos2(r.left() + 9.0, r.center().y - g.size().y / 2.0), g.clone(), Color32::WHITE);
                x = r.right() + 6.0;
            }
            if unique.len() > 3 { painter.text(pos2(x + 4.0, y), Align2::LEFT_CENTER, format!("+{}", unique.len() - 3), regular(12.0), MUTED); }
            y += 36.0;
        }
        let btn = Rect::from_center_size(pos2(body.center().x, y + 6.0), vec2(160.0, 36.0));
        let resp = ui.interact(btn, ui.id().with("again"), Sense::click()).on_hover_cursor(CursorIcon::PointingHand);
        painter.rect_filled(btn, 11.0_f32, if resp.hovered() { Color32::from_rgb(245, 85, 85) } else { RED });
        painter.text(btn.center(), Align2::CENTER_CENTER, "↻  Próxima rodada", bold(13.0), Color32::WHITE);
        Self::key_row(&painter, pos2(body.center().x, btn.bottom() + 20.0), &[("Enter", "", None)]);
        if resp.clicked() { self.start_round(); }
    }

    fn login(&mut self, ui: &mut egui::Ui, rect: Rect) {
        let painter = ui.painter().clone();
        let w = (rect.width() - 40.0).min(280.0);
        let x = rect.center().x - w / 2.0;
        let mut y = rect.top() + BAR_H + (rect.height() - BAR_H) * 0.12;
        painter.text(pos2(rect.center().x, y), Align2::CENTER_CENTER, "フラッシュカード", regular(12.0), MUTED); y += 26.0;
        painter.text(pos2(rect.center().x, y), Align2::CENTER_CENTER, "Flashcards", title(30.0), FG); y += 26.0;
        painter.text(pos2(rect.center().x, y), Align2::CENTER_CENTER, "Entre com a sua conta do NihongoClimb", regular(12.0), SOFT); y += 28.0;

        let field = |ui: &mut egui::Ui, y: f32, value: &mut String, hint: &str, password: bool, id: &str| -> egui::Response {
            let r = Rect::from_min_size(pos2(x, y), vec2(w, 40.0));
            painter.rect_filled(r, 12.0_f32, Color32::from_rgba_unmultiplied(10, 6, 8, 130));
            painter.rect_stroke(r, 12.0_f32, Stroke::new(1.3_f32, alpha(RED, 0.6)));
            let edit = egui::TextEdit::singleline(value).id_source(id).password(password).frame(false).font(regular(14.0)).text_color(Color32::WHITE)
                .hint_text(egui::RichText::new(hint).color(alpha(Color32::WHITE, 0.42))).margin(vec2(10.0, 0.0)).vertical_align(egui::Align::Center);
            ui.put(r.shrink2(vec2(2.0, 4.0)), edit)
        };
        let user = field(ui, y, &mut self.username, "Usuário", false, "user"); y += 48.0;
        if self.username.is_empty() && !self.busy && ui.memory(|m| m.focused().is_none()) { user.request_focus(); }
        let pass = field(ui, y, &mut self.password, "Senha", true, "pass"); y += 54.0;
        let enter = (user.lost_focus() || pass.lost_focus()) && ui.input(|i| i.key_pressed(Key::Enter));
        if user.lost_focus() && ui.input(|i| i.key_pressed(Key::Enter)) && self.password.is_empty() { pass.request_focus(); }

        let btn = Rect::from_min_size(pos2(x, y), vec2(w, 40.0));
        let resp = ui.interact(btn, ui.id().with("login"), Sense::click()).on_hover_cursor(CursorIcon::PointingHand);
        painter.rect_filled(btn, 12.0_f32, if self.busy { alpha(RED, 0.5) } else if resp.hovered() { Color32::from_rgb(245, 85, 85) } else { RED });
        painter.text(btn.center(), Align2::CENTER_CENTER, if self.busy { "Entrando…" } else { "Entrar" }, bold(14.0), Color32::WHITE);
        y += 58.0;
        if !self.login_error.is_empty() { painter.text(pos2(rect.center().x, y - 6.0), Align2::CENTER_CENTER, &self.login_error, regular(12.0), ERR); y += 22.0; }
        let link = Rect::from_center_size(pos2(rect.center().x, y + 4.0), vec2(200.0, 20.0));
        let l = ui.interact(link, ui.id().with("signup"), Sense::click()).on_hover_cursor(CursorIcon::PointingHand);
        painter.text(link.center(), Align2::CENTER_CENTER, "Criar conta no site", regular(12.0), if l.hovered() { RED_SOFT } else { MUTED });
        if l.clicked() { ui.ctx().open_url(egui::OpenUrl::new_tab(format!("{}/register", crate::base_url()))); }

        let can = !self.busy && !self.username.trim().is_empty() && !self.password.is_empty();
        if (resp.clicked() || enter) && can {
            self.busy = true; self.login_error.clear();
            let _ = self.api.tx.send(Request::Login { username: self.username.trim().to_string(), password: self.password.clone() });
        }
    }

    fn centered_message(&mut self, ui: &mut egui::Ui, rect: Rect, text: &str, retry: bool) {
        let painter = ui.painter().clone();
        let c = pos2(rect.center().x, rect.center().y);
        painter.text(c - vec2(0.0, 18.0), Align2::CENTER_CENTER, text, regular(13.0), SOFT);
        if retry {
            let btn = Rect::from_center_size(c + vec2(0.0, 22.0), vec2(140.0, 34.0));
            let resp = ui.interact(btn, ui.id().with("retry"), Sense::click()).on_hover_cursor(CursorIcon::PointingHand);
            painter.rect_filled(btn, 11.0_f32, RED);
            painter.text(btn.center(), Align2::CENTER_CENTER, "Tentar de novo", bold(13.0), Color32::WHITE);
            if resp.clicked() { if let Some(token) = self.token.clone() { self.screen = Screen::Loading; let _ = self.api.tx.send(Request::Deck { token }); } }
        }
    }

    fn keyboard(&mut self, ctx: &egui::Context) {
        if !matches!(self.screen, Screen::Study) { return; }
        let typing = ctx.memory(|m| m.focused().is_some()) && self.writing && self.phase == Phase::Asking;
        let (space, right, left, enter, m, w) = ctx.input(|i| {
            let plain = !i.modifiers.ctrl && !i.modifiers.alt && !i.modifiers.command;
            (plain && i.key_pressed(Key::Space), plain && i.key_pressed(Key::ArrowRight), plain && i.key_pressed(Key::ArrowLeft), i.key_pressed(Key::Enter), plain && i.key_pressed(Key::M), plain && i.key_pressed(Key::W))
        });
        if enter && self.phase == Phase::Summary { self.start_round(); return; }
        if enter && self.phase == Phase::Wrong && self.phase_at.elapsed() > Duration::from_millis(150) { self.advance(); return; }
        if typing { return; }
        if m { let next = self.mode.next(); self.set_mode(next); return; }
        if w { self.writing = !self.writing; self.revealed = false; self.focus_input = true; return; }
        if space { self.act(ctx, Action::Reveal); }
        if right { self.act(ctx, Action::Right); }
        if left { self.act(ctx, Action::Left); }
    }
}

impl eframe::App for App {
    fn clear_color(&self, _visuals: &egui::Visuals) -> [f32; 4] { [7.0 / 255.0, 7.0 / 255.0, 10.0 / 255.0, 1.0] }

    fn save(&mut self, storage: &mut dyn eframe::Storage) {
        storage.set_string("token", self.token.clone().unwrap_or_default());
        storage.set_string("mode", serde_json::to_string(&self.mode).unwrap_or_default());
        storage.set_string("writing", if self.writing { "on" } else { "off" }.into());
        storage.set_string("pinned", if self.pinned { "on" } else { "off" }.into());
        storage.set_string("outbox", serde_json::to_string(&self.outbox).unwrap_or_else(|_| "[]".into()));
    }

    fn auto_save_interval(&self) -> Duration { Duration::from_secs(5) }

    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        if let Some(mut demo) = self.demo.take() {
            let script = demo.step(ctx);
            for cmd in script { match cmd {
                crate::demo::Cmd::Reveal => self.revealed = !self.revealed,
                crate::demo::Cmd::Type(t) => { self.input = t; self.submit(); }
                crate::demo::Cmd::Right => self.grade(true),
                crate::demo::Cmd::Left => self.grade(false),
                crate::demo::Cmd::Finish => { while self.phase != Phase::Summary { self.grade(true); if self.phase == Phase::Right { self.advance(); } } }
                crate::demo::Cmd::Compact => { self.compact = true; }
            } }
            self.demo = Some(demo);
        }
        self.pump(ctx);
        let actions: Vec<Action> = std::iter::from_fn(|| self.hotkey_rx.try_recv().ok())
            .filter(|e| e.state == HotKeyState::Pressed)
            .filter_map(|e| self.hotkeys.as_ref().and_then(|(_, ids)| ids.iter().find(|(id, _)| *id == e.id).map(|(_, a)| *a)))
            .collect();
        for action in actions { self.act(ctx, action); }
        self.keyboard(ctx);

        // Animações: troca de face e avanço automático depois do acerto.
        let dt = ctx.input(|i| i.stable_dt).min(0.05);
        let target = if self.revealed { 1.0 } else { 0.0 };
        if (self.morph - target).abs() > 0.001 {
            let step = dt / MORPH_SECS;
            self.morph = if target > self.morph { (self.morph + step).min(1.0) } else { (self.morph - step).max(0.0) };
            ctx.request_repaint();
        }
        if self.phase == Phase::Right {
            let wait = if self.writing { ADVANCE_TYPED } else { ADVANCE_SELF };
            if self.phase_at.elapsed() >= wait { self.advance(); } else { ctx.request_repaint_after(wait - self.phase_at.elapsed()); }
        }
        if let Some((_, at)) = self.flash { if at.elapsed() > Duration::from_millis(450) { self.flash = None; } else { ctx.request_repaint(); } }

        egui::CentralPanel::default().frame(egui::Frame::none()).show(ctx, |ui| {
            let rect = ui.max_rect();
            let painter = ui.painter().clone();
            self.backdrop(&painter, rect);
            match self.screen {
                Screen::Login => self.login(ui, rect),
                Screen::Loading => self.centered_message(ui, rect, "Carregando suas palavras…", false),
                Screen::Failed(ref message) => { let m = message.clone(); self.centered_message(ui, rect, &m, true) }
                Screen::Study => {
                    if self.words.is_empty() { self.centered_message(ui, rect, "Chegue à prática com ajuda de um módulo no site.", true); }
                    else { self.study(ui, ctx, rect); }
                }
            }
            self.title_bar(ui, ctx, rect);
            if self.menu { self.menu_panel(ui, ctx, rect); }
            // Brilho de acerto/erro na borda.
            if let Some((ok, at)) = self.flash {
                let a = 1.0 - at.elapsed().as_secs_f32() / 0.45;
                painter.rect_stroke(rect.shrink(1.0), 0.0_f32, Stroke::new(2.0_f32, alpha(if ok { Color32::from_rgb(74, 222, 128) } else { RED }, a)));
            }
            painter.rect_stroke(rect.shrink(0.5), 0.0_f32, Stroke::new(1.0_f32, Color32::from_white_alpha(28)));
            // Canto para redimensionar (a janela não tem moldura do sistema).
            let grip = Rect::from_min_size(rect.right_bottom() - vec2(16.0, 16.0), vec2(16.0, 16.0));
            let g = ui.interact(grip, ui.id().with("grip"), Sense::drag()).on_hover_cursor(CursorIcon::ResizeNwSe);
            for i in 0..3 { let d = 4.0 + i as f32 * 4.0; painter.line_segment([grip.right_bottom() - vec2(d, 2.0), grip.right_bottom() - vec2(2.0, d)], Stroke::new(1.0_f32, Color32::from_white_alpha(50))); }
            if g.drag_started() { ctx.send_viewport_cmd(egui::ViewportCommand::BeginResize(egui::ResizeDirection::SouthEast)); }
        });
        let _ = (Rounding::ZERO, Vec2::ZERO);
    }
}
