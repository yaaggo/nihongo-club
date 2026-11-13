# Áudio

Efeitos sonoros e pronúncia. As músicas de subida e descida de elo estão em [RANKING.md](RANKING.md); o áudio do Karuta, em [DUELS.md](DUELS.md) e [DEPLOYMENT.md](DEPLOYMENT.md#áudio).

## Efeitos e voz japonesa (06/11/2026)

- **Sons**: `src/lib/audio/sfx.ts` toca os efeitos dos exercícios e duelos com Web Audio. Preferências locais em Editar perfil → Sons. O Cabo de guerra usa o WAV do puxão e os efeitos e o brilho de acerto/erro dos duelos. Veja [DUELS.md](DUELS.md#cabo-de-guerra-11112026).
- **Pronúncia (voz japonesa)**: `playJapaneseText` (`src/lib/audio/speech.ts`) usa a voz `ja-JP` do `speechSynthesis` quando existe (Chrome "Google 日本語", Edge Nanami); sem voz japonesa (Brave, Opera e Firefox num Windows sem o pacote de voz japonês, ou lista de vozes bloqueada pelo Shields), se a fala der erro ou não começar em 1,5 s, toca o MP3 de `GET /api/audio/tts?text=` (exige login, só japonês até 120 caracteres, cache em memória, 120 pedidos/min por conta; gera pelo endpoint não oficial do Google Tradutor, regras em `lib/audio/tts-text.ts`). Volume e liga/desliga da voz são separados dos efeitos: `lib/audio/voice-settings.ts`, localStorage `nihongo-voice` (padrão ligado, 100%), aplicados ao `utterance.volume` e ao `audio.volume` do MP3; com a voz desligada `playJapaneseText` fica em silêncio e devolve `true`. Controle em Editar perfil → Sons, abaixo dos efeitos.
