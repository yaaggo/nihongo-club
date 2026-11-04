/**
 * Utilitário de reprodução fonética usando a Web Speech API nativa.
 * Configurado especificamente para pronúncia de caracteres e palavras em japonês (ja-JP),
 * com suporte aprimorado para Microsoft Edge, pré-carregamento assíncrono de vozes naturais
 * e sanitização fonética para evitar falhas de pronúncia de romaji.
 */

export interface SpeechOptions {
  rate?: number;
  pitch?: number;
  volume?: number;
}

// Mapa rápido de conversão de romaji para hiragana caso romaji seja enviado para a fala
const ROMAJI_TO_KANA: Record<string, string> = {
  // Vogais isoladas
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  // Palavras de vogais comuns
  ai: 'あい', au: 'あう', ao: 'あお', ie: 'いえ', ue: 'うえ', oi: 'おい', ii: 'いい', uo: 'ウオ',
  // Linha K
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  // Palavras da Linha K
  kao: 'かお', eki: 'えき', aki: 'あき', ike: 'いけ', koe: 'こえ',
  akai: 'あかい', kioku: 'きおく', keiko: 'けいこ', kikai: 'きかい', ookii: 'おおきい',
  kasa: 'かさ', kawa: 'かわ', kumo: 'くも', kesa: 'けさ', kemuri: 'けむり',
  kodomo: 'こども', kokoro: 'こころ',
  // Linha S
  sa: 'さ', shi: 'し', si: 'し', su: 'す', se: 'せ', so: 'そ',
  // Linha T
  ta: 'た', chi: 'ち', ti: 'ち', tsu: 'つ', tu: 'つ', te: 'て', to: 'と',
  // Linha N
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の', n: 'ん',
  // Linha H
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  // Linha M
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  // Linha Y
  ya: 'や', yu: 'ゆ', yo: 'よ',
  // Linha R
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  // Linha W
  wa: 'わ', wo: 'を',
};

// Overrides fonéticos específicos para contornar ambiguidades semânticas em sintetizadores de fala.
// Por exemplo: 'うお' (peixe) em hiragana puro faz com que sintetizadores no Edge
// normalizem a leitura para 'さかな' (sakana/kana). O uso de katakana 'ウオ' força a pronúncia
// fonética autêntica e estrita de moras (/ɯ.o/), eliminando desvios.
const PHONETIC_OVERRIDES: Record<string, string> = {
  'うお': 'ウオ',
  'uo': 'ウオ',
};

/**
 * Converte romaji básico para hiragana e aplica overrides fonéticos necessários para
 * garantir que o sintetizador vocal japonês pronuncie a fonética correta (ex: 'uo' / 'うお' -> 'ウオ').
 */
export function sanitizeToJapaneseKana(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  // 1. Verifica override prioritário de desambiguação fonética
  if (PHONETIC_OVERRIDES[trimmed]) {
    return PHONETIC_OVERRIDES[trimmed];
  }

  const lower = trimmed.toLowerCase();
  if (PHONETIC_OVERRIDES[lower]) {
    return PHONETIC_OVERRIDES[lower];
  }

  // 2. Se já contém hiragana ou katakana, mantém como está, aplicando overrides embutidos se houver
  if (/[\u3040-\u309F\u30A0-\u30FF]/.test(trimmed)) {
    if (trimmed.includes('うお')) {
      return trimmed.replaceAll('うお', 'ウオ');
    }
    return trimmed;
  }

  // 3. Busca direta no dicionário de palavras/sílabas
  if (ROMAJI_TO_KANA[lower]) {
    return ROMAJI_TO_KANA[lower];
  }

  // Decomposição gulosa de romaji em sílabas de 3, 2 ou 1 letras
  let result = '';
  let i = 0;
  while (i < lower.length) {
    const chunk3 = lower.slice(i, i + 3);
    const chunk2 = lower.slice(i, i + 2);
    const chunk1 = lower.slice(i, i + 1);

    if (ROMAJI_TO_KANA[chunk3]) {
      result += ROMAJI_TO_KANA[chunk3];
      i += 3;
    } else if (ROMAJI_TO_KANA[chunk2]) {
      result += ROMAJI_TO_KANA[chunk2];
      i += 2;
    } else if (ROMAJI_TO_KANA[chunk1]) {
      result += ROMAJI_TO_KANA[chunk1];
      i += 1;
    } else {
      result += lower[i];
      i++;
    }
  }

  return result || trimmed;
}

let cachedVoice: SpeechSynthesisVoice | null = null;

/**
 * Verifica se a Web Speech API está disponível no ambiente atual.
 */
export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Carrega e prioriza a voz japonesa ideal no navegador (especialmente Microsoft Edge).
 */
export function getBestJapaneseVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;

  try {
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) {
      return cachedVoice;
    }

    // Filtra todas as vozes com tag japonesa
    const jaVoices = voices.filter((v) => {
      const l = (v.lang || '').toLowerCase();
      const n = (v.name || '').toLowerCase();
      return l === 'ja-jp' || l === 'ja_jp' || l.startsWith('ja') || n.includes('japan') || n.includes('japanese');
    });

    if (jaVoices.length === 0) {
      return cachedVoice;
    }

    // 1. Prioridade absoluta: Vozes Naturais Online do Edge (Nanami, Keita, etc.)
    const naturalVoice = jaVoices.find(
      (v) =>
        (v.name.includes('Natural') || v.name.includes('Online')) &&
        (v.name.includes('Nanami') || v.name.includes('Keita') || v.lang.toLowerCase().startsWith('ja'))
    );
    if (naturalVoice) {
      cachedVoice = naturalVoice;
      return naturalVoice;
    }

    // 2. Vozes Microsoft Japonesas conhecidas (Nanami, Keita, Haruka, Ayumi, Ichiro)
    const msVoice = jaVoices.find((v) =>
      ['nanami', 'keita', 'haruka', 'ayumi', 'ichiro', 'sayaka'].some((name) =>
        v.name.toLowerCase().includes(name)
      )
    );
    if (msVoice) {
      cachedVoice = msVoice;
      return msVoice;
    }

    // 3. Qualquer voz que comece exatamente com 'ja-jp'
    const exactJaJp = jaVoices.find((v) => v.lang.toLowerCase() === 'ja-jp' || v.lang.toLowerCase() === 'ja_jp');
    if (exactJaJp) {
      cachedVoice = exactJaJp;
      return exactJaJp;
    }

    // 4. Primeira voz japonesa encontrada
    cachedVoice = jaVoices[0];
    return jaVoices[0];
  } catch {
    return cachedVoice;
  }
}

// Inicializa a detecção de vozes e escuta o evento assíncrono onvoiceschanged
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    getBestJapaneseVoice();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        getBestJapaneseVoice();
      });
    }
    if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
      const original = window.speechSynthesis.onvoiceschanged;
      window.speechSynthesis.onvoiceschanged = (e) => {
        getBestJapaneseVoice();
        if (typeof original === 'function') {
          original.call(window.speechSynthesis, e);
        }
      };
    }
  } catch {}
}

/**
 * Reproduz o texto em japonês com velocidade calibrada para aprendizagem.
 * Cancela qualquer fala anterior imediatamente para evitar filas de áudio indesejadas.
 *
 * @param text Caractere ou palavra em japonês a ser vocalizada.
 * @param options Taxa de fala (rate, padrão 0.85), tom (pitch, padrão 1.0) e volume.
 * @returns boolean indicando se a reprodução foi iniciada.
 */
export function playJapaneseText(text: string, options: SpeechOptions = {}): boolean {
  if (!isSpeechSupported() || typeof text !== 'string') return false;

  const trimmed = text.trim();
  if (!trimmed) return false;

  // Converte para kana fonético se for romaji
  const phoneticText = sanitizeToJapaneseKana(trimmed);

  try {
    // Interrompe imediatamente qualquer pronúncia anterior
    window.speechSynthesis.cancel();

    // Em JSDOM ou testes sem construtor completo
    const UtteranceConstructor =
      typeof window.SpeechSynthesisUtterance !== 'undefined'
        ? window.SpeechSynthesisUtterance
        : class {
            text = '';
            lang = '';
            rate = 1;
            pitch = 1;
            volume = 1;
            voice: SpeechSynthesisVoice | null = null;
            constructor(t?: string) {
              if (t) this.text = t;
            }
          };

    const utterance = new UtteranceConstructor(phoneticText);
    utterance.lang = 'ja-JP';
    utterance.rate = options.rate ?? 0.85;
    utterance.pitch = options.pitch ?? 1.0;
    utterance.volume = options.volume ?? 1.0;

    const voice = getBestJapaneseVoice();
    if (voice) {
      utterance.voice = voice;
    }

    // Dispara a fala
    window.speechSynthesis.speak(utterance as unknown as SpeechSynthesisUtterance);
    return true;
  } catch (err) {
    console.warn('[Audio] Falha ao reproduzir fala via Web Speech API:', err);
    return false;
  }
}
