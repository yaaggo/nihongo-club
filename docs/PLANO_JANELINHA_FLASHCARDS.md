# Plano: janelinha de flashcards (13/11/2026)

Versão mínima dos flashcards numa janela pequena, sempre por cima, que a pessoa arrasta para qualquer canto da tela enquanto faz outras coisas. Usa a mesma conta, o mesmo baralho e a mesma repetição espaçada de `/flashcards` ([FLASHCARDS.md](FLASHCARDS.md)). Mockup interativo: https://claude.ai/artifact/USCaEYujgUX9Re2uzP9DCE (privado).

Estado: **só plano**, nada implementado.

## Decisões

### Como a janela existe: Document Picture-in-Picture

- `window.documentPictureInPicture.requestWindow({ width: 320, height: 380 })` (Chrome e Edge 116+). É uma janela do sistema, sempre por cima de qualquer programa, arrastável e redimensionável pela própria pessoa.
- Mesma origem do site: o cookie HTTP-only da sessão já vale, as rotas de API respondem como usuário logado. Sem token, sem login extra.
- Descartado: extensão do Chrome (o HTML de referência sugeria "Instalar no Chrome"). Exigiria Web Store, permissão de host, autenticação separada e um segundo código para manter. A janela PiP entrega o mesmo resultado sem isso.
- Limites aceitos:
  - Abrir exige um clique no site (gesto do usuário).
  - A janela vive enquanto existir o documento que a abriu. Como o site navega pelo cliente (App Router), ela continua aberta ao trocar de tela; recarregar ou fechar a aba a fecha. O hospedeiro fica no layout raiz por isso.
  - Atalhos só chegam à janela focada (nenhum site captura teclas globais). O estado "sem foco" deixa isso visível.
- Sem suporte (Firefox, Safari): `window.open('/flashcards/mini', 'nihongo-mini', 'popup,width=340,height=440')`. Funciona igual, só não fica por cima.

### Interação

| Tecla | Carta oculta | Carta revelada (confiança) | Resposta errada à mostra |
|---|---|---|---|
| Espaço | revela | — | — |
| → | acertei (sabia sem revelar) | acertei | próxima |
| ← | erro: mostra a resposta em vermelho | errei | próxima |
| ↑ | ouvir a palavra | ouvir | ouvir |
| Ctrl+Z | desfaz a última nota (até 4 s e antes de sincronizar) | | |
| M | troca o modo | | |
| W | liga/desliga a escrita | | |
| Enter | (escrita) verifica; fim de rodada: próxima rodada | | |

- **Interruptor de escrita** (ícone de lápis). Ligado: campo e Enter, mesma correção tolerante da página (`isAnswerCorrect('typed')`, `romajiToKana` no modo português → hiragana). Desligado: **modo de confiança**, só teclado. Lembrado em `localStorage` `nihongo-flash-writing`.
- Revelar mostra a outra face: japonês → português + romaji; português → hiragana + romaji. No modo "os dois", alterna por carta como na página.
- Errou: a palavra volta 3 a 5 cartas depois, como na página. Só a primeira tentativa da rodada conta nas estatísticas.
- Acerto/erro: brilho verde/vermelho na borda por ~400 ms e `playSfx('correct' | 'wrong')` (com o interruptor de voz/som da página).
- Atalhos não disparam com o campo de escrita focado (exceto Enter).

### Visual

- Fundo: o mesmo `/images/japanese-night-bg.webp`, recortado em `74% 38%` para a lua e o Fuji caberem em 320 px, com o brilho vermelho da lua e a camada `.frost` (≈ `rgba(7,7,10,.4)`, blur 5 px, grão). É a exceção documentada à regra de fundo único: a janela é outro documento, sem `AppBackground`. Registrar em [UI.md](UI.md).
- Barra de título (área de arrasto no popup; no PiP a janela já tem moldura do sistema, então a barra mostra só marca, ponto de sincronização e botões): torii + "NihongoClimb", ponto verde (sincronizado) ou amarelo (respostas pendentes no aparelho), voltar ao site, compactar, fechar.
- Linha de progresso vermelha de 2 px, placar ✓/✗ sempre visível, pílula de modo (menu com módulos e voz), interruptor de escrita.
- Paleta e tipografia da página de flashcards (`FlashcardsStudy.css`): vermelho `#ef4444`, verde `#4ade80`, Inter e Noto Sans JP.
- Sem foco: véu leve com "Clique para continuar".
- Altura < 200 px (ou botão compactar): faixa com placar, palavra e teclas.
- Não usa `QuestionStage`, pelo mesmo motivo da página de flashcards (precisa mostrar a resposta e esperar).

### Integração com a conta

- Baralho: `flashcardDeck`/`learnedWords` (só palavras já vistas; admin vê todas). Novo `GET /api/flashcards/deck` para carregar a partir de qualquer tela.
- Respostas: mesma `ReviewOutbox` e `POST /api/flashcards/review`, com recibos idempotentes.
- Autoavaliação: o servidor hoje corrige o texto digitado (`gradeFlashcardReview`). No modo de confiança não há texto, então o corpo ganha `method: 'self'` e `correct: boolean`; o servidor grava a nota informada sem corrigir. Flashcards não entram em ranking nem RP, então confiar na nota é aceitável. Migração aditiva: coluna `method text not null default 'typed'` em `flashcard_review_receipts` para separar as duas origens em análises futuras. A caixa SRS anda igual nos dois casos (decisão revisável).
- Preferências compartilhadas com a página: `nihongo-flash-mode`, `nihongo-flash-modules`, `nihongo-flash-voice`.
- Conferir em [ATIVIDADE.md](ATIVIDADE.md) se revisões de flashcard contam para sequência e tempo de estudo; a janelinha deve contar exatamente como a página.

## Fases

1. **Lógica da rodada separada.** Extrair de `components/flashcards/FlashcardsStudy.tsx` um reducer puro (`lib/flashcards/round.ts`): fila, retorno das erradas, primeira tentativa, resumo, desfazer. Testes em `lib/flashcards/__tests__`. A página passa a usá-lo sem mudança visível.
2. **Servidor.** `GET /api/flashcards/deck`; `POST /review` com `method: 'self'` validado; migração aditiva via CLI, aplicada antes do deploy ([DATABASE.md](DATABASE.md)). Testes da rota e de `gradeFlashcardReview`.
3. **`components/flashcards/mini/MiniFlashcards.tsx` + `.css`.** Interface do mockup: cabeçalho, modos, escrita, confiança, feedback, fim de rodada, véu sem foco, faixa compacta. Testes de teclado com Testing Library.
4. **`components/flashcards/mini/MiniWindowHost.tsx`.** Provider no layout raiz com `openMini()`: abre o PiP, copia `<style>` e `<link rel="stylesheet">` para o documento novo, renderiza por `createPortal`, fecha limpo no `pagehide`; sem suporte, abre o popup. Rota `app/flashcards/mini/page.tsx` (sem `Navbar`) para o popup. Botão "Abrir janelinha" ao lado dos seletores em `/flashcards` e item no menu do cabeçalho. Lembrar tamanho em `localStorage`.
5. **Verificação e docs.** `npm test -- src`, `npx tsc --noEmit`, `npm run lint`, `npm run build`. Conferir no Chrome e no Edge (PiP), no Firefox (popup) e a página de flashcards no celular em pé (não deve mudar). Registrar o estado final em [FLASHCARDS.md](FLASHCARDS.md) e a exceção de fundo em [UI.md](UI.md).

## Em aberto

- Autoavaliação deve subir a caixa SRS tanto quanto um acerto digitado? Proposta inicial: sim.
- Mostrar a janelinha também no celular? PiP de documento não existe no celular; proposta: esconder o botão em telas pequenas.
