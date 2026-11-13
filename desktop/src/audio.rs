//! Sons de acerto e erro, sintetizados como os do site (`src/lib/audio/sfx.ts`): notas "pluck" (ataque de 12 ms e queda
//! exponencial). Acerto: mi5 → lá5 subindo. Erro: lá3 → mi3 descendo, em senoide, bem suave.

use rodio::buffer::SamplesBuffer;
use rodio::{OutputStream, OutputStreamHandle};

const RATE: u32 = 44_100;
const MASTER: f32 = 0.3;

struct Note { freq: f32, start: f32, len: f32, gain: f32, triangle: bool }

fn synth(notes: &[Note]) -> Vec<f32> {
    let total = notes.iter().map(|n| n.start + n.len).fold(0.0, f32::max) + 0.05;
    let mut out = vec![0.0f32; (total * RATE as f32) as usize];
    for n in notes {
        let first = (n.start * RATE as f32) as usize;
        let count = (n.len * RATE as f32) as usize;
        for i in 0..count {
            let t = i as f32 / RATE as f32;
            let phase = (n.freq * t).fract();
            let wave = if n.triangle { 4.0 * (phase - 0.5).abs() - 1.0 } else { (phase * std::f32::consts::TAU).sin() };
            // Envelope exponencial igual ao do Web Audio: 0,0001 → ganho em 12 ms → 0,0001 no fim.
            let env = if t < 0.012 { 0.0001 * (n.gain / 0.0001).powf(t / 0.012) } else { n.gain * (0.0001 / n.gain).powf((t - 0.012) / (n.len - 0.012)) };
            if let Some(slot) = out.get_mut(first + i) { *slot += wave * env * MASTER; }
        }
    }
    out
}

pub struct Sfx { _stream: Option<OutputStream>, handle: Option<OutputStreamHandle>, correct: Vec<f32>, wrong: Vec<f32>, pub enabled: bool }

impl Sfx {
    pub fn new(enabled: bool) -> Self {
        let (stream, handle) = match OutputStream::try_default() { Ok((s, h)) => (Some(s), Some(h)), Err(_) => (None, None) };
        let (e5, a5, a4, e4) = (659.25, 880.0, 440.0, 329.63);
        Self {
            _stream: stream, handle, enabled,
            correct: synth(&[Note { freq: e5, start: 0.0, len: 0.22, gain: 0.5, triangle: true }, Note { freq: a5, start: 0.09, len: 0.3, gain: 0.45, triangle: true }]),
            wrong: synth(&[Note { freq: a4 / 2.0, start: 0.0, len: 0.26, gain: 0.35, triangle: false }, Note { freq: e4 / 2.0, start: 0.11, len: 0.34, gain: 0.32, triangle: false }]),
        }
    }

    pub fn play(&self, correct: bool) {
        if !self.enabled { return; }
        if let Some(handle) = &self.handle {
            let samples = if correct { self.correct.clone() } else { self.wrong.clone() };
            let _ = handle.play_raw(SamplesBuffer::new(1, RATE, samples));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn sons_tem_duracao_e_nao_estouram() {
        let s = synth(&[Note { freq: 659.25, start: 0.0, len: 0.22, gain: 0.5, triangle: true }, Note { freq: 880.0, start: 0.09, len: 0.3, gain: 0.45, triangle: true }]);
        assert!(s.len() as f32 / RATE as f32 > 0.38);
        assert!(s.iter().all(|v| v.abs() <= 1.0));
        assert!(s.iter().any(|v| v.abs() > 0.05));
    }
}
