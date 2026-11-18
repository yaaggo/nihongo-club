//! Word roll (designbookmark.com/motion#db-word-roll): a palavra que sai sobe letra por letra e some, a que entra
//! sobe de baixo, também letra por letra, e o espaço ocupado estica até a largura nova numa mola.
//! Cada letra tem uma mola com posição 1 = abaixo da linha, 0 = no lugar, −1 = acima. Voltar (desfazer) rola ao contrário.

use crate::motion::{presets, Spring};
use crate::ui::{bold, fitted, kana, regular};
use egui::{pos2, vec2, Color32, FontId, Painter, Pos2, Rect};

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum RollDir { Up, Down }

/// Fonte da face: kana (japonês grande), negrito (português, a 0,68 do tamanho, como antes) ou texto comum.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum FaceFont { Kana, Bold, Regular }

/// Saída: 22 ms entre letras. Entrada: primeira aos 60 ms, depois 28 ms entre letras (valores da referência).
const OUT_STAGGER: f32 = 0.022;
const IN_DELAY: f32 = 0.06;
const IN_STAGGER: f32 = 0.028;

struct RollWord { text: Vec<char>, font: FaceFont, letters: Vec<Spring>, leaving: bool, start: f32 }

pub struct WordRoll { words: Vec<RollWord>, width: Spring, width_ready: bool, key: Option<u64> }

impl Default for WordRoll { fn default() -> Self { Self::new() } }

impl WordRoll {
    pub fn new() -> Self { Self { words: Vec::new(), width: Spring::new(0.0, presets::ROLL_WIDTH), width_ready: false, key: None } }

    /// Mostra `text` (identificado por `key`). Mesma chave: nada muda. Chave nova: as palavras vivas saem letra por letra
    /// (para cima; para baixo com `RollDir::Down`) e a nova entra do lado oposto. `first` = já aparece no lugar.
    /// Texto vazio: só faz a atual sair. A troca no meio continua de onde as letras estão.
    pub fn show(&mut self, key: u64, text: &str, font: FaceFont, dir: RollDir, delay: f32, first: bool) {
        if self.key == Some(key) { return; }
        self.key = Some(key);
        let (out, start) = match dir { RollDir::Up => (-1.0, 1.0), RollDir::Down => (1.0, -1.0) };
        for w in self.words.iter_mut().filter(|w| !w.leaving) {
            w.leaving = true;
            for (k, l) in w.letters.iter_mut().enumerate() {
                // Letra que ainda nem começou a entrar fica onde está (fora da linha), sem atravessar a palavra nova.
                if (l.x - w.start).abs() < 1e-4 && l.v == 0.0 { l.aim(w.start, 0.0); } else { l.aim(out, k as f32 * OUT_STAGGER); }
            }
        }
        if first { self.words.retain(|w| !w.leaving); self.width_ready = false; }
        if text.is_empty() { return; }
        let text: Vec<char> = text.chars().collect();
        let letters = (0..text.len()).map(|k| {
            let mut l = Spring::new(if first { 0.0 } else { start }, presets::ROLL);
            if !first { l.aim(0.0, delay + IN_DELAY + k as f32 * IN_STAGGER); }
            l
        }).collect();
        self.words.push(RollWord { text, font, letters, leaving: false, start });
    }

    /// Avança as molas; devolve `true` enquanto algo se mexe (o app só pede quadro nesse caso).
    pub fn step(&mut self, dt: f32) -> bool {
        let mut moving = false;
        for w in &mut self.words { for l in &mut w.letters { l.step(dt); moving |= !l.settled(); } }
        // Palavras que terminaram de sair (ou ficaram paradas fora da linha) somem.
        self.words.retain(|w| !(w.leaving && w.letters.iter().all(|l| l.settled() && l.x.abs() > 0.5)));
        self.width.step(dt);
        moving | !self.width.settled()
    }

    fn font(font: FaceFont, size: f32) -> (FontId, &'static str) {
        match font { FaceFont::Kana => (kana(size), "あ"), FaceFont::Bold => (bold(size * 0.68), "x"), FaceFont::Regular => (regular(size), "x") }
    }

    /// Desenha centrado em `center` (centro da tinta na horizontal; altura de "x"/"あ" na vertical, como antes),
    /// encolhendo a fonte se a palavra passar de `max_w`. Cada letra é recortada só em cima e embaixo da linha.
    pub fn paint(&mut self, painter: &Painter, center: Pos2, max_w: f32, size: f32, color: Color32, shadow: bool) {
        // Largura da palavra que entra: o espaço estica até ela.
        if let Some(w) = self.words.iter().rev().find(|w| !w.leaving) {
            let (font, _) = Self::font(w.font, size);
            let g = fitted(painter, &w.text.iter().collect::<String>(), font, max_w, color);
            let ink = if g.mesh_bounds.is_positive() { g.mesh_bounds.width() } else { g.size().x };
            if (self.width.t - ink).abs() > 0.5 || !self.width_ready {
                self.width.aim(ink, 0.0);
                if !self.width_ready { self.width.snap(); self.width_ready = true; }
            }
        }
        let left = center.x - self.width.x / 2.0;
        for w in &self.words {
            let text: String = w.text.iter().collect();
            let (font, reference) = Self::font(w.font, size);
            let galley = fitted(painter, &text, font, max_w, color);
            let font = galley.job.sections.first().map(|s| s.format.font_id.clone()).unwrap_or_else(|| regular(size));
            let ink = if galley.mesh_bounds.is_positive() { galley.mesh_bounds } else { galley.rect };
            let r = painter.layout_no_wrap(reference.to_string(), font.clone(), color);
            let mid_y = if r.mesh_bounds.is_positive() { r.mesh_bounds.center().y } else { ink.center().y };
            let line_h = galley.size().y.max(1.0);
            let origin = pos2(left - ink.left(), center.y - mid_y);
            let clip = Rect::from_min_max(pos2(painter.clip_rect().left(), origin.y - 1.0), pos2(painter.clip_rect().right(), origin.y + line_h + 1.0));
            let clipped = painter.with_clip_rect(painter.clip_rect().intersect(clip));
            let glyphs = galley.rows.first().map(|row| row.glyphs.clone()).unwrap_or_default();
            for (k, (ch, l)) in w.text.iter().zip(&w.letters).enumerate() {
                let a = (1.0 - l.x.abs() * 0.9).clamp(0.0, 1.0);
                if a <= 0.01 { continue; }
                let gx = glyphs.get(k).map_or(0.0, |g| g.pos.x);
                let at = origin + vec2(gx, l.x * 1.05 * line_h);
                if shadow {
                    let s = painter.layout_no_wrap(ch.to_string(), font.clone(), crate::ui::alpha(Color32::BLACK, 0.5 * a));
                    clipped.galley(at + vec2(0.0, 3.0), s, Color32::BLACK);
                }
                let g = painter.layout_no_wrap(ch.to_string(), font.clone(), crate::ui::alpha(color, a));
                clipped.galley(at, g, color);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(r: &mut WordRoll, secs: f32) { for _ in 0..(secs * 60.0).round() as usize { r.step(1.0 / 60.0); } }
    fn live(r: &WordRoll) -> Vec<String> { r.words.iter().map(|w| w.text.iter().collect()).collect() }

    #[test]
    fn troca_faz_a_antiga_sair_e_a_nova_entrar() {
        let mut r = WordRoll::new();
        r.show(1, "ねこ", FaceFont::Kana, RollDir::Up, 0.0, true);
        r.show(2, "gato", FaceFont::Bold, RollDir::Up, 0.0, false);
        assert_eq!(live(&r).len(), 2);
        run(&mut r, 1.5);
        assert_eq!(live(&r), ["gato"]);
        assert!(r.words[0].letters.iter().all(|l| l.x.abs() < 0.001));
    }

    #[test]
    fn mesma_chave_nao_reinicia() {
        let mut r = WordRoll::new();
        r.show(1, "ねこ", FaceFont::Kana, RollDir::Up, 0.0, true);
        r.show(1, "ねこ", FaceFont::Kana, RollDir::Up, 0.0, false);
        assert_eq!(live(&r).len(), 1);
    }

    #[test]
    fn voltar_rola_para_baixo() {
        let mut r = WordRoll::new();
        r.show(1, "gato", FaceFont::Bold, RollDir::Up, 0.0, true);
        r.show(2, "ねこ", FaceFont::Kana, RollDir::Down, 0.0, false);
        assert!(r.words[1].letters.iter().all(|l| l.x == -1.0), "a nova entra de cima");
        run(&mut r, 0.3);
        assert!(r.words[0].letters[0].x > 0.5, "a velha desce");
    }

    #[test]
    fn cascata() {
        let mut r = WordRoll::new();
        r.show(1, "ねこ", FaceFont::Kana, RollDir::Up, 0.0, true);
        r.show(2, "gato", FaceFont::Bold, RollDir::Up, 0.0, false);
        run(&mut r, 0.0834);
        let gato = &r.words[1];
        assert!(gato.letters[0].x < 1.0, "a primeira já começou");
        assert_eq!(gato.letters[3].x, 1.0, "a quarta ainda espera");
    }

    #[test]
    fn troca_no_meio_continua_de_onde_esta() {
        let mut r = WordRoll::new();
        r.show(1, "ねこ", FaceFont::Kana, RollDir::Up, 0.0, true);
        r.show(2, "gato", FaceFont::Bold, RollDir::Up, 0.0, false);
        run(&mut r, 0.1);
        let before: Vec<f32> = r.words[1].letters.iter().map(|l| l.x).collect();
        r.show(3, "inu", FaceFont::Bold, RollDir::Up, 0.0, false);
        r.step(1.0 / 60.0);
        for (l, b) in r.words[1].letters.iter().zip(&before) {
            if *b < 0.999 { assert!(l.x <= *b + 0.02, "letra que já entrou sai para cima, não volta"); }
            else { assert_eq!(l.x, 1.0, "letra que ainda não entrou não atravessa a linha"); }
        }
        run(&mut r, 1.5);
        assert_eq!(live(&r), ["inu"]);
    }

    #[test]
    fn texto_vazio_so_faz_sair() {
        let mut r = WordRoll::new();
        r.show(1, "ねこ · neko", FaceFont::Regular, RollDir::Up, 0.0, true);
        r.show(2, "", FaceFont::Regular, RollDir::Up, 0.0, false);
        run(&mut r, 1.5);
        assert!(live(&r).is_empty());
        assert!(!r.step(1.0 / 60.0), "parado não pede quadros");
    }
}
