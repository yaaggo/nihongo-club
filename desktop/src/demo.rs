//! Modo de demonstração, só no build de desenvolvimento (no release `from_env` sempre devolve `None`).
//! Abre com palavras de exemplo, sem login e sem tocar na conta, aplica um roteiro e salva um print da janela:
//! `NIHONGO_DEMO=reveal NIHONGO_SHOT=saida.png cargo run`.
//! Roteiros: ask, reveal, wrong, typed, typed-wrong, summary, login, compact, mid (no meio da troca), modules, mode, menu, shrink, minimize,
//! loading, failed, empty (sem palavras), nomods (módulos sem palavras), typing-pt (romaji virando hiragana), typed-pt e
//! grow (faixa crescendo com mola; NIHONGO_SIZE=340x104), menu-goo (Módulos saindo do menu como gota), menu-sheet (use NIHONGO_SIZE=340x260), missed, missed-empty, missed-train, keyboard, keyboard-fan (leque de か aberto), keyboard-typed (ねこ conferido), keys-press (→ afundada), roll-mid (rolagem no meio; `NIHONGO_ROLL=<0..1>` congela a rolagem nesse ponto de 0,5 s).

use crate::deck::{FlashWord, Mode, Module};

pub enum Cmd { Grow, OpenFromRow(crate::app::Panel), TrainMissed, Fan(usize), Press, Reveal, Type(String), Typing(String), Right, Left, Finish, Open(crate::app::Panel) }

pub struct Demo { pub script_name: String, pub writing: bool, pub mode: Mode, pub login: bool, script: String, frame: u32, shot: Option<String>, shot_at: u32, started: std::time::Instant, shot_sent: bool }

impl Demo {
    pub fn from_env() -> Option<Self> {
        if !cfg!(debug_assertions) { return None; }
        let script = std::env::var("NIHONGO_DEMO").ok()?;
        let writing = matches!(script.as_str(), "typed" | "typed-wrong" | "ask-writing" | "strip-writing" | "typing-pt" | "typed-pt" | "keyboard" | "keyboard-fan" | "keyboard-typed");
        let pt = std::env::var("NIHONGO_DEMO_MODE").as_deref() == Ok("pt") || script.ends_with("-pt") || script.starts_with("keyboard");
        let mode = if pt { Mode::PtRo } else { Mode::JpPt };
        // "mid" fotografa a ~40% da troca pergunta ⇄ resposta.
        let shot_at = match script.as_str() { "menu-goo" => 44, "mid" => 27, "roll-mid" => 40, "keys-press" => 22, "resize" => 150, "strip-menu" => 90, _ => 70 };
        Some(Self { script_name: script.clone(), writing, mode, login: script == "login", script, frame: 0, shot: std::env::var("NIHONGO_SHOT").ok(), shot_at, started: std::time::Instant::now(), shot_sent: false })
    }

    pub fn step(&mut self, ctx: &egui::Context) -> Vec<Cmd> {
        self.frame += 1;
        ctx.request_repaint();
        let mut cmds = Vec::new();
        if self.frame == 20 {
            match self.script.as_str() {
                "reveal" | "mid" | "roll-mid" => cmds.push(Cmd::Reveal),
                "keys-press" => cmds.push(Cmd::Press),
                "wrong" => cmds.push(Cmd::Left),
                "typed" => cmds.push(Cmd::Type("gato".into())),
                "typed-wrong" => cmds.push(Cmd::Type("cachorro".into())),
                "typing-pt" => cmds.push(Cmd::Typing("nek".into())),
                "typed-pt" | "keyboard-typed" => cmds.push(Cmd::Type("neko".into())),
                "keyboard-fan" => { cmds.push(Cmd::Typing("ne".into())); cmds.push(Cmd::Fan(1)); }
                "summary" => cmds.push(Cmd::Finish),
                "modules" => cmds.push(Cmd::Open(crate::app::Panel::Modules)),
                "mode" => cmds.push(Cmd::Open(crate::app::Panel::Mode)),
                "menu" | "menu-sheet" | "menu-goo" => cmds.push(Cmd::Open(crate::app::Panel::Menu)),
                "missed" | "missed-empty" => cmds.push(Cmd::Open(crate::app::Panel::Missed)),
                "missed-train" => cmds.push(Cmd::TrainMissed),
                // Faixa pequena + abrir o menu: a janela precisa crescer e o painel aparecer sem travar nada.
                "strip-menu" => { ctx.send_viewport_cmd(egui::ViewportCommand::InnerSize(egui::vec2(340.0, 420.0))); cmds.push(Cmd::Open(crate::app::Panel::Menu)); }
                _ => {}
            }
        }
        if self.script == "summary" && self.frame == 10 { cmds.push(Cmd::Right); }
        // Faixa → janela inteira com o tamanho animado (use NIHONGO_SIZE=340x104).
        if self.script == "grow" && self.frame == 20 { cmds.push(Cmd::Grow); }
        // Painel Módulos saindo da linha do menu ≡ (a gota): fotografado no meio da passagem.
        if self.script == "menu-goo" && self.frame == 40 { cmds.push(Cmd::OpenFromRow(crate::app::Panel::Modules)); }
        // O Windows reaplica o tamanho padrão na abertura: reaplica NIHONGO_SIZE depois de alguns quadros.
        if self.frame == 6 {
            if let Some((w, h)) = std::env::var("NIHONGO_SIZE").ok().and_then(|v| v.split_once('x').and_then(|(w, h)| Some((w.parse::<f32>().ok()?, h.parse::<f32>().ok()?)))) {
                ctx.send_viewport_cmd(egui::ViewportCommand::InnerSize(egui::vec2(w, h)));
            }
        }
        // Roteiros de robustez: a janela precisa sobreviver a ficar pequena ou minimizada.
        if self.script == "shrink" && self.frame == 20 { ctx.send_viewport_cmd(egui::ViewportCommand::InnerSize(egui::vec2(160.0, 60.0))); }
        // Roteiro de estresse do redimensionamento: muda o tamanho a cada quadro, como um arraste rápido do canto.
        if self.script == "resize" && (10..130).contains(&self.frame) {
            let t = (self.frame - 10) as f32 / 120.0;
            let h = 420.0 - 330.0 * (t * std::f32::consts::PI).sin().abs();
            let w = 340.0 - 120.0 * (t * std::f32::consts::PI * 2.0).sin().abs();
            ctx.send_viewport_cmd(egui::ViewportCommand::InnerSize(egui::vec2(w, h)));
        }
        // Escrita ligada + janela vira faixa: a escrita tem que desligar sozinha; depois cresce e ela religa.
        if self.script == "strip-writing" && self.frame == 20 { ctx.send_viewport_cmd(egui::ViewportCommand::InnerSize(egui::vec2(340.0, 104.0))); }
        if self.script == "strip-writing" && self.frame == 50 { cmds.push(Cmd::Right); }
        if self.script == "minimize" && self.frame == 20 { ctx.send_viewport_cmd(egui::ViewportCommand::Minimized(true)); }
        if self.script == "minimize" && self.frame == 60 { ctx.send_viewport_cmd(egui::ViewportCommand::Minimized(false)); }
        // A foto espera o quadro E o tempo real equivalente a 60 quadros/s: com quadros mais rápidos as molas ainda não assentaram.
        if self.frame >= self.shot_at && !self.shot_sent && self.shot.is_some() && (self.script == "menu-goo" || self.started.elapsed().as_secs_f32() >= self.shot_at as f32 / 60.0) {
            self.shot_sent = true;
            ctx.send_viewport_cmd(egui::ViewportCommand::Screenshot);
        }
        if let Some(path) = self.shot.clone() {
            let image = ctx.input(|i| i.raw.events.iter().find_map(|e| if let egui::Event::Screenshot { image, .. } = e { Some(image.clone()) } else { None }));
            if let Some(img) = image {
                let raw: Vec<u8> = img.pixels.iter().flat_map(|c| c.to_array()).collect();
                if let Some(buf) = image::RgbaImage::from_raw(img.size[0] as u32, img.size[1] as u32, raw) { let _ = buf.save(&path); }
                ctx.send_viewport_cmd(egui::ViewportCommand::Close);
            }
        }
        let _ = Cmd::Right;
        cmds
    }
}

pub fn words() -> Vec<FlashWord> {
    [("ねこ", "neko", "gato"), ("いぬ", "inu", "cachorro"), ("あき", "aki", "outono"), ("さかな", "sakana", "peixe"), ("はな", "hana", "flor"), ("やま", "yama", "montanha")]
        .iter().enumerate()
        .map(|(i, (k, r, m))| FlashWord { id: format!("demo-{i}"), kana: (*k).into(), romaji: (*r).into(), meaning: (*m).into(), aliases: vec![], recency: Some(0.0), module_id: Some(if i < 3 { "vogais".into() } else { "linha-k".into() }) })
        .collect()
}

pub fn modules() -> Vec<Module> {
    vec![
        Module { id: "vogais".into(), title: "Vogais".into(), kana: "あ".into(), words: 3, unlocked: true },
        Module { id: "linha-k".into(), title: "Linha K".into(), kana: "か".into(), words: 3, unlocked: true },
        Module { id: "linha-s".into(), title: "Linha S".into(), kana: "さ".into(), words: 4, unlocked: false },
    ]
}
