//! Regras do teclado de kana, iguais às do site (`src/components/kana-keyboard/`: `layout.ts`, `kana-input.ts`,
//! `learned.ts`): a grade 4 × 4, as linhas de kana, ゛゜ e 小, apagar, e quais kana ficam liberados.

// Usado pelo teclado na tela (próxima peça).
#![allow(dead_code)]

use crate::deck::FlashWord;
use std::collections::HashSet;

/// Uma linha do teclado: o kana da tecla e os que saem no leque (com o romaji das bolhas).
pub struct KanaRow { pub id: &'static str, pub face: char, pub choices: &'static [(char, &'static str)] }

/// As dez linhas básicas; a linha W leva o ん (わ を ん), como no site.
pub const KANA_ROWS: [KanaRow; 10] = [
    KanaRow { id: "a", face: 'あ', choices: &[('あ', "a"), ('い', "i"), ('う', "u"), ('え', "e"), ('お', "o")] },
    KanaRow { id: "k", face: 'か', choices: &[('か', "ka"), ('き', "ki"), ('く', "ku"), ('け', "ke"), ('こ', "ko")] },
    KanaRow { id: "s", face: 'さ', choices: &[('さ', "sa"), ('し', "shi"), ('す', "su"), ('せ', "se"), ('そ', "so")] },
    KanaRow { id: "t", face: 'た', choices: &[('た', "ta"), ('ち', "chi"), ('つ', "tsu"), ('て', "te"), ('と', "to")] },
    KanaRow { id: "n", face: 'な', choices: &[('な', "na"), ('に', "ni"), ('ぬ', "nu"), ('ね', "ne"), ('の', "no")] },
    KanaRow { id: "h", face: 'は', choices: &[('は', "ha"), ('ひ', "hi"), ('ふ', "fu"), ('へ', "he"), ('ほ', "ho")] },
    KanaRow { id: "m", face: 'ま', choices: &[('ま', "ma"), ('み', "mi"), ('む', "mu"), ('め', "me"), ('も', "mo")] },
    KanaRow { id: "y", face: 'や', choices: &[('や', "ya"), ('ゆ', "yu"), ('よ', "yo")] },
    KanaRow { id: "r", face: 'ら', choices: &[('ら', "ra"), ('り', "ri"), ('る', "ru"), ('れ', "re"), ('ろ', "ro")] },
    KanaRow { id: "w", face: 'わ', choices: &[('わ', "wa"), ('を', "wo"), ('ん', "n")] },
];

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum KeyKind { Row(usize), Dakuten, Small, Back }

/// Tecla na grade de 4 colunas × 4 linhas (colunas e linhas começam em 1, como no CSS do site).
pub struct KeySpec { pub kind: KeyKind, pub face: &'static str, pub col: u8, pub row: u8, pub col_span: u8, pub row_span: u8 }

const fn key(kind: KeyKind, face: &'static str, col: u8, row: u8, col_span: u8, row_span: u8) -> KeySpec { KeySpec { kind, face, col, row, col_span, row_span } }

/// あ か さ ゛゜ / た な は 小 / ま や ら ⌫ / わ(larga) ⌫
pub const KEYS: [KeySpec; 13] = [
    key(KeyKind::Row(0), "あ", 1, 1, 1, 1), key(KeyKind::Row(1), "か", 2, 1, 1, 1), key(KeyKind::Row(2), "さ", 3, 1, 1, 1), key(KeyKind::Dakuten, "゛゜", 4, 1, 1, 1),
    key(KeyKind::Row(3), "た", 1, 2, 1, 1), key(KeyKind::Row(4), "な", 2, 2, 1, 1), key(KeyKind::Row(5), "は", 3, 2, 1, 1), key(KeyKind::Small, "小", 4, 2, 1, 1),
    key(KeyKind::Row(6), "ま", 1, 3, 1, 1), key(KeyKind::Row(7), "や", 2, 3, 1, 1), key(KeyKind::Row(8), "ら", 3, 3, 1, 1), key(KeyKind::Back, "", 4, 3, 1, 2),
    key(KeyKind::Row(9), "わ", 1, 4, 3, 1),
];

/// Ciclos do ゛゜: base → dakuten → (handakuten) → base.
const MARK_CYCLES: [&str; 20] = [
    "かが", "きぎ", "くぐ", "けげ", "こご", "さざ", "しじ", "すず", "せぜ", "そぞ",
    "ただ", "ちぢ", "つづ", "てで", "とど", "はばぱ", "ひびぴ", "ふぶぷ", "へべぺ", "ほぼぽ",
];
/// Pares do 小: grande ↔ pequeno.
const SMALL_PAIRS: [(char, char); 9] = [('あ', 'ぁ'), ('い', 'ぃ'), ('う', 'ぅ'), ('え', 'ぇ'), ('お', 'ぉ'), ('つ', 'っ'), ('や', 'ゃ'), ('ゆ', 'ゅ'), ('よ', 'ょ')];

/// Põe um kana no fim, respeitando o limite de tamanho (em caracteres).
pub fn append_kana(value: &str, ch: char, max: usize) -> String {
    if value.chars().count() >= max { value.to_string() } else { format!("{value}{ch}") }
}

/// Apaga o último caractere.
pub fn backspace(value: &str) -> String { let mut c: Vec<char> = value.chars().collect(); c.pop(); c.into_iter().collect() }

fn replace_last(value: &str, f: impl Fn(char) -> Option<char>) -> String {
    let mut c: Vec<char> = value.chars().collect();
    if let Some(last) = c.last_mut() { if let Some(n) = f(*last) { *last = n; } }
    c.into_iter().collect()
}

/// ゛゜: gira o último kana pelo ciclo (か → が → か; は → ば → ぱ → は). Sem ciclo, devolve igual.
pub fn cycle_mark(value: &str) -> String {
    replace_last(value, |last| MARK_CYCLES.iter().find_map(|cycle| {
        let c: Vec<char> = cycle.chars().collect();
        c.iter().position(|&x| x == last).map(|i| c[(i + 1) % c.len()])
    }))
}

/// 小: alterna o último kana entre grande e pequeno (つ ↔ っ, や ↔ ゃ). Sem par, devolve igual.
pub fn toggle_small(value: &str) -> String {
    replace_last(value, |last| SMALL_PAIRS.iter().find_map(|&(big, small)| if big == last { Some(small) } else if small == last { Some(big) } else { None }))
}

/// Kana com marca ou pequeno → o kana "inteiro" que se aperta antes de aplicar a tecla.
fn base_of(c: char) -> Option<char> {
    MARK_CYCLES.iter().find_map(|cycle| { let v: Vec<char> = cycle.chars().collect(); (v[0] != c && v.contains(&c)).then_some(v[0]) })
        .or_else(|| SMALL_PAIRS.iter().find_map(|&(big, small)| (small == c).then_some(big)))
}

/// Kana liberados no teclado e se ゛゜ e 小 servem.
#[derive(Clone, Debug, Default)]
pub struct Learned { pub chars: HashSet<char>, pub mark: bool, pub small: bool }

/// Calculado das palavras do baralho (o app não recebe a lista de kana aprendidos): cada hiragana das palavras e o kana
/// "inteiro" de onde vem (が → か, ゃ → や); ゛゜ e 小 só servem se alguma palavra tem kana com marca ou pequeno.
pub fn learned_from_words(words: &[FlashWord]) -> Learned {
    let mut l = Learned::default();
    for c in words.iter().flat_map(|w| w.kana.chars()).filter(|c| ('\u{3041}'..='\u{3096}').contains(c)) {
        l.chars.insert(c);
        if let Some(b) = base_of(c) {
            l.chars.insert(b);
            if SMALL_PAIRS.iter().any(|&(_, small)| small == c) { l.small = true; } else { l.mark = true; }
        }
    }
    l
}

/// Tooltip só no 小 e no わ (as outras teclas se explicam pelo leque).
pub fn tooltip(kind: KeyKind) -> &'static str {
    match kind { KeyKind::Small => "Pequeno っ ゃ", KeyKind::Row(9) => "wa · wo · n", _ => "" }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn w(kana: &str) -> FlashWord { FlashWord { id: kana.into(), kana: kana.into(), romaji: String::new(), meaning: String::new(), aliases: vec![], recency: None, module_id: None } }

    #[test]
    fn ciclo_da_marca() {
        assert_eq!(cycle_mark("か"), "が");
        assert_eq!(cycle_mark("が"), "か");
        assert_eq!(cycle_mark("ねは"), "ねば");
        assert_eq!(cycle_mark("ば"), "ぱ");
        assert_eq!(cycle_mark("ぱ"), "は");
        assert_eq!(cycle_mark("あ"), "あ");
        assert_eq!(cycle_mark(""), "");
    }

    #[test]
    fn pequeno_alterna() {
        assert_eq!(toggle_small("つ"), "っ");
        assert_eq!(toggle_small("っ"), "つ");
        assert_eq!(toggle_small("きや"), "きゃ");
        assert_eq!(toggle_small("か"), "か");
    }

    #[test]
    fn apagar_e_limite() {
        assert_eq!(backspace("ねこ"), "ね");
        assert_eq!(backspace(""), "");
        assert_eq!(append_kana("ね", 'こ', 512), "ねこ");
        assert_eq!(append_kana("ねこ", 'ね', 2), "ねこ");
    }

    #[test]
    fn liberados_das_palavras() {
        let l = learned_from_words(&[w("がっこう"), w("ねこ")]);
        for c in ['が', 'か', 'っ', 'つ', 'こ', 'う', 'ね'] { assert!(l.chars.contains(&c), "{c}"); }
        assert!(!l.chars.contains(&'さ'));
        assert!(l.mark && l.small);
        let l = learned_from_words(&[w("あい")]);
        assert!(!l.mark && !l.small);
    }

    #[test]
    fn grade_igual_ao_site() {
        assert_eq!(KEYS.len(), 13);
        assert_eq!(KEYS[11].kind, KeyKind::Back);
        assert_eq!(KEYS[11].row_span, 2);
        assert_eq!(KEYS[12].kind, KeyKind::Row(9));
        assert_eq!(KEYS[12].col_span, 3);
        assert_eq!(tooltip(KeyKind::Row(9)), "wa · wo · n");
    }
}
