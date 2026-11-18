//! Motor de molas: porte do `motion.js` das referências do site (designbookmark.com/motion-src/shared), o mesmo de
//! `src/components/kana-keyboard/springs.ts`. Aceleração `-k (x - alvo) - c v`, integração semi-implícita,
//! quatro subpassos por quadro, passo máximo de 1/30 s. Tudo que se mexe no app passa por aqui.

use std::sync::atomic::{AtomicBool, Ordering};

/// (rigidez, amortecimento), com os mesmos números do `tokens.css` das referências.
pub type Preset = (f32, f32);

#[allow(dead_code)]
pub mod presets {
    use super::Preset;
    /// Algo preso ao ponteiro: sem overshoot, sem atraso.
    pub const FOLLOW: Preset = (900.0, 50.0);
    /// Borda do destaque que vai na frente do movimento.
    pub const LEAD: Preset = (620.0, 36.0);
    /// Borda que fica para trás (é ela que estica o destaque).
    pub const TRAIL: Preset = (190.0, 19.0);
    /// Borda de trás do destaque do menu (Spring dropdown).
    pub const MENU_TRAIL: Preset = (200.0, 20.0);
    /// Pulo de ícone ou número.
    pub const POP: Preset = (520.0, 16.0);
    /// Opacidade e pequenos deslizes.
    pub const FADE: Preset = (420.0, 32.0);
    /// Bolhas do leque saindo (mais dura que a referência, como no teclado do site).
    pub const GOO_OUT: Preset = (520.0, 26.0);
    /// Bolhas voltando.
    pub const GOO_IN: Preset = (520.0, 34.0);
    /// Pousar num valor: um pequeno overshoot.
    pub const SETTLE: Preset = (280.0, 22.0);
    /// Movimentos grandes: folhas, janela.
    pub const SOFT: Preset = (260.0, 24.0);
    /// Cada letra da Word roll.
    pub const ROLL: Preset = (420.0, 26.0);
    /// Largura ocupada pela palavra na Word roll.
    pub const ROLL_WIDTH: Preset = (320.0, 30.0);
    /// Coluna de dígito do placar.
    pub const COUNT: Preset = (320.0, 24.0);
    /// Altura do menu (Spring dropdown).
    pub const MENU_HEIGHT: Preset = (300.0, 23.0);
}

static REDUCED: AtomicBool = AtomicBool::new(false);

/// Animações do Windows desligadas (ou `NIHONGO_REDUCED=1`): as molas pulam direto para o alvo.
pub fn reduced_motion() -> bool {
    #[cfg(test)]
    if TEST_REDUCED.with(|r| r.get()) { return true; }
    REDUCED.load(Ordering::Relaxed)
}

/// Lê a preferência do sistema uma vez, ao abrir.
pub fn detect_reduced_motion() {
    let forced = std::env::var("NIHONGO_REDUCED").is_ok_and(|v| v == "1");
    REDUCED.store(forced || !system_animations(), Ordering::Relaxed);
}

#[cfg(windows)]
fn system_animations() -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::{SystemParametersInfoW, SPI_GETCLIENTAREAANIMATION};
    let mut on: i32 = 1;
    let ok = unsafe { SystemParametersInfoW(SPI_GETCLIENTAREAANIMATION, 0, &mut on as *mut i32 as *mut _, 0) };
    ok == 0 || on != 0
}
#[cfg(not(windows))]
fn system_animations() -> bool { true }

#[derive(Clone, Debug)]
pub struct Spring {
    pub x: f32,
    pub v: f32,
    pub t: f32,
    k: f32,
    c: f32,
    /// Alvo agendado: (segundos que faltam, alvo). Usado nas cascatas (uma letra/linha depois da outra).
    pending: Option<(f32, f32)>,
}

impl Spring {
    pub fn new(x: f32, preset: Preset) -> Self { Self { x, v: 0.0, t: x, k: preset.0, c: preset.1, pending: None } }

    /// Muda o alvo agora (`delay` 0) ou depois de `delay` segundos.
    pub fn aim(&mut self, target: f32, delay: f32) {
        if delay <= 0.0 { self.t = target; self.pending = None; } else { self.pending = Some((delay, target)); }
    }

    /// Troca rigidez e amortecimento sem mexer na posição (bordas do realce trocam de papel conforme a direção).
    pub fn set_preset(&mut self, preset: Preset) { self.k = preset.0; self.c = preset.1; }

    /// Empurrão (tremida, pulo): soma na velocidade.
    pub fn kick(&mut self, velocity: f32) { self.v += velocity; }

    /// Vai direto ao alvo (incluindo o agendado).
    pub fn snap(&mut self) {
        if let Some((_, t)) = self.pending.take() { self.t = t; }
        self.x = self.t;
        self.v = 0.0;
    }

    pub fn step(&mut self, dt: f32) {
        if let Some((left, target)) = self.pending {
            let left = left - dt;
            if left <= 0.0 { self.t = target; self.pending = None; } else { self.pending = Some((left, target)); }
        }
        // Animações desligadas: nada espera (nem as cascatas) — vai direto ao alvo final.
        if reduced_motion() { if let Some((_, t)) = self.pending.take() { self.t = t; } self.x = self.t; self.v = 0.0; return; }
        let h = dt.clamp(0.0, 1.0 / 30.0) / 4.0;
        for _ in 0..4 {
            let a = -self.k * (self.x - self.t) - self.c * self.v;
            self.v += a * h;
            self.x += self.v * h;
        }
        if self.settled() { self.x = self.t; self.v = 0.0; }
    }

    pub fn settled(&self) -> bool { self.pending.is_none() && (self.x - self.t).abs() < 0.001 && self.v.abs() < 0.01 }
}

// Nos testes a chave é por thread: os testes rodam em paralelo e não podem ligar o movimento reduzido uns dos outros.
#[cfg(test)]
thread_local! { static TEST_REDUCED: std::cell::Cell<bool> = const { std::cell::Cell::new(false) }; }
#[cfg(test)]
pub(crate) fn set_reduced_for_test(on: bool) { TEST_REDUCED.with(|r| r.set(on)); }

#[cfg(test)]
mod tests {
    use super::*;

    fn run(s: &mut Spring, secs: f32) { for _ in 0..(secs * 60.0).round() as usize { s.step(1.0 / 60.0); } }

    #[test]
    fn mola_converge() {
        let mut s = Spring::new(0.0, presets::ROLL);
        s.aim(1.0, 0.0);
        run(&mut s, 1.0);
        assert!(s.settled());
        assert!((s.x - 1.0).abs() < 0.001);
    }

    #[test]
    fn atraso_segura_o_alvo() {
        let mut s = Spring::new(0.0, presets::ROLL);
        s.aim(1.0, 0.1);
        for _ in 0..5 { s.step(1.0 / 60.0); }
        assert_eq!(s.x, 0.0);
        assert!(!s.settled());
        run(&mut s, 1.0);
        assert!((s.x - 1.0).abs() < 0.001);
    }

    #[test]
    fn passo_grande_nao_explode() {
        let mut s = Spring::new(0.0, presets::FOLLOW);
        s.aim(1.0, 0.0);
        for _ in 0..10 { s.step(0.5); }
        assert!(s.x.is_finite());
        assert!((s.x - 1.0).abs() < 0.05);
    }

    #[test]
    fn pop_passa_do_alvo() {
        let mut s = Spring::new(0.0, presets::POP);
        s.aim(1.0, 0.0);
        let mut max: f32 = 0.0;
        for _ in 0..60 { s.step(1.0 / 60.0); max = max.max(s.x); }
        assert!(max > 1.02, "max = {max}");
    }

    #[test]
    fn movimento_reduzido_nao_espera_atraso() {
        set_reduced_for_test(true);
        let mut s = Spring::new(0.0, presets::ROLL);
        s.aim(1.0, 0.5);
        s.step(1.0 / 60.0);
        let done = s.settled();
        set_reduced_for_test(false);
        assert_eq!(s.x, 1.0, "cascata não espera com animações desligadas");
        assert!(done);
    }

    #[test]
    fn movimento_reduzido_pula() {
        set_reduced_for_test(true);
        let mut s = Spring::new(0.0, presets::SOFT);
        s.aim(1.0, 0.0);
        s.step(1.0 / 60.0);
        set_reduced_for_test(false);
        assert_eq!(s.x, 1.0);
    }
}
