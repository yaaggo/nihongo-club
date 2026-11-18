//! Teclado de hiragana na tela, no formato do teclado do site (`src/components/kana-keyboard/KanaKeyboard.tsx`):
//! grade 4 × 4, realce que estica entre as teclas (Morph tooltip), leque de bolhas que sai da tecla (Goo menu),
//! escolha por clique ou arrastando até a bolha e soltando, ゛゜ e 小, ⌫ que repete segurado.

use crate::kana::{self, KeyKind, Learned, KANA_ROWS, KEYS};
use crate::motion::{presets, Spring};
use crate::ui::*;
use egui::{pos2, vec2, Align2, Color32, Pos2, Rect, Stroke};
use std::time::{Duration, Instant};

/// Altura mínima do corpo do cartão para o teclado caber (abaixo disso, campo de texto).
pub const KEYBOARD_MIN_BODY_H: f32 = 270.0;
/// Espaço entre as teclas.
const GAP: f32 = 5.0;
/// Raio das bolhas do leque.
pub const BUBBLE_R: f32 = 16.0;

/// Retângulos das 13 teclas de `KEYS` dentro de `rect` (4 colunas × 4 linhas, com espaço entre elas).
pub fn grid_rects(rect: Rect) -> [Rect; 13] {
    let cw = (rect.width() - 3.0 * GAP) / 4.0;
    let rh = (rect.height() - 3.0 * GAP) / 4.0;
    std::array::from_fn(|i| {
        let k = &KEYS[i];
        let (c, r) = ((k.col - 1) as f32, (k.row - 1) as f32);
        let w = cw * k.col_span as f32 + GAP * (k.col_span - 1) as f32;
        let h = rh * k.row_span as f32 + GAP * (k.row_span - 1) as f32;
        Rect::from_min_size(pos2(rect.left() + c * (cw + GAP), rect.top() + r * (rh + GAP)), vec2(w, h))
    })
}

/// Onde ficam as bolhas de uma linha com `count` kana: em arco acima da tecla, presas dentro de `bounds`.
pub fn fan_targets(key: Rect, count: usize, bounds: Rect) -> Vec<Pos2> {
    // Arco de 160° a 20° (da esquerda para a direita), acima do centro da tecla; uma bolha só sobe reto.
    let c = pos2(key.center().x, key.top() + BUBBLE_R * 0.4);
    // Raio do arco grande o bastante para as bolhas vizinhas não se encostarem (corda ≥ 2 raios + 2 px).
    let step = if count <= 1 { 140f32 } else { 140.0 / (count - 1) as f32 };
    let radius = (BUBBLE_R * 2.6).max((2.0 * BUBBLE_R + 2.0) / (2.0 * (step.to_radians() / 2.0).sin()));
    let inner = bounds.shrink(BUBBLE_R);
    let top = (bounds.top() + BUBBLE_R).max(34.0 + BUBBLE_R);
    (0..count).map(|i| {
        let t = if count <= 1 { 0.5 } else { i as f32 / (count - 1) as f32 };
        let a = (160.0 - 140.0 * t).to_radians();
        let p = c + vec2(radius * a.cos(), -radius * a.sin());
        pos2(p.x.clamp(inner.left(), inner.right()), p.y.clamp(top.min(inner.bottom()), inner.bottom()))
    }).collect()
}

/// Bolha sob o ponto `p` (até `radius` do centro), se houver.
pub fn choice_at(fan: &[Pos2], p: Pos2, radius: f32) -> Option<usize> {
    fan.iter().enumerate().filter(|(_, c)| c.distance(p) <= radius).min_by(|a, b| a.1.distance(p).total_cmp(&b.1.distance(p))).map(|(i, _)| i)
}

/// Tamanho da fonte da palavra montada: 16 se couber em `avail`, senão menor (até 9).
pub fn word_font_size(width_at_16: f32, avail: f32) -> f32 {
    if width_at_16 <= avail || width_at_16 <= 0.0 { 16.0 } else { (16.0 * avail / width_at_16).max(9.0) }
}

/// Letras do teclado do computador na palavra montada: romaji vira hiragana; no máximo 512 caracteres.
pub fn push_typed(value: &str, typed: &str) -> String {
    crate::deck::romaji_to_kana(&format!("{value}{typed}")).chars().take(512).collect()
}

pub enum KeyboardOutcome { None, Changed }

/// Bolha do leque: deslocamento a partir do centro da tecla (x, y) e escala, cada um numa mola.
struct Bubble { x: Spring, y: Spring, s: Spring }

pub struct KanaKeyboard {
    /// Realce: bordas esquerda, direita, topo e base (a da frente usa `LEAD`, a de trás `TRAIL`: é isso que estica).
    hl: [Spring; 4],
    hl_alpha: Spring,
    hl_ready: bool,
    /// Tecla cujo leque está aberto (ou fechando) e se está aberto.
    fan_key: Option<usize>,
    fan_open: bool,
    bubbles: Vec<Bubble>,
    /// Pulinho de cada kana da palavra montada.
    pops: Vec<Spring>,
    /// Onde começou o toque (tecla e ponto), para o arrastar-e-soltar.
    pressed: Option<(usize, Pos2)>,
    back_since: Option<Instant>,
    back_last: Instant,
    /// Só demo: abrir o leque desta tecla no próximo desenho.
    pending_fan: Option<usize>,
}

impl Default for KanaKeyboard { fn default() -> Self { Self::new() } }

impl KanaKeyboard {
    pub fn new() -> Self {
        Self {
            hl: std::array::from_fn(|_| Spring::new(0.0, presets::LEAD)), hl_alpha: Spring::new(0.0, presets::FADE), hl_ready: false,
            fan_key: None, fan_open: false, bubbles: Vec::new(), pops: Vec::new(), pressed: None, back_since: None, back_last: Instant::now(), pending_fan: None,
        }
    }

    /// Abre o leque da tecla `key` (índice de `KEYS`) no próximo desenho (modo de demonstração).
    pub fn request_fan(&mut self, key: usize) { self.pending_fan = Some(key); }

    pub fn close_fan(&mut self) {
        if !self.fan_open { return; }
        self.fan_open = false;
        let n = self.bubbles.len();
        for (i, b) in self.bubbles.iter_mut().enumerate() {
            let d = (n - 1 - i) as f32 * 0.012;
            for s in [&mut b.x, &mut b.y] { s.set_preset(presets::GOO_IN); s.aim(0.0, d); }
            b.s.set_preset(presets::GOO_IN); b.s.aim(0.0, d);
        }
    }

    fn open_fan(&mut self, key: usize, rect: Rect, bounds: Rect) {
        let KeyKind::Row(r) = KEYS[key].kind else { return };
        let targets = fan_targets(rect, KANA_ROWS[r].choices.len(), bounds);
        self.fan_key = Some(key);
        self.fan_open = true;
        self.bubbles = targets.iter().enumerate().map(|(i, t)| {
            let off = *t - rect.center();
            let mut b = Bubble { x: Spring::new(0.0, presets::GOO_OUT), y: Spring::new(0.0, presets::GOO_OUT), s: Spring::new(0.0, presets::GOO_OUT) };
            let d = i as f32 * 0.018;
            b.x.aim(off.x, d); b.y.aim(off.y, d); b.s.aim(1.0, d);
            b
        }).collect();
    }

    /// Avança as molas; `true` enquanto algo se mexe (ou o ⌫ está segurado).
    pub fn step(&mut self, dt: f32) -> bool {
        let mut moving = false;
        for s in self.hl.iter_mut().chain(std::iter::once(&mut self.hl_alpha)).chain(self.pops.iter_mut()) { s.step(dt); moving |= !s.settled(); }
        for b in &mut self.bubbles { for s in [&mut b.x, &mut b.y, &mut b.s] { s.step(dt); moving |= !s.settled(); } }
        if !self.fan_open && self.bubbles.iter().all(|b| b.s.settled()) { self.bubbles.clear(); self.fan_key = None; }
        moving || self.back_since.is_some()
    }

    fn sync_pops(&mut self, value: &str) {
        let n = value.chars().count();
        if n < self.pops.len() { self.pops.truncate(n); }
        while self.pops.len() < n { let mut s = Spring::new(0.55, presets::POP); s.aim(1.0, 0.0); self.pops.push(s); }
    }

    /// Desenha e trata o teclado em `rect`. `bounds` limita o leque (área do cartão). Com `enabled == false`
    /// (resposta já conferida) fica apagado e não responde.
    /// `lit == false` desenha apagado (resposta já conferida); `enabled == false` só deixa de responder (menu por cima).
    pub fn show(&mut self, ui: &mut egui::Ui, rect: Rect, bounds: Rect, learned: &Learned, value: &mut String, enabled: bool, lit: bool) -> KeyboardOutcome {
        let rects = grid_rects(rect);
        let painter = ui.painter().clone();
        let (mut hover, pressed_now, released, down) = ui.input(|i| (i.pointer.hover_pos(), i.pointer.primary_pressed(), i.pointer.primary_released(), i.pointer.primary_down()));
        // Ponteiro sobre outra camada (um menu por cima do teclado): o teclado não vê o ponteiro nem o clique.
        if hover.is_some_and(|p| ui.ctx().layer_id_at(p).is_some_and(|l| l != ui.layer_id())) { hover = None; }
        let mut outcome = KeyboardOutcome::None;
        let key_ok = |i: usize| -> bool {
            match KEYS[i].kind {
                KeyKind::Row(r) => KANA_ROWS[r].choices.iter().any(|(c, _)| learned.chars.contains(c)),
                KeyKind::Dakuten => learned.mark,
                KeyKind::Small => learned.small,
                KeyKind::Back => true,
            }
        };
        if !enabled { self.pressed = None; self.back_since = None; }
        if !lit { self.close_fan(); }
        if let Some(k) = self.pending_fan.take() { self.open_fan(k, rects[k], bounds); }
        let fan_pos: Vec<Pos2> = match self.fan_key { Some(k) => self.bubbles.iter().map(|b| rects[k].center() + vec2(b.x.x, b.y.x)).collect(), None => Vec::new() };
        let fan_chars: Vec<(char, &str)> = match self.fan_key.map(|k| KEYS[k].kind) { Some(KeyKind::Row(r)) => KANA_ROWS[r].choices.to_vec(), _ => Vec::new() };
        let over_key = hover.and_then(|p| rects.iter().position(|r| r.contains(p)));
        let over_bubble = if self.fan_open { hover.and_then(|p| choice_at(&fan_pos, p, BUBBLE_R + 2.0)) } else { None };
        // Escolhe a bolha `i`: põe o kana (se liberado) e fecha o leque. Devolve se mudou o texto.
        let pick = |kb: &mut Self, value: &mut String, i: usize| -> bool {
            kb.close_fan();
            match fan_chars.get(i) { Some(&(c, _)) if learned.chars.contains(&c) => { *value = kana::append_kana(value, c, 512); true } _ => false }
        };

        if enabled {
            if pressed_now {
                if let Some(i) = over_bubble { if pick(self, value, i) { outcome = KeyboardOutcome::Changed; } }
                else if let Some(k) = over_key.filter(|&k| key_ok(k)) {
                    match KEYS[k].kind {
                        KeyKind::Row(_) => { if self.fan_open && self.fan_key == Some(k) { self.close_fan(); } else { self.open_fan(k, rects[k], bounds); } self.pressed = Some((k, hover.unwrap_or_default())); }
                        KeyKind::Dakuten => { self.close_fan(); *value = kana::cycle_mark(value); outcome = KeyboardOutcome::Changed; }
                        KeyKind::Small => { self.close_fan(); *value = kana::toggle_small(value); outcome = KeyboardOutcome::Changed; }
                        KeyKind::Back => { self.close_fan(); *value = kana::backspace(value); outcome = KeyboardOutcome::Changed; self.back_since = Some(Instant::now()); self.back_last = Instant::now(); }
                    }
                } else if hover.is_some_and(|p| !rect.expand(4.0).contains(p)) { self.close_fan(); }
            }
            // Arrastar da tecla até a bolha e soltar escolhe (flick).
            if released {
                if let (Some((k, start)), Some(p)) = (self.pressed.take(), hover) {
                    if self.fan_key == Some(k) && self.fan_open && p.distance(start) > 12.0 { if let Some(i) = over_bubble { if pick(self, value, i) { outcome = KeyboardOutcome::Changed; } } }
                }
                self.back_since = None;
            }
            // ⌫ segurado repete: depois de 350 ms, a cada 70 ms.
            if let Some(since) = self.back_since {
                if !down || over_key != Some(11) { self.back_since = None; }
                else if since.elapsed() > Duration::from_millis(350) && self.back_last.elapsed() > Duration::from_millis(70) {
                    *value = kana::backspace(value); outcome = KeyboardOutcome::Changed; self.back_last = Instant::now();
                }
                ui.ctx().request_repaint();
            }
        }

        // Realce que estica até a tecla sob o ponteiro.
        let target = over_key.filter(|&k| enabled && key_ok(k) && over_bubble.is_none()).map(|k| rects[k]);
        if let Some(t) = target {
            let cur = Rect::from_min_max(pos2(self.hl[0].x, self.hl[2].x), pos2(self.hl[1].x, self.hl[3].x));
            let edges = [t.left(), t.right(), t.top(), t.bottom()];
            if !self.hl_ready { for (s, e) in self.hl.iter_mut().zip(edges) { s.aim(e, 0.0); s.snap(); } self.hl_ready = true; }
            else {
                let right = t.center().x > cur.center().x;
                let down_ = t.center().y > cur.center().y;
                let lead = [!right, right, !down_, down_];
                for ((s, e), l) in self.hl.iter_mut().zip(edges).zip(lead) { s.set_preset(if l { presets::LEAD } else { presets::TRAIL }); s.aim(e, 0.0); }
            }
            self.hl_alpha.aim(1.0, 0.0);
        } else { self.hl_alpha.aim(0.0, 0.0); }

        // Teclas.
        let dim: f32 = if lit { 1.0 } else { 0.45 };
        for (i, r) in rects.iter().enumerate() {
            let ok = key_ok(i);
            let a = dim * if ok { 1.0 } else { 0.32 };
            let open = self.fan_open && self.fan_key == Some(i);
            painter.rect_filled(r.translate(vec2(0.0, 1.5)), 8.0_f32, Color32::from_black_alpha((90.0 * a) as u8));
            painter.rect_filled(*r, 8.0_f32, alpha(if open { Color32::from_rgb(70, 36, 40) } else { Color32::from_rgb(38, 33, 38) }, 0.94 * a.max(0.5)));
            painter.rect_stroke(*r, 8.0_f32, Stroke::new(1.0_f32, alpha(if open { RED_SOFT } else { Color32::from_gray(90) }, a)));
            match KEYS[i].kind {
                KeyKind::Back => icon_backspace(&painter, r.center(), 18.0, alpha(FG, a)),
                KeyKind::Dakuten => { painter.text(r.center() + vec2(2.0, 2.0), Align2::CENTER_CENTER, KEYS[i].face, kana(20.0), alpha(FG, a)); }
                KeyKind::Small => { painter.text(r.center(), Align2::CENTER_CENTER, KEYS[i].face, kana(14.0), alpha(FG, a)); }
                KeyKind::Row(_) => { painter.text(r.center(), Align2::CENTER_CENTER, KEYS[i].face, kana(17.0), alpha(WHITE, a)); }
            }
        }
        let ha = self.hl_alpha.x.clamp(0.0, 1.0);
        if ha > 0.01 && self.hl_ready {
            let hr = Rect::from_min_max(pos2(self.hl[0].x, self.hl[2].x), pos2(self.hl[1].x, self.hl[3].x));
            painter.rect_filled(hr, 8.0_f32, alpha(RED, 0.16 * ha));
            painter.rect_stroke(hr, 8.0_f32, Stroke::new(1.5_f32, alpha(RED_SOFT, 0.75 * ha)));
            // Tooltip só no 小 e na わ.
            if let Some(k) = over_key.filter(|_| !self.fan_open) {
                let tip = kana::tooltip(KEYS[k].kind);
                if !tip.is_empty() {
                    let g = painter.layout_no_wrap(tip.to_string(), regular(11.0), FG);
                    let pill = Rect::from_center_size(pos2(rects[k].center().x, rects[k].top() - 14.0), g.size() + vec2(16.0, 8.0));
                    let pill = pill.translate(vec2((bounds.left() + 2.0 - pill.left()).max(0.0) + (bounds.right() - 2.0 - pill.right()).min(0.0), 0.0));
                    painter.rect_filled(pill, 8.0_f32, alpha(Color32::from_rgb(20, 15, 19), 0.96 * ha));
                    painter.rect_stroke(pill, 8.0_f32, Stroke::new(1.0_f32, alpha(Color32::WHITE, 0.12 * ha)));
                    painter.galley(pill.center() - g.size() / 2.0, g, alpha(FG, ha));
                }
            }
        }

        // Leque: bolhas saindo da tecla, por cima de tudo (pode subir sobre a palavra, nunca sobre a barra).
        if let Some(k) = self.fan_key {
            let top = painter.with_clip_rect(bounds).with_layer_id(egui::LayerId::new(egui::Order::Foreground, ui.id().with("fan")));
            let origin = rects[k].center();
            for (i, b) in self.bubbles.iter().enumerate() {
                let sc = b.s.x.max(0.0);
                if sc < 0.02 { continue; }
                let c = origin + vec2(b.x.x, b.y.x);
                let Some(&(ch, ro)) = fan_chars.get(i) else { continue };
                let ok = learned.chars.contains(&ch);
                let hot = over_bubble == Some(i) && ok;
                // Ponte entre a tecla e a bolha enquanto ainda estão perto (sugere a gota).
                let stem = (1.0 - (c.distance(origin) / (BUBBLE_R * 2.6)).min(1.0)) * BUBBLE_R * 0.9;
                if stem > 1.0 { top.line_segment([origin, c], Stroke::new(stem * 2.0, alpha(Color32::from_rgb(70, 36, 40), 0.9))); }
                top.circle_filled(c, BUBBLE_R * sc, if hot { RED } else { alpha(Color32::from_rgb(48, 38, 44), if ok { 0.98 } else { 0.7 }) });
                top.circle_stroke(c, BUBBLE_R * sc, Stroke::new(1.0_f32, alpha(RED_SOFT, if ok { 0.55 } else { 0.15 })));
                let a = if ok { 1.0 } else { 0.3 };
                top.text(c - vec2(0.0, 3.0 * sc), Align2::CENTER_CENTER, ch.to_string(), kana(15.0 * sc), alpha(WHITE, a));
                top.text(c + vec2(0.0, 9.0 * sc), Align2::CENTER_CENTER, ro, regular(8.5 * sc), alpha(if hot { WHITE } else { MUTED }, a));
            }
        }
        outcome
    }

    /// Faixa da palavra montada: cada kana entra com um pulinho; borda na cor da fase (`tone`).
    pub fn paint_word(&mut self, painter: &egui::Painter, rect: Rect, value: &str, tone: Color32, caret: bool, hint: &str) {
        self.sync_pops(value);
        painter.rect_filled(rect, 12.0_f32, Color32::from_rgba_unmultiplied(10, 6, 8, 150));
        painter.rect_stroke(rect, 12.0_f32, Stroke::new(1.5_f32, tone));
        let cy = rect.center().y;
        let inner = rect.shrink2(vec2(14.0, 2.0));
        // Palavra longa: a fonte encolhe para caber; o que ainda passar fica recortado dentro da faixa.
        let p = painter.with_clip_rect(painter.clip_rect().intersect(inner.expand2(vec2(4.0, 0.0))));
        if value.is_empty() { p.text(pos2(inner.left(), cy), Align2::LEFT_CENTER, hint, regular(13.0), alpha(Color32::WHITE, 0.4)); }
        let full: f32 = value.chars().map(|ch| painter.layout_no_wrap(ch.to_string(), kana(16.0), Color32::WHITE).size().x + 1.0).sum();
        let size = word_font_size(full, inner.width() - 6.0);
        let mut x = inner.left();
        for (ch, pop) in value.chars().zip(&self.pops) {
            let g = painter.layout_no_wrap(ch.to_string(), kana(size * pop.x.max(0.3)), Color32::WHITE);
            let base = painter.layout_no_wrap(ch.to_string(), kana(size), Color32::WHITE).size().x;
            p.galley(pos2(x + (base - g.size().x) / 2.0, cy - g.size().y / 2.0), g, Color32::WHITE);
            x += base + 1.0;
        }
        if caret && !value.is_empty() { p.line_segment([pos2(x + 1.0, cy - 9.0), pos2(x + 1.0, cy + 9.0)], Stroke::new(1.5_f32, alpha(RED_SOFT, 0.8))); }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grade_cabe() {
        let rect = Rect::from_min_size(pos2(20.0, 200.0), vec2(300.0, 150.0));
        let keys = grid_rects(rect);
        for (i, a) in keys.iter().enumerate() {
            assert!(rect.expand(0.01).contains_rect(*a), "tecla {i} fora");
            for b in keys.iter().skip(i + 1) { assert!(!a.shrink(0.5).intersects(b.shrink(0.5)), "teclas sobrepostas"); }
        }
        // ⌫ ocupa duas linhas e わ três colunas.
        assert!(keys[11].height() > keys[0].height() * 1.9);
        assert!(keys[12].width() > keys[0].width() * 2.9);
    }

    #[test]
    fn bolhas_ficam_dentro() {
        // Cartão da janela padrão (340 × 420), abaixo da barra de 34 px.
        let bounds = Rect::from_min_max(pos2(10.0, 50.0), pos2(330.0, 410.0));
        let keys = grid_rects(Rect::from_min_size(pos2(40.0, 230.0), vec2(260.0, 151.0)));
        for (i, k) in KEYS.iter().enumerate() {
            let KeyKind::Row(r) = k.kind else { continue };
            let fan = fan_targets(keys[i], KANA_ROWS[r].choices.len(), bounds);
            assert_eq!(fan.len(), KANA_ROWS[r].choices.len());
            for p in &fan {
                assert!(bounds.shrink(BUBBLE_R - 0.01).contains(*p), "bolha fora: tecla {i} {p:?}");
                assert!(p.y - BUBBLE_R >= 34.0, "bolha sobre a barra");
            }
        }
    }

    #[test]
    fn bolhas_nao_se_encavalam() {
        // Tecla no meio de um cartão grande: nada é empurrado pela borda, então as bolhas têm de ficar separadas.
        let bounds = Rect::from_min_max(pos2(0.0, 40.0), pos2(600.0, 800.0));
        let key = Rect::from_center_size(pos2(300.0, 500.0), vec2(60.0, 34.0));
        for count in [3, 5] {
            let fan = fan_targets(key, count, bounds);
            for w in fan.windows(2) { assert!(w[0].distance(w[1]) >= BUBBLE_R * 2.0, "{count}: {:?}", w); }
            for p in &fan { assert!(!key.contains(*p), "bolha em cima da própria tecla"); }
        }
    }

    #[test]
    fn palavra_longa_encolhe() {
        assert_eq!(word_font_size(80.0, 200.0), 16.0, "cabe: tamanho normal");
        let size = word_font_size(400.0, 200.0);
        assert!(size < 16.0 && size >= 9.0);
        assert!((400.0 * size / 16.0) <= 200.0 || size == 9.0);
    }

    #[test]
    fn digitar_tem_limite() {
        assert_eq!(push_typed("ね", "ko"), "ねこ");
        let long = "あ".repeat(511);
        assert_eq!(push_typed(&long, "aaa").chars().count(), 512);
    }

    /// Desenha um quadro do teclado (com ou sem um menu cobrindo a janela) e devolve o texto.
    fn frame(ctx: &egui::Context, kb: &mut KanaKeyboard, value: &mut String, events: Vec<egui::Event>, cover: bool) {
        let raw = egui::RawInput { screen_rect: Some(Rect::from_min_size(Pos2::ZERO, vec2(340.0, 420.0))), events, ..Default::default() };
        let _ = ctx.run(raw, |ctx| {
            egui::CentralPanel::default().show(ctx, |ui| {
                let learned = Learned { chars: ['ね', 'こ'].into_iter().collect(), mark: false, small: false };
                kb.show(ui, Rect::from_min_size(pos2(40.0, 230.0), vec2(260.0, 151.0)), ctx.screen_rect(), &learned, value, true, true);
            });
            if cover { egui::Area::new(egui::Id::new("menu")).order(egui::Order::Foreground).fixed_pos(Pos2::ZERO).show(ctx, |ui| { ui.allocate_space(vec2(340.0, 420.0)); }); }
        });
    }

    fn press_back(cover: bool) -> String {
        let ctx = egui::Context::default();
        let mut fonts = egui::FontDefinitions::default();
        for name in ["kana", "bold", "title"] { let base = fonts.families[&egui::FontFamily::Proportional].clone(); fonts.families.insert(egui::FontFamily::Name(name.into()), base); }
        ctx.set_fonts(fonts);
        let mut kb = KanaKeyboard::new();
        let mut value = "ねこ".to_string();
        let back = grid_rects(Rect::from_min_size(pos2(40.0, 230.0), vec2(260.0, 151.0)))[11].center();
        for _ in 0..2 { frame(&ctx, &mut kb, &mut value, vec![], cover); }
        let press = vec![egui::Event::PointerMoved(back), egui::Event::PointerButton { pos: back, button: egui::PointerButton::Primary, pressed: true, modifiers: Default::default() }];
        frame(&ctx, &mut kb, &mut value, press, cover);
        value
    }

    #[test]
    fn clique_no_menu_nao_passa_para_o_teclado() {
        assert_eq!(press_back(false), "ね", "sem menu, o ⌫ apaga");
        assert_eq!(press_back(true), "ねこ", "com menu por cima, o clique é do menu");
    }

    #[test]
    fn soltar_na_bolha() {
        let fan = vec![pos2(100.0, 100.0), pos2(140.0, 90.0), pos2(180.0, 100.0)];
        assert_eq!(choice_at(&fan, pos2(143.0, 94.0), BUBBLE_R), Some(1));
        assert_eq!(choice_at(&fan, pos2(140.0, 200.0), BUBBLE_R), None);
    }
}
