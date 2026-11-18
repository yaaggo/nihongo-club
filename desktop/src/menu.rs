//! Menus no padrão do menu da foto do site (Spring dropdown, designbookmark.com/motion#db-spring-dropdown):
//! a altura abre numa mola, as linhas caem em cascata (0,05 s + 0,045 s por linha) e o destaque do hover estica
//! entre as linhas (borda da frente 620/36, de trás 200/20). Com a janela baixa, o menu vira uma folha que sobe
//! de dentro do cartão. Setas ↑/↓ andam pelos itens e Enter escolhe.

use crate::motion::{presets, Spring};
use crate::ui::*;
use egui::{pos2, vec2, Color32, CursorIcon, Painter, Pos2, Rect, Response, Sense, Stroke, Ui};

/// Altura da barra da janela (os menus ficam sempre abaixo dela).
const BAR_H: f32 = 34.0;
const ROW_H: f32 = 34.0;
/// Fundo e borda dos menus (também usados pela gota).
pub const MENU_FILL: Color32 = Color32::from_rgba_premultiplied(20, 15, 19, 250);
pub const MENU_STROKE: Color32 = Color32::from_rgba_premultiplied(26, 26, 26, 26);

/// Folha (dentro do cartão) quando a área abaixo da barra não tem altura para o menu.
pub fn use_sheet(window: Rect, wanted_h: f32) -> bool { window.height() - BAR_H - 6.0 < wanted_h + 12.0 }

/// Item desenhado num menu: a resposta do egui e se foi escolhido pelo teclado (Enter no item em foco).
pub struct Item { pub resp: Response, pub activated: bool }
impl Item { pub fn clicked(&self) -> bool { self.resp.clicked() || self.activated } }

#[derive(Default)]
pub struct SpringMenu {
    height: Option<Spring>,
    rows: Vec<Spring>,
    hl: Option<(Spring, Spring, Spring)>,
    focus: Option<usize>,
    items_last: usize,
    content_h: f32,
    open: bool,
    /// O fundo é desenhado por fora (pela gota, junto com outro menu) enquanto um painel sai do outro.
    pub external_bg: bool,
    /// Linha de onde o painel nasce (Módulos, Mais erradas): o painel cresce dela até o tamanho final.
    origin: Option<Rect>,
    grow: Option<Spring>,
}

fn cascade(i: usize) -> Spring { let mut s = Spring::new(0.0, presets::FADE); s.aim(1.0, 0.05 + 0.045 * i as f32); s }

impl SpringMenu {
    fn height(&mut self) -> &mut Spring { self.height.get_or_insert_with(|| Spring::new(0.0, presets::MENU_HEIGHT)) }

    /// Abre: a altura sobe na mola do menu e `rows` linhas caem em cascata (linhas a mais entram na hora em que aparecem).
    /// Próxima abertura nasce de `r` (retângulo da linha clicada).
    pub fn set_origin(&mut self, r: Option<Rect>) { self.origin = r; }
    /// Ainda nascendo da linha de outro menu.
    pub fn transitioning(&self) -> bool { self.origin.is_some() && self.grow.is_some() }

    pub fn open(&mut self, rows: usize) {
        self.open = true;
        self.focus = None;
        self.grow = self.origin.map(|_| { let mut g = Spring::new(0.0, presets::GOO_OUT); g.aim(1.0, 0.0); g });
        let h = self.height();
        h.set_preset(presets::MENU_HEIGHT);
        h.aim(1.0, 0.0);
        self.rows = (0..rows).map(cascade).collect();
    }

    /// Fecha pelo caminho inverso, mais rápido (mola de opacidade, sem cascata).
    pub fn close(&mut self) {
        if !self.open { return; }
        self.open = false;
        self.origin = None;
        self.grow = None;
        let h = self.height();
        h.set_preset(presets::FADE);
        h.aim(0.0, 0.0);
        for r in &mut self.rows { r.aim(0.0, 0.0); }
    }

    pub fn is_open(&self) -> bool { self.open }
    /// Altura que o menu pede: a medida do último desenho, ou `guess` antes da primeira medida.
    pub fn wanted_h(&self, guess: f32) -> f32 { if self.content_h > 1.0 { self.content_h } else { guess } }
    pub fn is_visible(&self) -> bool { self.open || self.height.as_ref().is_some_and(|h| h.x > 0.01) }

    pub fn step(&mut self, dt: f32) -> bool {
        let mut moving = false;
        if let Some(h) = &mut self.height { h.step(dt); moving |= !h.settled(); }
        for r in &mut self.rows { r.step(dt); moving |= !r.settled(); }
        if let Some((a, b, c)) = &mut self.hl { for s in [a, b, c] { s.step(dt); moving |= !s.settled(); } }
        if let Some(g) = &mut self.grow {
            g.step(dt);
            moving |= !g.settled();
            if g.settled() { self.grow = None; self.origin = None; }
        }
        moving
    }

    /// Desenha o menu em `at` com largura `width`, preso a `bounds` (área abaixo da barra). `sheet` = folha que ocupa
    /// `bounds` inteiro e sobe de baixo. `interactive == false` para o menu que está fechando (não pega cliques).
    /// Devolve o que `add` devolveu e o retângulo visível (para o clique fora fechar).
    pub fn show<R>(&mut self, ctx: &egui::Context, id: &str, at: Pos2, width: f32, bounds: Rect, sheet: bool, interactive: bool, add: impl FnOnce(&mut MenuUi) -> R) -> (R, Rect) {
        let prog = self.height.as_ref().map_or(0.0, |h| h.x).max(0.0);
        let panel = if sheet {
            bounds.translate(vec2(0.0, (1.0 - prog.min(1.0)) * bounds.height()))
        } else {
            let width = width.min(bounds.width() - 8.0).max(120.0);
            let x = at.x.clamp(bounds.left(), (bounds.right() - width).max(bounds.left()));
            let y = at.y.max(bounds.top());
            let full = if self.content_h > 1.0 { self.content_h } else { self.rows.len().max(1) as f32 * ROW_H + 12.0 };
            match (self.origin, &self.grow) {
                // Nascendo da linha: o retângulo vai da linha até o tamanho final na mola da gota.
                (Some(o), Some(g)) => {
                    let end = Rect::from_min_size(pos2(x, y), vec2(width, full.min(bounds.bottom() - y).max(0.0)));
                    let t = g.x.max(0.0);
                    Rect::from_min_max(o.min.lerp(end.min, t), o.max.lerp(end.max, t)).intersect(bounds)
                }
                _ => Rect::from_min_size(pos2(x, y), vec2(width, (full * prog).min(bounds.bottom() - y).max(0.0))),
            }
        };
        let external_bg = self.external_bg;
        // Lista suspensa mais alta que o espaço: o conteúdo rola (nada fica escondido embaixo).
        let room = (bounds.bottom() - at.y.max(bounds.top()) - 12.0).max(24.0);
        let scroll = sheet || self.content_h > room + 12.5;
        let (enter, up, down) = if interactive && self.open {
            ctx.input(|i| (i.key_pressed(egui::Key::Enter), i.key_pressed(egui::Key::ArrowUp), i.key_pressed(egui::Key::ArrowDown)))
        } else { (false, false, false) };
        let n = self.items_last;
        if n > 0 {
            if down { self.focus = Some(self.focus.map_or(0, |f| (f + 1) % n)); }
            if up { self.focus = Some(self.focus.map_or(n - 1, |f| (f + n - 1) % n)); }
        }
        let focus = self.focus;
        let open = self.open;
        let rows = &mut self.rows;
        let mut hovered = None;
        let mut rects: Vec<Rect> = Vec::new();
        let mut content_h = self.content_h;
        let inner_r = egui::Area::new(egui::Id::new(id)).order(egui::Order::Foreground).fixed_pos(panel.min).interactable(interactive).show(ctx, |ui| {
            let painter = ui.painter().clone().with_clip_rect(bounds.expand(2.0));
            if !external_bg {
                let shadow = egui::epaint::Shadow { offset: vec2(0.0, 10.0), blur: 28.0, spread: 0.0, color: Color32::from_black_alpha((140.0 * prog.min(1.0)) as u8) };
                painter.add(shadow.as_shape(panel, 14.0));
                painter.rect_filled(panel, 14.0_f32, MENU_FILL);
                painter.rect_stroke(panel, 14.0_f32, Stroke::new(1.0_f32, MENU_STROKE));
            }
            let hl_idx = painter.add(egui::Shape::Noop);
            let inner = Rect::from_min_size(panel.min + vec2(6.0, 6.0), vec2(panel.width() - 12.0, if sheet { panel.height() - 12.0 } else { 4000.0 }));
            let mut child = ui.new_child(egui::UiBuilder::new().max_rect(inner).layout(egui::Layout::top_down(egui::Align::Min)));
            child.set_clip_rect(panel.shrink(1.0).intersect(bounds));
            // Folha: o conteúdo rola se não couber na altura da janela.
            let run = |ui: &mut Ui| {
                let mut mu = MenuUi { ui, rows, index: 0, focusable: 0, hovered: None, focus, enter, open, rects: Vec::new() };
                let r = add(&mut mu);
                hovered = mu.hovered;
                rects = mu.rects;
                r
            };
            let max_h = if sheet { inner.height() } else { room };
            let r = if scroll { egui::ScrollArea::vertical().id_salt(id).max_height(max_h).auto_shrink([false, true]).show(&mut child, |ui| run(ui)).inner } else { run(&mut child) };
            content_h = child.min_rect().height() + 12.0;
            ui.expand_to_include_rect(panel);
            (r, hl_idx, painter, inner.left(), inner.right())
        }).inner;
        let (r, hl_idx, painter, left, right) = inner_r;
        self.content_h = content_h;
        self.items_last = rects.len();
        if let Some(h) = hovered { self.focus = Some(h); }
        // Destaque que estica até o item em foco (a borda da frente vai rápido, a de trás atrasa).
        let target = self.focus.and_then(|f| rects.get(f).copied()).filter(|_| interactive && self.open);
        let hl = self.hl.get_or_insert_with(|| (Spring::new(0.0, presets::LEAD), Spring::new(0.0, presets::LEAD), Spring::new(0.0, presets::FADE)));
        if let Some(t) = target {
            if hl.2.x < 0.02 { hl.0.aim(t.top(), 0.0); hl.0.snap(); hl.1.aim(t.bottom(), 0.0); hl.1.snap(); }
            let going_down = t.center().y > (hl.0.x + hl.1.x) / 2.0;
            hl.0.set_preset(if going_down { presets::MENU_TRAIL } else { presets::LEAD });
            hl.1.set_preset(if going_down { presets::LEAD } else { presets::MENU_TRAIL });
            hl.0.aim(t.top(), 0.0); hl.1.aim(t.bottom(), 0.0); hl.2.aim(1.0, 0.0);
        } else { hl.2.aim(0.0, 0.0); }
        let a = hl.2.x.clamp(0.0, 1.0);
        if a > 0.01 {
            let hr = Rect::from_min_max(pos2(left, hl.0.x), pos2(right, hl.1.x)).intersect(panel.shrink(2.0));
            painter.set(hl_idx, egui::epaint::RectShape::filled(hr, 9.0, alpha(RED, 0.12 * a)));
        }
        (r, panel)
    }
}

/// Construtor do conteúdo de um menu: itens com cascata, hover e foco pelo teclado.
pub struct MenuUi<'a> {
    pub ui: &'a mut Ui,
    rows: &'a mut Vec<Spring>,
    index: usize,
    focusable: usize,
    hovered: Option<usize>,
    focus: Option<usize>,
    enter: bool,
    open: bool,
    rects: Vec<Rect>,
}

impl MenuUi<'_> {
    /// Progresso (0..1) da cascata da próxima peça; cria a mola se for uma peça nova.
    fn appear(&mut self) -> f32 {
        let i = self.index;
        self.index += 1;
        while self.rows.len() <= i { let n = self.rows.len(); self.rows.push(if self.open { cascade(n) } else { Spring::new(0.0, presets::FADE) }); }
        self.rows[i].x.clamp(0.0, 1.0)
    }

    /// Peça de altura `h`. `clickable` = recebe clique, hover e foco do teclado. `paint` recebe o retângulo já deslocado
    /// pela cascata e a opacidade (0..1) para multiplicar nas cores.
    pub fn item(&mut self, h: f32, clickable: bool, paint: impl FnOnce(&Painter, Rect, f32)) -> Item {
        let a = self.appear();
        let w = self.ui.available_width();
        let (rect, mut resp) = self.ui.allocate_exact_size(vec2(w, h), if clickable { Sense::click() } else { Sense::hover() });
        let mut activated = false;
        if clickable {
            resp = resp.on_hover_cursor(CursorIcon::PointingHand);
            let k = self.focusable;
            self.focusable += 1;
            if resp.hovered() { self.hovered = Some(k); }
            activated = self.enter && self.focus == Some(k);
            self.rects.push(rect);
        }
        paint(self.ui.painter(), rect.translate(vec2(0.0, -6.0 * (1.0 - a))), a);
        Item { resp, activated }
    }

    /// Linha padrão: ícone, título e detalhe à direita.
    pub fn row(&mut self, title: &str, detail: &str, icon: impl FnOnce(&Painter, Pos2, Color32)) -> Item {
        let (title, detail) = (title.to_string(), detail.to_string());
        self.item(ROW_H, true, move |p, r, a| {
            icon(p, pos2(r.left() + 18.0, r.center().y), alpha(RED_SOFT, a));
            p.text(pos2(r.left() + 36.0, r.center().y), egui::Align2::LEFT_CENTER, title, regular(13.0), alpha(FG, a));
            if !detail.is_empty() { p.text(pos2(r.right() - 10.0, r.center().y), egui::Align2::RIGHT_CENTER, detail, regular(12.0), alpha(MUTED, a)); }
        })
    }

    /// Lista rolável dentro do menu (as peças de dentro continuam com cascata, hover e foco).
    pub fn scroll(&mut self, max_h: f32, f: impl FnOnce(&mut MenuUi)) {
        let mut rows = std::mem::take(self.rows);
        let (index, focusable, focus, enter, open) = (self.index, self.focusable, self.focus, self.enter, self.open);
        let mut out = None;
        egui::ScrollArea::vertical().max_height(max_h).auto_shrink([false, true]).show(self.ui, |ui| {
            let mut mu = MenuUi { ui, rows: &mut rows, index, focusable, hovered: None, focus, enter, open, rects: Vec::new() };
            f(&mut mu);
            out = Some((mu.index, mu.focusable, mu.hovered, mu.rects));
        });
        *self.rows = rows;
        if let Some((i, k, h, r)) = out { self.index = i; self.focusable = k; if h.is_some() { self.hovered = h; } self.rects.extend(r); }
    }

    /// Texto sem clique (título do painel, aviso).
    pub fn label(&mut self, text: &str, font: egui::FontId, color: Color32, h: f32) {
        let text = text.to_string();
        self.item(h, false, move |p, r, a| {
            let g = fitted(p, &text, font, r.width() - 16.0, alpha(color, a));
            p.galley(pos2(r.left() + 8.0, r.center().y - g.size().y / 2.0), g, color);
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn run(m: &mut SpringMenu, secs: f32) { for _ in 0..(secs * 60.0).round() as usize { m.step(1.0 / 60.0); } }

    #[test]
    fn cascata_em_ordem() {
        let mut m = SpringMenu::default();
        m.open(4);
        run(&mut m, 0.1);
        assert!(m.rows[0].x > m.rows[3].x, "a primeira linha cai antes da quarta");
        run(&mut m, 1.0);
        assert!(m.rows.iter().all(|r| (r.x - 1.0).abs() < 0.001));
    }

    #[test]
    fn folha_quando_nao_cabe() {
        assert!(use_sheet(Rect::from_min_size(pos2(0.0, 0.0), vec2(340.0, 260.0)), 240.0));
        assert!(!use_sheet(Rect::from_min_size(pos2(0.0, 0.0), vec2(340.0, 420.0)), 240.0));
    }

    #[test]
    fn altura_medida_decide_a_folha() {
        // "Mais erradas" com 8 palavras mede ~415 px: na janela padrão (420) não cabe como lista suspensa.
        let mut m = SpringMenu::default();
        assert_eq!(m.wanted_h(320.0), 320.0, "sem medida, vale o palpite");
        m.content_h = 415.0;
        assert!(use_sheet(Rect::from_min_size(pos2(0.0, 0.0), vec2(340.0, 420.0)), m.wanted_h(320.0)));
    }

    #[test]
    fn fechar_esconde() {
        let mut m = SpringMenu::default();
        m.open(3);
        run(&mut m, 0.5);
        assert!(m.is_visible());
        m.close();
        assert!(m.is_visible(), "fecha com animação");
        run(&mut m, 0.8);
        assert!(!m.is_visible());
        assert!(!m.step(1.0 / 60.0), "fechado não pede quadros");
    }
}
