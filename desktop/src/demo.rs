//! Modo de demonstração, só no build de desenvolvimento (no release `from_env` sempre devolve `None`).
//! Abre com palavras de exemplo, sem login e sem tocar na conta, aplica um roteiro e salva um print da janela:
//! `NIHONGO_DEMO=reveal NIHONGO_SHOT=saida.png cargo run`.
//! Roteiros: ask, reveal, wrong, typed, typed-wrong, summary, login, compact, mid (no meio da troca).

use crate::deck::{FlashWord, Mode};

pub enum Cmd { Reveal, Type(String), Right, Left, Finish, Compact }

pub struct Demo { pub writing: bool, pub mode: Mode, pub login: bool, script: String, frame: u32, shot: Option<String>, shot_at: u32 }

impl Demo {
    pub fn from_env() -> Option<Self> {
        if !cfg!(debug_assertions) { return None; }
        let script = std::env::var("NIHONGO_DEMO").ok()?;
        let writing = matches!(script.as_str(), "typed" | "typed-wrong" | "ask-writing");
        let mode = if std::env::var("NIHONGO_DEMO_MODE").as_deref() == Ok("pt") { Mode::PtRo } else { Mode::JpPt };
        // "mid" fotografa a ~40% da troca pergunta ⇄ resposta.
        let shot_at = if script == "mid" { 22 } else { 70 };
        Some(Self { writing, mode, login: script == "login", script, frame: 0, shot: std::env::var("NIHONGO_SHOT").ok(), shot_at })
    }

    pub fn step(&mut self, ctx: &egui::Context) -> Vec<Cmd> {
        self.frame += 1;
        ctx.request_repaint();
        let mut cmds = Vec::new();
        if self.frame == 20 {
            match self.script.as_str() {
                "reveal" | "mid" => cmds.push(Cmd::Reveal),
                "wrong" => cmds.push(Cmd::Left),
                "typed" => cmds.push(Cmd::Type("gato".into())),
                "typed-wrong" => cmds.push(Cmd::Type("cachorro".into())),
                "summary" => cmds.push(Cmd::Finish),
                "compact" => cmds.push(Cmd::Compact),
                _ => {}
            }
        }
        if self.script == "summary" && self.frame == 10 { cmds.push(Cmd::Right); }
        if self.frame == self.shot_at && self.shot.is_some() { ctx.send_viewport_cmd(egui::ViewportCommand::Screenshot); }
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
        .map(|(i, (k, r, m))| FlashWord { id: format!("demo-{i}"), kana: (*k).into(), romaji: (*r).into(), meaning: (*m).into(), aliases: vec![], recency: Some(0.0) })
        .collect()
}
