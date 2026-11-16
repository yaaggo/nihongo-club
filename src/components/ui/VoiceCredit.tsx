import { ARCHIVE_VOICES, audioArchiveBase } from '@/lib/audio/audio-file';

/**
 * Crédito das vozes do VOICEVOX, exigido pela licença de cada personagem ("VOICEVOX:<personagem>", em qualquer lugar
 * visível). Fica discreto, em cinza escuro, no canto inferior direito de todas as telas, sem receber cliques. Só aparece
 * com o acervo pré-gerado ligado (`NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL`).
 */
export function VoiceCredit() {
  if (!audioArchiveBase()) return null;
  return (
    <p className="voice-credit" lang="ja">
      {ARCHIVE_VOICES.map((voice) => voice.credit).join(' · ')}
    </p>
  );
}
