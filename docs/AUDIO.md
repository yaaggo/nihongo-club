# Áudio

Efeitos sonoros e pronúncia. As músicas de subida e descida de elo estão em [RANKING.md](RANKING.md); o áudio do Karuta, em [DUELS.md](DUELS.md) e [DEPLOYMENT.md](DEPLOYMENT.md#áudio).

## Efeitos e voz japonesa (06/11/2026)

- **Sons**: `src/lib/audio/sfx.ts` toca os efeitos dos exercícios e duelos com Web Audio. Preferências locais em Editar perfil → Sons. O Cabo de guerra usa o WAV do puxão e os efeitos e o brilho de acerto/erro dos duelos. Veja [DUELS.md](DUELS.md#cabo-de-guerra-11112026).
- **Pronúncia (voz japonesa)**: `playJapaneseText` (`src/lib/audio/speech.ts`) usa a voz `ja-JP` do `speechSynthesis` quando existe (Chrome "Google 日本語", Edge Nanami); sem voz japonesa (Brave, Opera e Firefox num Windows sem o pacote de voz japonês, ou lista de vozes bloqueada pelo Shields), se a fala der erro ou não começar em 0,8 s, toca o MP3 de `GET /api/audio/tts?text=` (exige login, só japonês até 120 caracteres, cache em memória, 120 pedidos/min por conta; gera pelo endpoint não oficial do Google Tradutor, regras em `lib/audio/tts-text.ts`). Volume e liga/desliga da voz são separados dos efeitos: `lib/audio/voice-settings.ts`, localStorage `nihongo-voice` (padrão ligado, 100%), aplicados ao `utterance.volume` e ao `audio.volume` do MP3; com a voz desligada `playJapaneseText` fica em silêncio e devolve `true`. Controle em Editar perfil → Sons, abaixo dos efeitos.
- **Latência da voz (16/11/2026)**: entre as vozes japonesas, a instalada no aparelho (`localService`, ex.: Haruka/Ayumi no Windows) vem antes das online (Edge Natural, "Google 日本語"), porque começa a falar quase na hora; as online mandam cada frase para um servidor. `cancel()` só é chamado quando há fala tocando ou na fila. No primeiro toque/tecla da página uma fala muda aquece o motor de fala. Sem voz japonesa, `preloadJapaneseText` deixa o elemento de áudio do servidor carregado (até 40) e `playRemoteJapanese` o reaproveita; `QuestionStage` pré-carrega o `audioPrompt` de cada questão. Botões que só tocam som usam `pressToPlay` (`lib/audio/press-to-play.ts`): tocam no `pointerdown` e o `click` do mesmo toque não repete (teclado continua pelo `click`).

## Acervo pré-gerado (Azure, 16/11/2026)

Todo texto japonês do curso tem um MP3 gerado uma vez pela voz `ja-JP-NanamiNeural` do Azure Speech e guardado no bucket público `japanese-audio` do Supabase Storage. Nome do arquivo: SHA-256 do texto após `normalizeTtsText` + `.mp3` (`lib/audio/audio-file.ts`, hash síncrono para o som começar dentro do toque). Em 16/11/2026: 856 textos, 4.221 caracteres (a cota grátis F0 do Azure é de 500 mil caracteres neurais por mês).

- **Ordem ao tocar** (`playJapaneseText`): MP3 do acervo → se o arquivo faltar, voz japonesa do navegador → sem ela, rota `/api/audio/tts`, que também tenta o acervo antes do Google Tradutor. Sem `NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL` tudo funciona como antes, com a voz do navegador.
- **Pré-carregamento**: com o acervo, `preloadJapaneseText` sempre baixa o MP3, mesmo em navegador com voz japonesa. Usam `usePreloadJapanese` (`lib/audio/use-preload-japanese.ts`): exercícios (`QuestionStage`), flashcards de aprender (caractere, exemplos e o próximo), cartão de vocabulário, lições de regras, tutorial de palavras e flashcards de palavras (atual e próxima). O Karuta pré-carrega as cartas. O silabário pré-carrega ao passar o mouse ou encostar o dedo e continua tocando no `click`, porque a lista rola no celular.
- **Fora do acervo**: as sequências sorteadas de 3 kana (`audio-type-sequence`) e qualquer texto novo ainda não gerado caem na voz do navegador.
- **Lista de textos**: `staticSpokenTexts()` (`lib/audio/spoken-texts.ts`) junta os campos falados do conteúdo do repositório (caracteres, palavras, exemplos, regras, silabário com katakana, amostra da voz e leituras das partículas). O script soma o conteúdo do banco (`get_learning_content`), para incluir o que o admin criou.

### Gerar ou atualizar

1. No portal do Azure, crie um recurso **Speech** no plano gratuito **F0** e copie a chave e a região.
2. No `.env.local`, adicione `AZURE_SPEECH_KEY` e `AZURE_SPEECH_REGION`. Elas só servem para gerar; nunca vão para a Vercel.
3. `npm run audio:generate -- --dry-run` mostra quantos textos e caracteres faltam.
4. `npm run audio:generate` cria o bucket público na primeira vez, gera só o que falta e envia (cache de 1 ano, arquivos imutáveis).
5. Na Vercel, defina `NEXT_PUBLIC_JAPANESE_AUDIO_BASE_URL` com a URL que o script mostra (`https://<projeto>.supabase.co/storage/v1/object/public/japanese-audio`) e publique de novo: a variável entra no código do navegador no build.

Ao adicionar conteúdo novo (no código ou pelo admin), rode o passo 4 de novo. Para trocar a voz de algo já gerado, apague o arquivo no bucket e rode de novo.
