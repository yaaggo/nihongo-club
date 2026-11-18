//! Lógica do baralho, igual à do site (`src/lib/flashcards/deck.ts` e `srs.ts`):
//! peso de sorteio por erro/atraso/recência, rodada com todas as palavras, modo "os dois" em duas passagens,
//! reinserção da palavra errada 3 a 5 cartas depois e a mesma tolerância de digitação.

use chrono::{DateTime, Utc};
use rand::Rng;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use unicode_normalization::UnicodeNormalization;

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FlashWord {
    pub id: String,
    pub kana: String,
    pub romaji: String,
    pub meaning: String,
    #[serde(default)]
    pub aliases: Vec<String>,
    #[serde(default)]
    pub recency: Option<f64>,
    /// Módulo de onde a palavra vem (seletor de módulos).
    #[serde(default)]
    pub module_id: Option<String>,
}

/// Módulo com palavras, como o site manda (`lib/flashcards/modules.ts`): bloqueado até a pessoa chegar à prática com ajuda.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Module { pub id: String, pub title: String, pub kana: String, #[serde(default)] pub words: u32, #[serde(default)] pub unlocked: bool }

/// Nada marcado = todas as palavras; senão, só as dos módulos marcados.
pub fn filter_by_modules(words: &[FlashWord], selected: &[String]) -> Vec<FlashWord> {
    if selected.is_empty() { return words.to_vec(); }
    words.iter().filter(|w| w.module_id.as_ref().is_some_and(|m| selected.contains(m))).cloned().collect()
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WordStat {
    #[serde(default)] pub seen: u32,
    #[serde(default)] pub correct: u32,
    #[serde(default)] pub wrong: u32,
    #[serde(default)] pub streak: u32,
    #[serde(default)] pub box_: u8,
    #[serde(default)] pub due_at: Option<String>,
    #[serde(default)] pub last_seen_at: Option<String>,
    #[serde(default)] pub last_wrong_at: Option<String>,
}

/// O JSON do site usa `box`, palavra reservada em Rust.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawStat {
    #[serde(default)] seen: u32,
    #[serde(default)] correct: u32,
    #[serde(default)] wrong: u32,
    #[serde(default)] streak: u32,
    #[serde(default, rename = "box")] box_: u8,
    #[serde(default)] due_at: Option<String>,
    #[serde(default)] last_seen_at: Option<String>,
    #[serde(default)] last_wrong_at: Option<String>,
}

pub fn parse_stats(value: &serde_json::Value) -> HashMap<String, WordStat> {
    let mut out = HashMap::new();
    if let Some(map) = value.as_object() {
        for (id, raw) in map {
            if let Ok(r) = serde_json::from_value::<RawStat>(raw.clone()) {
                out.insert(id.clone(), WordStat { seen: r.seen, correct: r.correct, wrong: r.wrong, streak: r.streak, box_: r.box_.min(MAX_BOX), due_at: r.due_at, last_seen_at: r.last_seen_at, last_wrong_at: r.last_wrong_at });
            }
        }
    }
    out
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Direction { JpPt, PtRo }
impl Direction {
    pub fn api(self) -> &'static str { match self { Direction::JpPt => "jp-pt", Direction::PtRo => "pt-ro" } }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Mode { JpPt, PtRo, Both }
impl Mode {
    pub fn label(self) -> &'static str { match self { Mode::JpPt => "日 → PT", Mode::PtRo => "PT → あ", Mode::Both => "日 ⇄ PT" } }
    pub fn name(self) -> &'static str { match self { Mode::JpPt => "Japonês → Português", Mode::PtRo => "Português → Romaji", Mode::Both => "Os dois" } }
    pub fn next(self) -> Mode { match self { Mode::JpPt => Mode::PtRo, Mode::PtRo => Mode::Both, Mode::Both => Mode::JpPt } }
}

const DAY_MS: f64 = 86_400_000.0;
const MINUTE_MS: i64 = 60_000;
pub const MAX_BOX: u8 = 5;
const BOX_DELAYS_MS: [i64; 6] = [10 * MINUTE_MS, 1440 * MINUTE_MS, 3 * 1440 * MINUTE_MS, 7 * 1440 * MINUTE_MS, 14 * 1440 * MINUTE_MS, 30 * 1440 * MINUTE_MS];
pub const RECENCY_BOOST: f64 = 1.5;

fn parse_ms(text: &Option<String>) -> Option<f64> {
    text.as_deref().and_then(|t| DateTime::parse_from_rfc3339(t).ok()).map(|d| d.timestamp_millis() as f64)
}
pub fn now_ms() -> f64 { Utc::now().timestamp_millis() as f64 }

/// Peso de sorteio: sobe com a taxa de erro, erro recente, revisão vencida e tempo sem treinar; nunca zero.
pub fn priority(stat: Option<&WordStat>, now: f64) -> f64 {
    let Some(s) = stat.filter(|s| s.seen > 0) else { return 4.0 };
    let error_rate = s.wrong as f64 / (s.seen.max(1) as f64);
    let due = parse_ms(&s.due_at).unwrap_or(now);
    let overdue_days = ((now - due) / DAY_MS).max(0.0);
    let idle_days = parse_ms(&s.last_seen_at).map(|t| ((now - t) / DAY_MS).max(0.0)).unwrap_or(7.0);
    let recent_mistake = match parse_ms(&s.last_wrong_at) { Some(t) if now - t < DAY_MS => 1.5, _ => 0.0 };
    let weight = 1.0 + 4.0 * error_rate + recent_mistake
        + if due <= now { 1.5 + (overdue_days * 0.5).min(3.0) } else { 0.0 }
        + (idle_days / 7.0).min(2.0)
        - if s.box_ >= 4 && due > now { 0.5 } else { 0.0 };
    weight.max(0.25)
}

/// Uma rodada = todas as palavras uma vez, em ordem aleatória ponderada (sorteio de Efraimidis–Spirakis).
pub fn build_round(words: &[FlashWord], stats: &HashMap<String, WordStat>, now: f64, rng: &mut impl Rng, avoid_first: Option<&str>) -> Vec<usize> {
    let mut keyed: Vec<(usize, f64)> = words.iter().enumerate().map(|(i, w)| {
        let weight = priority(stats.get(&w.id), now) * (1.0 + RECENCY_BOOST * w.recency.unwrap_or(0.0));
        (i, rng.gen::<f64>().max(1e-12).powf(1.0 / weight))
    }).collect();
    keyed.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
    let mut round: Vec<usize> = keyed.into_iter().map(|(i, _)| i).collect();
    if let Some(id) = avoid_first {
        if round.len() > 1 && words[round[0]].id == id { round.swap(0, 1); }
    }
    round
}

/// Modo "os dois": duas passagens (uma em cada direção) intercaladas, sem a mesma palavra em cartas coladas.
pub fn build_both_round(words: &[FlashWord], stats: &HashMap<String, WordStat>, now: f64, rng: &mut impl Rng, avoid_first: Option<&str>) -> Vec<(usize, Direction)> {
    let first = if rng.gen::<f64>() < 0.5 { Direction::JpPt } else { Direction::PtRo };
    let other = if first == Direction::JpPt { Direction::PtRo } else { Direction::JpPt };
    let a = build_round(words, stats, now, rng, avoid_first);
    let mut b = build_round(words, stats, now, rng, None);
    let n = words.len();
    let clash = |i: usize, w: usize, a: &Vec<usize>| words[w].id == words[a[i]].id || (i + 1 < n && words[w].id == words[a[i + 1]].id);
    for i in 0..n {
        if !clash(i, b[i], &a) { continue; }
        if let Some(j) = (0..n).find(|&j| j != i && !clash(i, b[j], &a) && !clash(j, b[i], &a)) { b.swap(i, j); }
    }
    let mut out = Vec::with_capacity(n * 2);
    for i in 0..n { out.push((a[i], first)); out.push((b[i], other)); }
    out
}

/// A palavra errada volta 3 a 5 cartas depois (ou no fim, se faltarem poucas).
pub fn reinsert_offset(remaining: usize, rng: &mut impl Rng) -> usize { remaining.min(3 + rng.gen_range(0..3)) }

/// Mesma tolerância dos exercícios: sem acentos, maiúsculas nem pontuação.
pub fn normalize(input: &str) -> String {
    let stripped: String = input.nfd().filter(|c| !('\u{0300}'..='\u{036f}').contains(c)).collect::<String>().to_lowercase();
    let cleaned: String = stripped.chars().filter(|c| !".,!?;:'\"()".contains(*c)).collect();
    cleaned.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn romaji_variants(romaji: &str) -> Vec<String> {
    let mut out = vec![romaji.to_string()];
    let swap = |text: &str, from: &str, to: &str| -> String {
        let mut result = String::new();
        let chars: Vec<char> = text.chars().collect();
        let f: Vec<char> = from.chars().collect();
        let mut i = 0;
        while i < chars.len() {
            if chars[i..].starts_with(&f) && matches!(chars.get(i + f.len()), Some('a' | 'u' | 'o')) { result.push_str(to); i += f.len(); } else { result.push(chars[i]); i += 1; }
        }
        result
    };
    for (sh, ch, j) in [("sy", "ty", "zy"), ("sy", "cy", "jy"), ("sy", "ty", "jy")] {
        let v = swap(&swap(&swap(romaji, "sh", sh), "ch", ch), "j", j);
        if !out.contains(&v) { out.push(v); }
    }
    out
}

/// Sílabas de romaji → hiragana, iguais às de `src/lib/exercises/romaji-input.ts` (Hepburn e grafias de teclado).
const KANA_TABLE: &[(&str, &str)] = &[
    ("a", "あ"), ("i", "い"), ("u", "う"), ("e", "え"), ("o", "お"),
    ("ka", "か"), ("ki", "き"), ("ku", "く"), ("ke", "け"), ("ko", "こ"), ("ga", "が"), ("gi", "ぎ"), ("gu", "ぐ"), ("ge", "げ"), ("go", "ご"),
    ("sa", "さ"), ("shi", "し"), ("si", "し"), ("su", "す"), ("se", "せ"), ("so", "そ"), ("za", "ざ"), ("ji", "じ"), ("zi", "じ"), ("zu", "ず"), ("ze", "ぜ"), ("zo", "ぞ"),
    ("ta", "た"), ("chi", "ち"), ("ti", "ち"), ("tsu", "つ"), ("tu", "つ"), ("te", "て"), ("to", "と"), ("da", "だ"), ("di", "ぢ"), ("du", "づ"), ("de", "で"), ("do", "ど"),
    ("na", "な"), ("ni", "に"), ("nu", "ぬ"), ("ne", "ね"), ("no", "の"),
    ("ha", "は"), ("hi", "ひ"), ("fu", "ふ"), ("hu", "ふ"), ("he", "へ"), ("ho", "ほ"), ("ba", "ば"), ("bi", "び"), ("bu", "ぶ"), ("be", "べ"), ("bo", "ぼ"), ("pa", "ぱ"), ("pi", "ぴ"), ("pu", "ぷ"), ("pe", "ぺ"), ("po", "ぽ"),
    ("ma", "ま"), ("mi", "み"), ("mu", "む"), ("me", "め"), ("mo", "も"), ("ya", "や"), ("yu", "ゆ"), ("yo", "よ"),
    ("ra", "ら"), ("ri", "り"), ("ru", "る"), ("re", "れ"), ("ro", "ろ"), ("wa", "わ"), ("wo", "を"),
    ("kya", "きゃ"), ("kyu", "きゅ"), ("kyo", "きょ"), ("gya", "ぎゃ"), ("gyu", "ぎゅ"), ("gyo", "ぎょ"),
    ("sha", "しゃ"), ("shu", "しゅ"), ("sho", "しょ"), ("sya", "しゃ"), ("syu", "しゅ"), ("syo", "しょ"),
    ("ja", "じゃ"), ("ju", "じゅ"), ("jo", "じょ"), ("jya", "じゃ"), ("jyu", "じゅ"), ("jyo", "じょ"), ("zya", "じゃ"), ("zyu", "じゅ"), ("zyo", "じょ"),
    ("cha", "ちゃ"), ("chu", "ちゅ"), ("cho", "ちょ"), ("tya", "ちゃ"), ("tyu", "ちゅ"), ("tyo", "ちょ"), ("cya", "ちゃ"), ("cyu", "ちゅ"), ("cyo", "ちょ"),
    ("nya", "にゃ"), ("nyu", "にゅ"), ("nyo", "にょ"), ("hya", "ひゃ"), ("hyu", "ひゅ"), ("hyo", "ひょ"), ("bya", "びゃ"), ("byu", "びゅ"), ("byo", "びょ"), ("pya", "ぴゃ"), ("pyu", "ぴゅ"), ("pyo", "ぴょ"),
    ("mya", "みゃ"), ("myu", "みゅ"), ("myo", "みょ"), ("rya", "りゃ"), ("ryu", "りゅ"), ("ryo", "りょ"),
];

/// Porta fiel de `convert` (`romaji-input.ts`): o que está completo vira hiragana; o resto fica em letras.
/// `last` = ao enviar: um "n" sobrando no fim também vira ん.
fn convert_kana(input: &str, last: bool) -> String {
    let original: Vec<char> = input.chars().collect();
    let text: Vec<char> = original.iter().map(|c| c.to_ascii_lowercase()).collect();
    let latin = |c: char| c.is_ascii_alphabetic() || c == '\'';
    let vowel = |c: char| "aiueo".contains(c);
    let mut out = String::new();
    let mut i = 0;
    while i < text.len() {
        let c = text[i];
        if !latin(c) { out.push(original[i]); i += 1; continue; }
        if c == '\'' { i += 1; continue; }
        let next = text.get(i + 1).copied();
        // ん: "nn", "n'" ou "n" antes de consoante que não seja y.
        if c == 'n' { if let Some(nx) = next { if !vowel(nx) && nx != 'y' {
            let after = text.get(i + 2).copied();
            let double = (nx == 'n' && !after.is_some_and(|a| vowel(a) || a == 'y')) || nx == '\'';
            out.push('ん'); i += if double { 2 } else { 1 }; continue;
        } } }
        // っ: consoante dobrada (kk, ss, tt…) e "tch".
        if next == Some(c) && !vowel(c) && c != 'n' { out.push('っ'); i += 1; continue; }
        if c == 't' && text[i..].starts_with(&['t', 'c', 'h']) { out.push('っ'); i += 1; continue; }
        let mut matched = None;
        for len in (1..=3.min(text.len() - i)).rev() {
            let piece: String = text[i..i + len].iter().collect();
            if piece.chars().all(latin) { if let Some((_, kana)) = KANA_TABLE.iter().find(|(r, _)| *r == piece) { matched = Some((*kana, len)); break; } }
        }
        if let Some((kana, len)) = matched { out.push_str(kana); i += len; continue; }
        if last && c == 'n' && next.is_none() { out.push('ん'); i += 1; continue; }
        out.push(original[i]); i += 1;
    }
    out
}

/// Conversão ao vivo no campo (Português → romaji), como no site.
pub fn romaji_to_kana(input: &str) -> String { convert_kana(input, false) }
/// Ao enviar a resposta: igual à ao vivo, mas um "n" sobrando no fim também vira ん (igual ao servidor).
pub fn finalize_kana(input: &str) -> String { convert_kana(input, true) }

/// Mesma conferência do servidor (`gradeFlashcardReview`): em Português → romaji vale o hiragana final ou o romaji.
pub fn is_correct(word: &FlashWord, dir: Direction, value: &str) -> bool {
    let given = normalize(value);
    if given.is_empty() { return false; }
    match dir {
        Direction::JpPt => std::iter::once(&word.meaning).chain(word.aliases.iter()).any(|a| normalize(a) == given),
        Direction::PtRo => finalize_kana(value).trim() == word.kana || romaji_variants(&word.romaji).iter().any(|a| normalize(a) == given),
    }
}

/// Mesma regra do banco: acertar sobe uma caixa, errar desce duas.
pub fn next_stat(previous: Option<&WordStat>, correct: bool, now: f64) -> WordStat {
    let b = previous.cloned().unwrap_or_default();
    let box_ = if correct { (b.box_ + 1).min(MAX_BOX) } else { b.box_.saturating_sub(2) };
    let iso = |ms: f64| DateTime::<Utc>::from_timestamp_millis(ms as i64).map(|d| d.to_rfc3339());
    WordStat {
        seen: b.seen + 1, correct: b.correct + correct as u32, wrong: b.wrong + (!correct) as u32,
        streak: if correct { b.streak + 1 } else { 0 }, box_,
        due_at: iso(now + BOX_DELAYS_MS[box_ as usize] as f64), last_seen_at: iso(now),
        last_wrong_at: if correct { b.last_wrong_at } else { iso(now) },
    }
}

/// Palavra entre as mais erradas (índice em `words`).
#[derive(Clone, Debug, PartialEq)]
pub struct Missed { pub word: usize, pub wrong: u32, pub seen: u32, pub rate: f32 }

/// Palavras com ao menos um erro, da que mais erra para a que menos erra.
/// Ordem: taxa suavizada `(erros + 1) / (vistas + 2)`, depois número de erros, depois o erro mais recente.
pub fn missed_ranking(words: &[FlashWord], stats: &HashMap<String, WordStat>) -> Vec<Missed> {
    let mut list: Vec<(Missed, f32, f64)> = words.iter().enumerate().filter_map(|(i, w)| {
        let s = stats.get(&w.id).filter(|s| s.wrong >= 1)?;
        let seen = s.seen.max(s.wrong);
        let score = (s.wrong + 1) as f32 / (seen + 2) as f32;
        Some((Missed { word: i, wrong: s.wrong, seen, rate: s.wrong as f32 / seen as f32 }, score, parse_ms(&s.last_wrong_at).unwrap_or(0.0)))
    }).collect();
    list.sort_by(|a, b| b.1.total_cmp(&a.1).then(b.0.wrong.cmp(&a.0.wrong)).then(b.2.total_cmp(&a.2)));
    list.into_iter().map(|(m, _, _)| m).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use rand::{rngs::StdRng, SeedableRng};

    fn word(id: &str, kana: &str, romaji: &str, meaning: &str) -> FlashWord {
        FlashWord { id: id.into(), kana: kana.into(), romaji: romaji.into(), meaning: meaning.into(), aliases: vec!["o amor".into()], recency: None, module_id: Some("m1".into()) }
    }

    #[test]
    fn digitacao_tolerante() {
        let w = word("w", "あい", "ai", "Amor");
        assert!(is_correct(&w, Direction::JpPt, "  AMÓR! "));
        assert!(is_correct(&w, Direction::JpPt, "o amor"));
        assert!(!is_correct(&w, Direction::JpPt, ""));
        assert!(is_correct(&w, Direction::PtRo, "AI"));
        assert!(is_correct(&w, Direction::PtRo, "あい"));
        let s = word("s", "しゃしん", "shashin", "foto");
        assert!(is_correct(&s, Direction::PtRo, "syasin") || is_correct(&s, Direction::PtRo, "syashin"));
    }

    /// Mesmos casos de `src/lib/exercises/__tests__/romaji-input.test.ts`.
    #[test]
    fn romaji_vira_hiragana_igual_ao_site() {
        for (input, kana) in [
            ("a", "あ"), ("ai", "あい"), ("kioku", "きおく"), ("keiko", "けいこ"), ("shi", "し"), ("si", "し"), ("tsu", "つ"), ("fu", "ふ"),
            ("kyou", "きょう"), ("sha", "しゃ"), ("sya", "しゃ"), ("cha", "ちゃ"), ("ja", "じゃ"), ("nyuu", "にゅう"), ("ookii", "おおきい"),
            ("kitte", "きって"), ("matcha", "まっちゃ"), ("kanji", "かんじ"), ("konnichiwa", "こんにちわ"), ("kinnen", "きんねん"), ("kon'ya", "こんや"), ("nna", "んな"), ("wo", "を"),
        ] { assert_eq!(finalize_kana(input), kana, "{input}"); }
        for (input, shown) in [("k", "k"), ("ka", "か"), ("kak", "かk"), ("kasn", "かsn"), ("kan", "かn"), ("kany", "かny"), ("sh", "sh"), ("hon", "ほn"), ("honn", "ほん"), ("あいk", "あいk"), ("KA", "か"), ("", "")] {
            assert_eq!(romaji_to_kana(input), shown, "{input}");
        }
        assert_eq!(finalize_kana("hon"), "ほん");
        let mut typed = String::new();
        for key in "keiko".chars() { typed.push(key); typed = romaji_to_kana(&typed); }
        assert_eq!(typed, "けいこ");
    }

    /// Sem a conversão final o app dizia "errado" e o servidor gravava "certo" (ex.: "hon" → ほん).
    #[test]
    fn confere_como_o_servidor() {
        let w = word("h", "ほん", "hon", "livro");
        assert!(is_correct(&w, Direction::PtRo, "ほn"));
        assert!(is_correct(&w, Direction::PtRo, "hon"));
        assert!(is_correct(&w, Direction::PtRo, " ほん "));
        assert!(!is_correct(&w, Direction::PtRo, "ほ"));
    }

    fn stat(seen: u32, wrong: u32, last_wrong: Option<&str>) -> WordStat {
        WordStat { seen, wrong, correct: seen - wrong, last_wrong_at: last_wrong.map(str::to_string), ..Default::default() }
    }

    #[test]
    fn mais_erradas_ordem() {
        let words: Vec<FlashWord> = ["a", "b", "c", "d"].iter().map(|id| word(id, "あ", "a", "x")).collect();
        let stats: HashMap<String, WordStat> = [("a", stat(4, 3, None)), ("b", stat(1, 1, None)), ("c", stat(5, 0, None)), ("d", stat(10, 2, None))]
            .into_iter().map(|(k, v)| (k.to_string(), v)).collect();
        let r = missed_ranking(&words, &stats);
        assert_eq!(r.iter().map(|m| words[m.word].id.as_str()).collect::<Vec<_>>(), ["a", "b", "d"]);
        assert_eq!(r[0].wrong, 3);
        assert!((r[0].rate - 0.75).abs() < 1e-6);
    }

    #[test]
    fn empate_desfaz_pelo_erro_recente() {
        let words: Vec<FlashWord> = ["velha", "nova"].iter().map(|id| word(id, "あ", "a", "x")).collect();
        let stats: HashMap<String, WordStat> = [("velha", stat(3, 1, Some("2026-11-01T10:00:00Z"))), ("nova", stat(3, 1, Some("2026-11-17T10:00:00Z")))]
            .into_iter().map(|(k, v)| (k.to_string(), v)).collect();
        let r = missed_ranking(&words, &stats);
        assert_eq!(words[r[0].word].id, "nova");
    }

    #[test]
    fn sem_estatisticas_vazio() {
        let words = vec![word("a", "あ", "a", "x")];
        assert!(missed_ranking(&words, &HashMap::new()).is_empty());
    }

    #[test]
    fn rodada_tem_todas_as_palavras_uma_vez() {
        let words: Vec<FlashWord> = (0..12).map(|i| word(&format!("w{i}"), "あ", "a", "x")).collect();
        let mut rng = StdRng::seed_from_u64(7);
        let mut round = build_round(&words, &HashMap::new(), now_ms(), &mut rng, Some("w3"));
        assert_ne!(words[round[0]].id, "w3");
        round.sort();
        assert_eq!(round, (0..12).collect::<Vec<_>>());
    }

    #[test]
    fn os_dois_alterna_direcoes_e_nao_cola_a_mesma_palavra() {
        let words: Vec<FlashWord> = (0..6).map(|i| word(&format!("w{i}"), "あ", "a", "x")).collect();
        let mut rng = StdRng::seed_from_u64(3);
        let round = build_both_round(&words, &HashMap::new(), now_ms(), &mut rng, None);
        assert_eq!(round.len(), 12);
        for pair in round.windows(2) { assert_ne!(pair[0].1, pair[1].1); assert_ne!(pair[0].0, pair[1].0); }
    }

    #[test]
    fn caixas_sobem_um_e_descem_dois() {
        let now = now_ms();
        let up = next_stat(None, true, now);
        assert_eq!(up.box_, 1);
        let down = next_stat(Some(&WordStat { box_: 3, seen: 4, ..Default::default() }), false, now);
        assert_eq!(down.box_, 1);
        assert_eq!(down.wrong, 1);
        assert!(priority(None, now) > priority(Some(&up), now));
    }

    #[test]
    fn filtra_por_modulo() {
        let mut a = word("a", "あ", "a", "x"); a.module_id = Some("vogais".into());
        let mut b = word("b", "か", "ka", "y"); b.module_id = Some("linha-k".into());
        let all = vec![a, b];
        assert_eq!(filter_by_modules(&all, &[]).len(), 2);
        assert_eq!(filter_by_modules(&all, &["linha-k".into()])[0].id, "b");
    }

    #[test]
    fn le_estatisticas_do_site() {
        let json: serde_json::Value = serde_json::json!({"w1": {"seen": 2, "box": 3, "dueAt": null}});
        assert_eq!(parse_stats(&json)["w1"].box_, 3);
    }
}
