//! NihongoClimb Flashcards: app nativo (Rust + egui) com a janelinha de flashcards, sempre por cima e ligada à conta.
//! Sem console no Windows em modo release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod api;
mod app;
mod audio;
mod deck;
mod demo;
mod motion;
mod roll;
mod kana;
mod keyboard;
mod menu;
mod goo;
mod waker;
mod ui;

use egui::{FontData, FontDefinitions, FontFamily};

/// Endereço do site. `NIHONGO_URL` troca (ex.: `http://localhost:3000` para testar com o servidor local).
pub fn base_url() -> String {
    std::env::var("NIHONGO_URL").ok().filter(|v| !v.trim().is_empty()).unwrap_or_else(|| "https://nihongoclimb.vercel.app".into()).trim_end_matches('/').to_string()
}

/// Pasta de dados do app (`%APPDATA%\NihongoClimb Flashcards`), onde também fica o `crash.log`.
pub fn data_dir() -> std::path::PathBuf {
    let base = std::env::var_os("APPDATA").map(std::path::PathBuf::from).unwrap_or_else(std::env::temp_dir);
    base.join("NihongoClimb Flashcards")
}

/// Japonês na mesma fonte digitada do site (Noto Sans JP, embutida); texto em Segoe UI; títulos em Georgia.
fn install_fonts(ctx: &egui::Context) {
    let mut fonts = FontDefinitions::default();
    fonts.font_data.insert("noto-bold".into(), FontData::from_static(include_bytes!("../assets/NotoSansJP-700.ttf")));
    fonts.font_data.insert("noto".into(), FontData::from_static(include_bytes!("../assets/NotoSansJP-500.ttf")));
    let dir = std::env::var("WINDIR").map(|w| format!("{w}\\Fonts")).unwrap_or_else(|_| "C:\\Windows\\Fonts".into());
    let mut system = |key: &str, file: &str| -> Option<String> {
        std::fs::read(format!("{dir}\\{file}")).ok().map(|bytes| { fonts.font_data.insert(key.into(), FontData::from_owned(bytes)); key.to_string() })
    };
    let segoe = system("segoe", "segoeui.ttf");
    let segoe_semibold = system("segoe-semibold", "seguisb.ttf").or_else(|| system("segoe-semibold", "segoeuib.ttf"));
    let serif = system("serif", "georgiab.ttf");

    let defaults = fonts.families[&FontFamily::Proportional].clone();
    let family = |list: Vec<Option<String>>| -> Vec<String> { let mut v: Vec<String> = list.into_iter().flatten().collect(); v.extend(defaults.clone()); v };
    fonts.families.insert(FontFamily::Proportional, family(vec![segoe.clone(), Some("noto".into())]));
    fonts.families.insert(FontFamily::Name("bold".into()), family(vec![segoe_semibold.clone(), Some("noto-bold".into())]));
    fonts.families.insert(FontFamily::Name("kana".into()), family(vec![Some("noto-bold".into()), segoe_semibold.clone()]));
    fonts.families.insert(FontFamily::Name("title".into()), family(vec![serif, segoe_semibold]));
    ctx.set_fonts(fonts);
}

fn icon() -> Option<egui::IconData> {
    let img = image::load_from_memory(include_bytes!("../assets/icon64.png")).ok()?.to_rgba8();
    let (width, height) = img.dimensions();
    Some(egui::IconData { rgba: img.into_raw(), width, height })
}

/// Se algo quebrar, grava o motivo em `crash.log` (o app em release não tem console).
fn install_crash_log() {
    let default = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let dir = data_dir();
        let _ = std::fs::create_dir_all(&dir);
        let backtrace = std::backtrace::Backtrace::force_capture();
        let text = format!("[{}] {info}\n{backtrace}\n\n", chrono::Utc::now().to_rfc3339());
        use std::io::Write;
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(dir.join("crash.log")) { let _ = f.write_all(text.as_bytes()); }
        default(info);
    }));
}

/// Cantos arredondados nativos do Windows 11 (DWM), com suavização e sombra do sistema; no Windows 10 ficam retos.
/// A janela é opaca: transparência com wgpu no Windows pode deixar os cantos pretos.
fn round_corners(cc: &eframe::CreationContext<'_>) {
    #[cfg(windows)]
    {
        use raw_window_handle::{HasWindowHandle, RawWindowHandle};
        use windows_sys::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_ROUND};
        if let Ok(handle) = cc.window_handle() {
            if let RawWindowHandle::Win32(win) = handle.as_raw() {
                let pref = DWMWCP_ROUND;
                unsafe { DwmSetWindowAttribute(win.hwnd.get() as _, DWMWA_WINDOW_CORNER_PREFERENCE as u32, &pref as *const _ as *const _, std::mem::size_of_val(&pref) as u32); }
            }
        }
    }
    #[cfg(not(windows))]
    let _ = cc;
}

fn main() -> eframe::Result<()> {
    install_crash_log();
    motion::detect_reduced_motion();
    let mut viewport = egui::ViewportBuilder::default()
        .with_title("NihongoClimb Flashcards")
        .with_app_id("NihongoClimbFlashcards")
        .with_inner_size([340.0, 420.0])
        .with_min_inner_size([200.0, 88.0])
        .with_decorations(false)
        .with_resizable(true)
        .with_taskbar(true)
        .with_window_level(egui::WindowLevel::AlwaysOnTop);
    if let Some(icon) = icon() { viewport = viewport.with_icon(std::sync::Arc::new(icon)); }
    if let Ok(size) = std::env::var("NIHONGO_SIZE") {
        if let Some((w, h)) = size.split_once('x').and_then(|(w, h)| Some((w.parse::<f32>().ok()?, h.parse::<f32>().ok()?))) { viewport = viewport.with_inner_size([w, h]); }
    }
    let demo = demo::Demo::from_env().is_some();
    // wgpu (DirectX 12/Vulkan): o OpenGL (glow) caía com "segmentation fault" no driver ao mudar o tamanho da janela várias vezes seguidas.
    let options = eframe::NativeOptions { viewport, persist_window: !demo, renderer: eframe::Renderer::Wgpu, ..Default::default() };
    eframe::run_native(if demo { "NihongoClimb Flashcards Demo" } else { "NihongoClimb Flashcards" }, options, Box::new(|cc| {
        install_fonts(&cc.egui_ctx);
        round_corners(cc);
        goo::init(cc.wgpu_render_state.as_ref());
        ui::install_style(&cc.egui_ctx);
        Ok(Box::new(app::App::new(cc)))
    }))
}
