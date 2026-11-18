//! Despertador de reserva: uma thread que, na hora marcada, pede um quadro ao egui e pede pintura ao Windows (WM_PAINT).
//! O eframe 0.29 às vezes perde o pedido "desenhe daqui a X ms" feito dentro de um quadro: digitando de verdade na janela,
//! 2 de 6 acertos ficavam ~2 s em "Certo!" até a próxima tecla (o avanço vem 0,85 s depois do acerto). Com o despertador,
//! 12 de 12 avançaram em 0,85 s. Só age enquanto há algo marcado; parado, não acorda.

use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::time::Instant;

pub struct Waker { tx: Sender<Instant> }

/// Janela nativa (HWND) como número, para a thread poder pedir pintura ao Windows.
pub fn window_handle(cc: &eframe::CreationContext<'_>) -> isize {
    #[cfg(windows)]
    {
        use raw_window_handle::{HasWindowHandle, RawWindowHandle};
        if let Ok(h) = cc.window_handle() { if let RawWindowHandle::Win32(w) = h.as_raw() { return w.hwnd.get(); } }
    }
    let _ = cc;
    0
}

/// Pede ao Windows para pintar a janela (WM_PAINT). O eframe sempre desenha um quadro ao receber essa mensagem,
/// mesmo quando o agendamento interno dele perdeu o pedido de redesenho.
pub fn invalidate(hwnd: isize) {
    #[cfg(windows)]
    if hwnd != 0 {
        use windows_sys::Win32::Graphics::Gdi::InvalidateRect;
        unsafe { InvalidateRect(hwnd as _, std::ptr::null(), 0); }
    }
    let _ = hwnd;
}

impl Waker {
    pub fn new(on_wake: impl Fn() + Send + 'static) -> Self {
        let (tx, rx) = channel::<Instant>();
        std::thread::spawn(move || {
            let mut next: Option<Instant> = None;
            loop {
                let msg = match next {
                    Some(t) => {
                        let now = Instant::now();
                        if t <= now { next = None; on_wake(); continue; }
                        rx.recv_timeout(t - now)
                    }
                    None => rx.recv().map_err(|_| RecvTimeoutError::Disconnected),
                };
                match msg {
                    Ok(at) => next = Some(next.map_or(at, |n| n.min(at))),
                    Err(RecvTimeoutError::Timeout) => {}
                    Err(RecvTimeoutError::Disconnected) => break,
                }
            }
        });
        Self { tx }
    }

    /// Acorda o app em `at` (o horário mais cedo pendente vale).
    pub fn wake_at(&self, at: Instant) { let _ = self.tx.send(at); }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;
    use std::time::Duration;

    fn counter() -> (Arc<AtomicUsize>, Waker) {
        let n = Arc::new(AtomicUsize::new(0));
        let c = n.clone();
        (n, Waker::new(move || { c.fetch_add(1, Ordering::SeqCst); }))
    }

    #[test]
    fn acorda_na_hora() {
        let (n, w) = counter();
        w.wake_at(Instant::now() + Duration::from_millis(60));
        std::thread::sleep(Duration::from_millis(20));
        assert_eq!(n.load(Ordering::SeqCst), 0, "ainda não");
        std::thread::sleep(Duration::from_millis(120));
        assert_eq!(n.load(Ordering::SeqCst), 1, "acordou uma vez");
    }

    #[test]
    fn o_mais_cedo_vale() {
        let (n, w) = counter();
        w.wake_at(Instant::now() + Duration::from_millis(400));
        w.wake_at(Instant::now() + Duration::from_millis(30));
        std::thread::sleep(Duration::from_millis(120));
        assert!(n.load(Ordering::SeqCst) >= 1, "o pedido mais cedo não esperou o mais tarde");
    }
}
