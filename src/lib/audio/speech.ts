/**
 * Utilitário de reprodução fonética usando a Web Speech API nativa.
 * Configurado especificamente para pronúncia de caracteres e palavras em japonês (ja-JP).
 */

export interface SpeechOptions {
  rate?: number;
  pitch?: number;
  volume?: number;
}

/**
 * Verifica se a Web Speech API está disponível no ambiente atual.
 */
export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Localiza a voz em japonês disponível mais adequada no dispositivo.
 */
function findJapaneseVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === 'ja-jp' || v.lang.toLowerCase() === 'ja_jp') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ja')) ||
    null
  );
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

  try {
    // Interrompe imediatamente qualquer pronúncia anterior
    window.speechSynthesis.cancel();

    // In JSDOM or environments without full SpeechSynthesisUtterance constructor, use fallback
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

    const utterance = new UtteranceConstructor(trimmed);
    utterance.lang = 'ja-JP';
    utterance.rate = options.rate ?? 0.85;
    utterance.pitch = options.pitch ?? 1.0;
    utterance.volume = options.volume ?? 1.0;

    const voice = findJapaneseVoice();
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
