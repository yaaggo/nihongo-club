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
pub fn ease_in(t: f32) -> f32 { let t = t.clamp(0.0, 1.0); t * t }
/// Leve mola no fim (a resposta "assenta" no lugar).
pub fn ease_out_back(t: f32) -> f32 { let t = t.clamp(0.0, 1.0); let c = 1.5; 1.0 + (c + 1.0) * (t - 1.0).powi(3) + c * (t - 1.0).powi(2) }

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
    let t = ui.ctx().animate_bool_with_time(resp.id.with("hover"), resp.hovered(), 0.12);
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

/// Interruptor animado: trilho escuro com borda; ligado, trilho vermelho.
pub fn toggle(ui: &Ui, rect: Rect, on: bool, id: impl std::hash::Hash) -> egui::Response {
    let (resp, hover) = hit(ui, rect.expand(4.0), id);
    let t = ui.ctx().animate_bool_with_time(resp.id.with("on"), on, 0.16);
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
pub fn key_cap(p: &Painter, left_center: Pos2, label: &str, tone: Option<Color32>) -> f32 {
    let arrow = matches!(label, "←" | "→" | "↑");
    let galley = p.layout_no_wrap(if arrow { String::new() } else { label.to_string() }, regular(11.0), tone.unwrap_or(Color32::from_rgb(229, 231, 235)));
    let w = if arrow { 24.0 } else { galley.size().x + 14.0 };
    let r = Rect::from_min_size(pos2(left_center.x, left_center.y - 11.0), vec2(w, 22.0));
    p.rect_filled(r.translate(vec2(0.0, 1.5)), 6.0_f32, Color32::from_black_alpha(90));
    p.rect_filled(r, 6.0_f32, Color32::from_rgba_premultiplied(38, 33, 38, 235));
    p.rect_stroke(r, 6.0_f32, Stroke::new(1.0_f32, tone.map(|c| alpha(c, 0.7)).unwrap_or(Color32::from_gray(78))));
    let col = tone.unwrap_or(Color32::from_rgb(229, 231, 235));
    match label {
        "→" => icon_arrow_right(p, r.center(), 13.0, col, 1.5),
        "↑" => icon_arrow_up(p, r.center(), 13.0, col, 1.5),
        "←" => icon_arrow_left(p, r.center(), 13.0, col, 1.5),
        _ => { p.galley(pos2(r.center().x - galley.size().x / 2.0, r.center().y - galley.size().y / 2.0), galley, col); }
    }
    w
}

/// Fileira de teclas centralizada: (tecla, legenda, cor).
pub fn key_row(p: &Painter, center: Pos2, keys: &[(&str, &str, Option<Color32>)]) {
    let measure = |k: &str| if matches!(k, "←" | "→" | "↑") { 24.0 } else { p.layout_no_wrap(k.to_string(), regular(11.0), Color32::WHITE).size().x + 14.0 };
    let widths: Vec<f32> = keys.iter().map(|(k, l, _)| measure(k) + if l.is_empty() { 0.0 } else { 6.0 + p.layout_no_wrap(l.to_string(), regular(11.5), MUTED).size().x }).collect();
    let gap = if keys.iter().all(|(_, l, _)| l.is_empty()) { 5.0 } else { 14.0 };
    let total: f32 = widths.iter().sum::<f32>() + gap * keys.len().saturating_sub(1) as f32;
    let mut x = center.x - total / 2.0;
    for ((k, l, tone), w) in keys.iter().zip(widths) {
        let kw = key_cap(p, pos2(x, center.y), k, *tone);
        if !l.is_empty() { p.text(pos2(x + kw + 6.0, center.y), Align2::LEFT_CENTER, *l, regular(11.5), MUTED); }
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

/// Centraliza pela tinta das letras na horizontal; na vertical usa uma letra de referência sem haste nem perna (x / あ) na mesma fonte:
/// assim "gato" (com o "g" descendo) e "ねこ" ficam na mesma altura visual.
pub fn optically_centered(p: &Painter, galley: std::sync::Arc<egui::Galley>, reference: &str, center: Pos2, shadow: Option<std::sync::Arc<egui::Galley>>) {
    let font = galley.job.sections.first().map(|s| s.format.font_id.clone());
    let ink = if galley.mesh_bounds.is_positive() { galley.mesh_bounds } else { galley.rect };
    let mid_y = font.map(|f| { let r = p.layout_no_wrap(reference.to_string(), f, Color32::WHITE); if r.mesh_bounds.is_positive() { r.mesh_bounds.center().y } else { ink.center().y } }).unwrap_or(ink.center().y);
    let at = pos2(center.x - ink.center().x, center.y - mid_y);
    if let Some(s) = shadow { p.galley(at + vec2(0.0, 3.0), s, Color32::BLACK); }
    p.galley(at, galley, Color32::WHITE);
}
