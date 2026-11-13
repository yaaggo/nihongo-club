//! NihongoClimb Flashcards: app nativo (Rust + egui) com a janelinha de flashcards, sempre por cima e ligada à conta.
//! Sem console no Windows em modo release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod api;
mod app;
mod deck;
mod demo;

use egui::{FontData, FontDefinitions, FontFamily};

/// Endereço do site. `NIHONGO_URL` troca (ex.: `http://localhost:3000` para testar com o servidor local).
pub fn base_url() -> String {
    std::env::var("NIHONGO_URL").ok().filter(|v| !v.trim().is_empty()).unwrap_or_else(|| "https://nihongoclimb.vercel.app".into()).trim_end_matches('/').to_string()
}

/// Fontes do Windows: Segoe UI (texto), Segoe UI Symbol (✓ ✗ ← →), Yu Gothic (japonês) e Georgia (títulos).
fn install_fonts(ctx: &egui::Context) {
    let mut fonts = FontDefinitions::default();
    let dir = std::env::var("WINDIR").map(|w| format!("{w}\\Fonts")).unwrap_or_else(|_| "C:\\Windows\\Fonts".into());
    let mut load = |key: &str, file: &str| -> bool {
        match std::fs::read(format!("{dir}\\{file}")) {
            Ok(bytes) => { fonts.font_data.insert(key.into(), FontData::from_owned(bytes)); true }
            Err(_) => false,
        }
    };
    let have = |ok: bool, key: &str| if ok { Some(key.to_string()) } else { None };
    let segoe = have(load("segoe", "segoeui.ttf"), "segoe");
    let segoe_bold = have(load("segoe-bold", "segoeuib.ttf"), "segoe-bold");
    let symbol = have(load("symbol", "seguisym.ttf"), "symbol");
    let jp = have(load("jp", "YuGothM.ttc"), "jp").or_else(|| have(load("jp", "msgothic.ttc"), "jp"));
    let jp_bold = have(load("jp-bold", "YuGothB.ttc"), "jp-bold");
    let serif = have(load("serif", "georgiab.ttf"), "serif");

    let chain = |first: &[&Option<String>]| -> Vec<String> { first.iter().filter_map(|k| (*k).clone()).collect() };
    let mut proportional = chain(&[&segoe, &symbol, &jp]);
    proportional.extend(fonts.families[&FontFamily::Proportional].clone());
    fonts.families.insert(FontFamily::Proportional, proportional.clone());
    let mut bold = chain(&[&segoe_bold, &symbol, &jp_bold, &jp]);
    bold.extend(proportional.clone());
    fonts.families.insert(FontFamily::Name("bold".into()), bold);
    let mut kana = chain(&[&jp_bold, &jp, &segoe_bold]);
    kana.extend(proportional.clone());
    fonts.families.insert(FontFamily::Name("kana".into()), kana);
    let mut title = chain(&[&serif, &segoe_bold]);
    title.extend(proportional);
    fonts.families.insert(FontFamily::Name("title".into()), title);
    ctx.set_fonts(fonts);
}

fn icon() -> Option<egui::IconData> {
    let img = image::load_from_memory(include_bytes!("../assets/icon64.png")).ok()?.to_rgba8();
    let (width, height) = img.dimensions();
    Some(egui::IconData { rgba: img.into_raw(), width, height })
}

fn main() -> eframe::Result<()> {
    let mut viewport = egui::ViewportBuilder::default()
        .with_title("NihongoClimb Flashcards")
        .with_inner_size([340.0, 420.0])
        .with_min_inner_size([250.0, 120.0])
        .with_decorations(false)
        .with_resizable(true)
        .with_window_level(egui::WindowLevel::AlwaysOnTop);
    if let Some(icon) = icon() { viewport = viewport.with_icon(std::sync::Arc::new(icon)); }
    if let Ok(size) = std::env::var("NIHONGO_SIZE") {
        if let Some((w, h)) = size.split_once('x').and_then(|(w, h)| Some((w.parse::<f32>().ok()?, h.parse::<f32>().ok()?))) { viewport = viewport.with_inner_size([w, h]); }
    }
    let demo = demo::Demo::from_env().is_some();
    let options = eframe::NativeOptions { viewport, persist_window: !demo, ..Default::default() };
    eframe::run_native(if demo { "NihongoClimb Flashcards Demo" } else { "NihongoClimb Flashcards" }, options, Box::new(|cc| {
        install_fonts(&cc.egui_ctx);
        Ok(Box::new(app::App::new(cc)))
    }))
}
