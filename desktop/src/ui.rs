//! Peças visuais do app: paleta do site, ícones vetoriais (nítidos em qualquer escala, sem depender de símbolos da fonte),
//! botões com hover animado, interruptor, teclas e imagens com cantos arredondados.

use egui::{pos2, vec2, Align2, Color32, CursorIcon, FontFamily, FontId, Painter, Pos2, Rect, Rounding, Sense, Shape, Stroke, TextureId, Ui};

pub const RED: Color32 = Color32::from_rgb(239, 68, 68);
pub const RED_SOFT: Color32 = Color32::from_rgb(248, 113, 113);
pub const GREEN: Color32 = Color32::from_rgb(74, 222, 128);
pub const OK: Color32 = Color32::from_rgb(134, 239, 172);
pub const ERR: Color32 = Color32::from_rgb(252, 165, 165);
pub const FG: Color32 = Color32::from_rgb(240, 232, 226);
pub const WHITE: Color32 = Color32::from_rgb(251, 248, 248);
pub const SOFT: Color32 = Color32::from_rgb(201, 193, 196);
pub const MUTED: Color32 = Color32::from_rgb(143, 136, 140);
pub const PANEL: Color32 = Color32::from_rgb(20, 15, 19);

pub fn bold(size: f32) -> FontId { FontId::new(size, FontFamily::Name("bold".into())) }
pub fn regular(size: f32) -> FontId { FontId::new(size, FontFamily::Proportional) }
pub fn kana(size: f32) -> FontId { FontId::new(size, FontFamily::Name("kana".into())) }
pub fn title(size: f32) -> FontId { FontId::new(size, FontFamily::Name("title".into())) }

/// Cor com opacidade (as cores do egui são pré-multiplicadas: isto escurece de verdade, sem "véu" branco).
pub fn alpha(c: Color32, a: f32) -> Color32 { c.gamma_multiply(a.clamp(0.0, 1.0)) }
/// Mistura linear entre duas cores (para transições de hover).
pub fn mix(a: Color32, b: Color32, t: f32) -> Color32 {
    let t = t.clamp(0.0, 1.0);
    let l = |x: u8, y: u8| (x as f32 + (y as f32 - x as f32) * t).round() as u8;
    Color32::from_rgba_premultiplied(l(a.r(), b.r()), l(a.g(), b.g()), l(a.b(), b.b()), l(a.a(), b.a()))
}
pub fn ease_out(t: f32) -> f32 { 1.0 - (1.0 - t.clamp(0.0, 1.0)).powi(3) }

/// Visual escuro do site para os poucos widgets nativos (campo de texto, rolagem).
pub fn install_style(ctx: &egui::Context) {
    ctx.style_mut(|s| {
        s.visuals = egui::Visuals::dark();
        s.visuals.selection.bg_fill = alpha(RED, 0.55);
        s.visuals.selection.stroke = Stroke::new(1.0_f32, RED_SOFT);
        s.visuals.text_cursor.stroke = Stroke::new(2.0_f32, RED_SOFT);
        s.visuals.extreme_bg_color = Color32::TRANSPARENT;
        s.visuals.window_fill = PANEL;
        s.visuals.panel_fill = Color32::TRANSPARENT;
        s.visuals.widgets.inactive.bg_fill = Color32::TRANSPARENT;
        s.spacing.scroll = egui::style::ScrollStyle::thin();
        s.interaction.tooltip_delay = 0.35;
    });
}

/// Imagem com cantos arredondados (o fundo da janela).
pub fn rounded_image(painter: &Painter, rect: Rect, rounding: impl Into<Rounding>, texture: TextureId, uv: Rect, tint: Color32) {
    let mut shape = egui::epaint::RectShape::filled(rect, rounding, tint);
    shape.fill_texture_id = texture;
    shape.uv = uv;
    painter.add(Shape::Rect(shape));
}

/// Área clicável com hover animado; devolve (resposta, progresso do hover 0..1).
pub fn hit(ui: &Ui, rect: Rect, id: impl std::hash::Hash) -> (egui::Response, f32) {
    let resp = ui.interact(rect, ui.id().with(id), Sense::click()).on_hover_cursor(CursorIcon::PointingHand);
    let t = spring_bool(ui.ctx(), resp.id.with("hover"), resp.hovered());
    (resp, t)
}

/// Fundo de botão de ícone da barra (aparece no hover).
pub fn hover_fill(painter: &Painter, rect: Rect, t: f32, danger: bool) {
    if t > 0.01 { painter.rect_filled(rect, 7.0_f32, alpha(if danger { Color32::from_rgb(196, 43, 43) } else { Color32::from_gray(70) }, 0.55 * t)); }
}

// ---------- ícones (todos centrados em `c`, tamanho ~ `s`) ----------

pub fn icon_close(p: &Painter, c: Pos2, s: f32, col: Color32) { let d = s * 0.32; let st = Stroke::new(1.5_f32, col); p.line_segment([c - vec2(d, d), c + vec2(d, d)], st); p.line_segment([c + vec2(-d, d), c + vec2(d, -d)], st); }
pub fn icon_minimize(p: &Painter, c: Pos2, s: f32, col: Color32) { p.line_segment([c - vec2(s * 0.34, 0.0), c + vec2(s * 0.34, 0.0)], Stroke::new(1.5_f32, col)); }
pub fn icon_menu(p: &Painter, c: Pos2, s: f32, col: Color32) { for dy in [-0.26, 0.0, 0.26] { p.line_segment([c + vec2(-s * 0.32, s * dy), c + vec2(s * 0.32, s * dy)], Stroke::new(1.5_f32, col)); } }
pub fn icon_check(p: &Painter, c: Pos2, s: f32, col: Color32, w: f32) {
    p.add(Shape::line(vec![c + vec2(-s * 0.36, s * 0.02), c + vec2(-s * 0.1, s * 0.28), c + vec2(s * 0.38, -s * 0.26)], Stroke::new(w, col)));
}
pub fn icon_cross(p: &Painter, c: Pos2, s: f32, col: Color32, w: f32) { let d = s * 0.28; let st = Stroke::new(w, col); p.line_segment([c - vec2(d, d), c + vec2(d, d)], st); p.line_segment([c + vec2(-d, d), c + vec2(d, -d)], st); }
pub fn icon_chevron_down(p: &Painter, c: Pos2, s: f32, col: Color32) { p.add(Shape::line(vec![c + vec2(-s * 0.3, -s * 0.12), c + vec2(0.0, s * 0.18), c + vec2(s * 0.3, -s * 0.12)], Stroke::new(1.5_f32, col))); }
pub fn icon_arrow_right(p: &Painter, c: Pos2, s: f32, col: Color32, w: f32) {
    let st = Stroke::new(w, col);
    p.line_segment([c - vec2(s * 0.36, 0.0), c + vec2(s * 0.34, 0.0)], st);
    p.add(Shape::line(vec![c + vec2(s * 0.06, -s * 0.28), c + vec2(s * 0.36, 0.0), c + vec2(s * 0.06, s * 0.28)], st));
}
pub fn icon_arrow_left(p: &Painter, c: Pos2, s: f32, col: Color32, w: f32) {
    let st = Stroke::new(w, col);
    p.line_segment([c + vec2(s * 0.36, 0.0), c - vec2(s * 0.34, 0.0)], st);
    p.add(Shape::line(vec![c + vec2(-s * 0.06, -s * 0.28), c - vec2(s * 0.36, 0.0), c + vec2(-s * 0.06, s * 0.28)], st));
}
pub fn icon_arrow_up(p: &Painter, c: Pos2, s: f32, col: Color32, w: f32) {
    let st = Stroke::new(w, col);
    p.line_segment([c + vec2(0.0, s * 0.36), c - vec2(0.0, s * 0.34)], st);
    p.add(Shape::line(vec![c + vec2(-s * 0.28, -s * 0.06), c - vec2(0.0, s * 0.36), c + vec2(s * 0.28, -s * 0.06)], st));
}
pub fn icon_pencil(p: &Painter, c: Pos2, s: f32, col: Color32) {
    // Lápis inclinado 45°: corpo (dois lados paralelos), ponta e tampa.
    let st = Stroke::new(1.4_f32, col);
    let d = vec2(0.7071, -0.7071); let n = vec2(0.7071, 0.7071) * (s * 0.11);
    let tip = c + vec2(-s * 0.34, s * 0.34);
    let base = tip + d * (s * 0.22);
    let end = tip + d * (s * 0.86);
    p.add(Shape::closed_line(vec![tip, base + n, end + n, end - n, base - n], st));
    p.line_segment([base + n, base - n], st);
}
pub fn icon_pin(p: &Painter, c: Pos2, s: f32, col: Color32, filled: bool) {
    let head = c - vec2(0.0, s * 0.12);
    if filled { p.circle_filled(head, s * 0.2, col); } else { p.circle_stroke(head, s * 0.2, Stroke::new(1.4_f32, col)); }
    p.line_segment([head + vec2(0.0, s * 0.2), c + vec2(0.0, s * 0.4)], Stroke::new(1.4_f32, col));
}
/// Compactar: duas setas apontando para dentro; expandir: para fora.
pub fn icon_compact(p: &Painter, c: Pos2, s: f32, col: Color32, expand: bool) {
    // Compactar = uma faixa baixa; expandir = a janela inteira.
    let st = Stroke::new(1.4_f32, col);
    let r = Rect::from_center_size(c, if expand { vec2(s * 0.66, s * 0.62) } else { vec2(s * 0.7, s * 0.3) });
    p.rect_stroke(r, 2.0_f32, st);
}
pub fn icon_layers(p: &Painter, c: Pos2, s: f32, col: Color32) {
    let st = Stroke::new(1.3_f32, col);
    let top = vec![c + vec2(0.0, -s * 0.32), c + vec2(s * 0.38, -s * 0.12), c + vec2(0.0, s * 0.08), c + vec2(-s * 0.38, -s * 0.12)];
    p.add(Shape::closed_line(top, st));
    p.add(Shape::line(vec![c + vec2(-s * 0.38, s * 0.1), c + vec2(0.0, s * 0.3), c + vec2(s * 0.38, s * 0.1)], st));
}
pub fn icon_volume(p: &Painter, c: Pos2, s: f32, col: Color32, on: bool) {
    let st = Stroke::new(1.3_f32, col);
    p.add(Shape::closed_line(vec![c + vec2(-s * 0.38, -s * 0.12), c + vec2(-s * 0.18, -s * 0.12), c + vec2(0.02, -s * 0.32), c + vec2(0.02, s * 0.32), c + vec2(-s * 0.18, s * 0.12), c + vec2(-s * 0.38, s * 0.12)], st));
    if on { for r in [0.18, 0.32] { let pts: Vec<Pos2> = (0..=8).map(|i| { let a = -0.9 + 1.8 * i as f32 / 8.0; c + vec2(s * 0.06 + s * r * a.cos(), s * r * a.sin()) }).collect(); p.add(Shape::line(pts, st)); } }
    else { icon_cross(p, c + vec2(s * 0.26, 0.0), s * 0.5, col, 1.3); }
}
pub fn icon_globe(p: &Painter, c: Pos2, s: f32, col: Color32) {
    let st = Stroke::new(1.3_f32, col);
    p.circle_stroke(c, s * 0.34, st);
    p.line_segment([c - vec2(s * 0.34, 0.0), c + vec2(s * 0.34, 0.0)], st);
    let pts: Vec<Pos2> = (0..=12).map(|i| { let a = std::f32::consts::PI * i as f32 / 12.0 - std::f32::consts::FRAC_PI_2; c + vec2(s * 0.14 * a.cos(), s * 0.34 * a.sin()) }).collect();
    p.add(Shape::line(pts.clone(), st));
    p.add(Shape::line(pts.iter().map(|q| pos2(2.0 * c.x - q.x, q.y)).collect(), st));
}
pub fn icon_logout(p: &Painter, c: Pos2, s: f32, col: Color32) {
    let st = Stroke::new(1.3_f32, col);
    p.add(Shape::line(vec![c + vec2(-s * 0.05, -s * 0.34), c + vec2(-s * 0.36, -s * 0.34), c + vec2(-s * 0.36, s * 0.34), c + vec2(-s * 0.05, s * 0.34)], st));
    icon_arrow_right(p, c + vec2(s * 0.1, 0.0), s * 0.7, col, 1.3);
}
pub fn icon_refresh(p: &Painter, c: Pos2, s: f32, col: Color32) {
    let st = Stroke::new(1.5_f32, col);
    let pts: Vec<Pos2> = (0..=16).map(|i| { let a = -0.4 + 5.2 * i as f32 / 16.0; c + vec2(s * 0.32 * a.cos(), s * 0.32 * a.sin()) }).collect();
    let end = *pts.last().unwrap();
    p.add(Shape::line(pts, st));
    p.add(Shape::line(vec![end + vec2(-s * 0.18, -s * 0.02), end, end + vec2(s * 0.02, -s * 0.2)], st));
}

pub fn icon_keyboard(p: &Painter, c: Pos2, s: f32, col: Color32) {
    let r = Rect::from_center_size(c, vec2(s * 0.84, s * 0.56));
    p.rect_stroke(r, 2.5_f32, Stroke::new(1.3_f32, col));
    for (row, n) in [(-0.11, 4), (0.03, 4)] { for i in 0..n { p.circle_filled(c + vec2(s * (-0.24 + 0.16 * i as f32), s * row), s * 0.035, col); } }
    p.line_segment([c + vec2(-s * 0.16, s * 0.16), c + vec2(s * 0.16, s * 0.16)], Stroke::new(1.3_f32, col));
}
/// Cadeado (módulo bloqueado).
pub fn icon_lock(p: &Painter, c: Pos2, s: f32, col: Color32) {
    let st = Stroke::new(1.2_f32, col);
    let body = Rect::from_center_size(c + vec2(0.0, s * 0.12), vec2(s * 0.62, s * 0.46));
    p.rect_stroke(body, 1.5_f32, st);
    let pts: Vec<Pos2> = (0..=10).map(|i| { let a = std::f32::consts::PI * (1.0 + i as f32 / 10.0); c + vec2(s * 0.17 * a.cos(), -s * 0.2 + s * 0.17 * a.sin()) }).collect();
    let (first, last) = (pts[0], pts[pts.len() - 1]);
    p.add(Shape::line(pts, st));
    p.line_segment([first, pos2(first.x, body.top())], st);
    p.line_segment([last, pos2(last.x, body.top())], st);
}

/// Gráfico de barras (Mais erradas).
pub fn icon_bars(p: &Painter, c: Pos2, s: f32, col: Color32) {
    let st = Stroke::new(1.6_f32, col);
    let base = c.y + s * 0.3;
    for (dx, h) in [(-0.24, 0.3), (0.0, 0.6), (0.24, 0.45)] { p.line_segment([pos2(c.x + s * dx, base), pos2(c.x + s * dx, base - s * h)], st); }
}

/// Apagar (⌫): etiqueta apontando para a esquerda com um ×.
pub fn icon_backspace(p: &Painter, c: Pos2, s: f32, col: Color32) {
    let st = Stroke::new(1.4_f32, col);
    let (l, r, h) = (c.x - s * 0.42, c.x + s * 0.4, s * 0.26);
    p.add(Shape::closed_line(vec![pos2(l, c.y), pos2(l + s * 0.22, c.y - h), pos2(r, c.y - h), pos2(r, c.y + h), pos2(l + s * 0.22, c.y + h)], st));
    icon_cross(p, pos2(c.x + s * 0.06, c.y), s * 0.62, col, 1.4);
}

/// Interruptor animado: trilho escuro com borda; ligado, trilho vermelho.
pub fn toggle(ui: &Ui, rect: Rect, on: bool, id: impl std::hash::Hash) -> egui::Response {
    let (resp, hover) = hit(ui, rect.expand(4.0), id);
    let t = spring_bool(ui.ctx(), resp.id.with("on"), on);
    let p = ui.painter();
    let track = mix(Color32::from_rgba_premultiplied(30, 26, 30, 220), RED, t);
    p.rect_filled(rect, rect.height() / 2.0, track);
    p.rect_stroke(rect, rect.height() / 2.0, Stroke::new(1.0_f32, mix(Color32::from_gray(80), alpha(RED_SOFT, 0.8), t.max(hover * 0.4))));
    let r = rect.height() / 2.0 - 2.5;
    let x = rect.left() + 2.5 + r + (rect.width() - 5.0 - 2.0 * r) * ease_out(t);
    p.circle_filled(pos2(x, rect.center().y), r, mix(Color32::from_rgb(190, 184, 187), Color32::WHITE, t));
    resp
}

/// Tecla desenhada (ex.: ←, ↑, Enter) — devolve a largura usada.
/// Com `pulse`, a tecla afunda (sombra encolhe), dá um pulinho de escala e a borda acende na cor da ação.
pub fn key_cap(p: &Painter, left_center: Pos2, label: &str, tone: Option<Color32>, pulse: Option<&KeyPulse>) -> f32 {
    let arrow = matches!(label, "←" | "→" | "↑");
    let galley = p.layout_no_wrap(if arrow { String::new() } else { label.to_string() }, regular(11.0), tone.unwrap_or(Color32::from_rgb(229, 231, 235)));
    let w = if arrow { 24.0 } else { galley.size().x + 14.0 };
    let (press, pop) = pulse.map_or((0.0, 1.0), |k| (k.press.x.clamp(0.0, 1.0), k.pop.x));
    let base = Rect::from_min_size(pos2(left_center.x, left_center.y - 11.0), vec2(w, 22.0));
    let r = Rect::from_center_size(base.center() + vec2(0.0, 1.5 * press), base.size() * (1.0 + 0.08 * (pop - 1.0)));
    let flash = match (label, tone) { ("←", None) => Some(RED_SOFT), ("→", None) => Some(GREEN), (_, t) => t }.unwrap_or(Color32::WHITE);
    p.rect_filled(base.translate(vec2(0.0, 1.5)), 6.0_f32, Color32::from_black_alpha(90));
    p.rect_filled(r, 6.0_f32, mix(Color32::from_rgba_premultiplied(38, 33, 38, 235), Color32::from_rgba_premultiplied(56, 48, 54, 240), press));
    let border = tone.map(|c| alpha(c, 0.7)).unwrap_or(Color32::from_gray(78));
    p.rect_stroke(r, 6.0_f32, Stroke::new(1.0_f32 + press, mix(border, flash, press)));
    let col = mix(tone.unwrap_or(Color32::from_rgb(229, 231, 235)), flash, press * 0.6);
    match label {
        "→" => icon_arrow_right(p, r.center(), 13.0, col, 1.5),
        "↑" => icon_arrow_up(p, r.center(), 13.0, col, 1.5),
        "←" => icon_arrow_left(p, r.center(), 13.0, col, 1.5),
        _ => { p.galley(pos2(r.center().x - galley.size().x / 2.0, r.center().y - galley.size().y / 2.0), galley, col); }
    }
    w
}

/// Fileira de teclas centralizada: (tecla, legenda, cor). Se não couber em `max_w`, some com as legendas.
pub fn key_row(p: &Painter, center: Pos2, keys: &[(&str, &str, Option<Color32>)], pulses: &KeyPulses, max_w: f32) {
    let measure = |k: &str| if matches!(k, "←" | "→" | "↑") { 24.0 } else { p.layout_no_wrap(k.to_string(), regular(11.0), Color32::WHITE).size().x + 14.0 };
    let layout = |labels: bool| -> (Vec<f32>, f32, f32) {
        let widths: Vec<f32> = keys.iter().map(|(k, l, _)| measure(k) + if l.is_empty() || !labels { 0.0 } else { 6.0 + p.layout_no_wrap(l.to_string(), regular(11.5), MUTED).size().x }).collect();
        let gap = if !labels || keys.iter().all(|(_, l, _)| l.is_empty()) { 5.0 } else { 14.0 };
        let total = widths.iter().sum::<f32>() + gap * keys.len().saturating_sub(1) as f32;
        (widths, gap, total)
    };
    let (mut widths, mut gap, mut total) = layout(true);
    let labels = total <= max_w;
    if !labels { (widths, gap, total) = layout(false); }
    let mut x = center.x - total / 2.0;
    for ((k, l, tone), w) in keys.iter().zip(widths) {
        let kw = key_cap(p, pos2(x, center.y), k, *tone, pulses.get(k));
        if labels && !l.is_empty() { p.text(pos2(x + kw + 6.0, center.y), Align2::LEFT_CENTER, *l, regular(11.5), MUTED); }
        x += w + gap;
    }
}

/// Texto ajustado à largura: reduz a fonte se não couber.
pub fn fitted(p: &Painter, text: &str, font: FontId, max_w: f32, color: Color32) -> std::sync::Arc<egui::Galley> {
    let galley = p.layout_no_wrap(text.into(), font.clone(), color);
    if galley.size().x <= max_w || max_w <= 1.0 { return galley; }
    let size = (font.size * max_w / galley.size().x).max(10.0);
    p.layout_no_wrap(text.into(), FontId::new(size, font.family), color)
}

// ---------- resposta visível a cada tecla ----------

use crate::motion::{presets, Spring};

/// Tecla desenhada que afunda na hora e volta com mola, com um pulinho de escala.
#[derive(Clone)]
pub struct KeyPulse { pub press: Spring, pub pop: Spring }
impl Default for KeyPulse { fn default() -> Self { Self::new() } }
impl KeyPulse {
    pub fn new() -> Self { Self { press: Spring::new(0.0, presets::FADE), pop: Spring::new(1.0, presets::POP) } }
    /// Afunda na hora (como a tecla de verdade), segura 80 ms e volta; a escala dá um pulinho.
    pub fn trigger(&mut self) {
        self.press.aim(1.0, 0.0); self.press.snap(); self.press.aim(0.0, 0.08);
        self.pop.kick(6.0);
    }
    pub fn step(&mut self, dt: f32) -> bool { self.press.step(dt); self.pop.step(dt); !(self.press.settled() && self.pop.settled()) }
}

/// Pulsos das teclas desenhadas (← ↑ → Enter).
#[derive(Clone, Default)]
pub struct KeyPulses { pub left: KeyPulse, pub up: KeyPulse, pub right: KeyPulse, pub enter: KeyPulse }
impl KeyPulses {
    pub fn get(&self, label: &str) -> Option<&KeyPulse> {
        match label { "←" => Some(&self.left), "↑" => Some(&self.up), "→" => Some(&self.right), "Enter" => Some(&self.enter), _ => None }
    }
    pub fn step(&mut self, dt: f32) -> bool { self.left.step(dt) | self.up.step(dt) | self.right.step(dt) | self.enter.step(dt) }
}

/// Número que rola até o valor novo (placar).
#[derive(Clone)]
pub struct CountRoll { value: u32, pub spring: Spring }
impl CountRoll {
    pub fn new(n: u32) -> Self { Self { value: n, spring: Spring::new(n as f32, presets::COUNT) } }
    pub fn set(&mut self, n: u32) { if n != self.value { self.value = n; self.spring.aim(n as f32, 0.0); } }
    /// Vai direto (rodada nova volta a zero sem rolar por todos os números).
    pub fn reset(&mut self, n: u32) { self.value = n; self.spring.aim(n as f32, 0.0); self.spring.snap(); }
    pub fn step(&mut self, dt: f32) -> bool { self.spring.step(dt); !self.spring.settled() }
    /// Largura do número final (o chip não muda de tamanho no meio da troca).
    pub fn width(&self, p: &Painter, font: &FontId) -> f32 { p.layout_no_wrap(self.value.to_string(), font.clone(), Color32::WHITE).size().x }
    /// O número de baixo sobe e some enquanto o próximo entra por baixo, recortados na linha.
    pub fn paint(&self, p: &Painter, left_center: Pos2, font: FontId, color: Color32) {
        let x = self.spring.x.max(0.0);
        let lo = x.floor();
        let frac = x - lo;
        let g = p.layout_no_wrap((lo as u32).to_string(), font.clone(), color);
        let h = g.size().y;
        let top = left_center.y - h / 2.0;
        let clip = p.with_clip_rect(p.clip_rect().intersect(Rect::from_min_max(pos2(p.clip_rect().left(), top), pos2(p.clip_rect().right(), top + h))));
        clip.galley(pos2(left_center.x, top - frac * h), p.layout_no_wrap((lo as u32).to_string(), font.clone(), alpha(color, 1.0 - frac)), color);
        if frac > 0.001 { clip.galley(pos2(left_center.x, top + (1.0 - frac) * h), p.layout_no_wrap((lo as u32 + 1).to_string(), font, alpha(color, frac)), color); }
    }
}

/// Tremida horizontal curta do erro.
#[derive(Clone)]
pub struct Shake { s: Spring }
impl Default for Shake { fn default() -> Self { Self::new() } }
/// Mola da tremida: rápida e amortecida (assenta em ~0,35 s).
const SHAKE: (f32, f32) = (600.0, 30.0);
impl Shake {
    pub fn new() -> Self { Self { s: Spring::new(0.0, SHAKE) } }
    pub fn trigger(&mut self) { self.s.kick(-250.0); }
    pub fn step(&mut self, dt: f32) -> bool { self.s.step(dt); !self.s.settled() }
    pub fn offset(&self) -> f32 { self.s.x.clamp(-6.0, 6.0) }
}

/// Valor 0..1 que persegue `on` com a mola de opacidade (hover, interruptores). Guardado no `ctx` por id.
pub fn spring_bool(ctx: &egui::Context, id: egui::Id, on: bool) -> f32 {
    let dt = ctx.input(|i| i.stable_dt).min(0.05);
    let mut s = ctx.data_mut(|d| d.get_temp::<Spring>(id)).unwrap_or_else(|| Spring::new(if on { 1.0 } else { 0.0 }, presets::FADE));
    s.aim(if on { 1.0 } else { 0.0 }, 0.0);
    s.step(dt);
    if !s.settled() { ctx.request_repaint(); }
    let x = s.x.clamp(0.0, 1.0);
    ctx.data_mut(|d| d.insert_temp(id, s));
    x
}

/// Enter numa caixa de uma linha vazia: o egui solta o foco, mas não há o que conferir. Devolve o foco para a caixa
/// (acontecia com o Enter logo depois de a carta avançar: a caixa nova, vazia, ficava sem foco).
pub fn keep_focus_if_empty(resp: &egui::Response, text: &str, enter: bool) {
    if enter && resp.lost_focus() && text.trim().is_empty() { resp.request_focus(); }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn steps(n: usize, mut f: impl FnMut()) { for _ in 0..n { f(); } }

    /// Quadro com a caixa de texto; `enter` manda o Enter; `keep` usa `keep_focus_if_empty`. Devolve se a caixa tem foco.
    fn field_frame(ctx: &egui::Context, text: &mut String, enter: bool, focus: bool, keep: bool) -> bool {
        let id = egui::Id::new("resposta");
        let events = if enter { vec![egui::Event::Key { key: egui::Key::Enter, physical_key: None, pressed: true, repeat: false, modifiers: Default::default() }] } else { vec![] };
        let raw = egui::RawInput { screen_rect: Some(Rect::from_min_size(Pos2::ZERO, vec2(300.0, 300.0))), events, ..Default::default() };
        let mut has = false;
        let _ = ctx.run(raw, |ctx| { egui::CentralPanel::default().show(ctx, |ui| {
            let r = ui.add(egui::TextEdit::singleline(text).id(id));
            if focus { r.request_focus(); }
            if keep { keep_focus_if_empty(&r, text, ui.input(|i| i.key_pressed(egui::Key::Enter))); }
            has = ui.memory(|m| m.has_focus(id));
        }); });
        has
    }

    fn enter_on_empty(keep: bool) -> bool {
        let ctx = egui::Context::default();
        let mut text = String::new();
        field_frame(&ctx, &mut text, false, true, keep);
        field_frame(&ctx, &mut text, false, false, keep);
        field_frame(&ctx, &mut text, true, false, keep);
        field_frame(&ctx, &mut text, false, false, keep)
    }

    #[test]
    fn enter_na_caixa_vazia_mantem_o_foco() {
        assert!(!enter_on_empty(false), "sem a correção o egui solta o foco (é o defeito)");
        assert!(enter_on_empty(true), "com a correção a caixa continua selecionada");
    }

    #[test]
    fn pulso_afunda_e_volta() {
        let mut k = KeyPulse::new();
        k.trigger();
        assert_eq!(k.press.x, 1.0, "afunda na hora");
        steps(3, || { k.step(1.0 / 60.0); });
        assert!(k.press.x > 0.9, "segura um instante embaixo");
        steps(36, || { k.step(1.0 / 60.0); });
        assert!(k.press.x < 0.01, "volta");
        assert!(!k.step(1.0 / 60.0) || k.pop.x != 1.0);
    }

    #[test]
    fn contador_gira_ate_o_valor() {
        let mut c = CountRoll::new(0);
        c.set(3);
        assert!(c.step(1.0 / 60.0));
        steps(60, || { c.step(1.0 / 60.0); });
        assert!((c.spring.x - 3.0).abs() < 0.001);
    }

    #[test]
    fn tremida_e_curta() {
        let mut s = Shake::new();
        s.trigger();
        let mut max: f32 = 0.0;
        for i in 0..60 {
            s.step(1.0 / 60.0);
            max = max.max(s.offset().abs());
            if i == 21 { assert!(s.offset().abs() < 0.5, "já quase parada em ~0,35 s"); }
        }
        assert!(max <= 6.0 && max > 3.0, "visível e contida: {max}");
        assert!(!s.step(1.0 / 60.0), "assentou em 1 s");
    }
}
