---
name: create-word-card
description: Crie ou revise dados pedagógicos dos cards de vocabulário japonês para iniciantes neste projeto, incluindo exemplos, vocabulário e dicas.
---

# Criar card de palavra

Consulte `src/types/index.ts`, `src/lib/content/word-card-data.json` e as migrações de `words` antes de alterar conteúdo. Produza para cada palavra o kanji correspondente ao sentido cadastrado (ou `null` quando a escrita habitual for em kana) e um objeto `example` com `japanese`, `romaji`, `translation`, `vocabulary` e `tip`. Cada item de `vocabulary` contém `text` e `meaning`.

Use uma frase natural, curta e compreensível para iniciantes de JLPT N5, em hiragana, com espaços para facilitar a leitura. Inclua a palavra no sentido e na forma apresentados; não confunda homófonos. Romaji deve corresponder à frase e refletir a pronúncia das partículas: は como wa, を como o e へ como e. Traduza a frase inteira para português natural.

Decomponha todos os termos e partículas na ordem da frase, explicando sua função no contexto. A dica deve explicar um ponto útil e correto de gramática, uso ou pronúncia, sem emojis. Evite afirmar que が sempre marca sujeito ou que です significa literalmente “ser/estar” em todos os contextos. Diferencie あります para coisas sem vida de います para pessoas e animais. Para verbos e adjetivos, confira flexão, função e naturalidade.

Atualize tanto os dados locais quanto uma migração aditiva para os registros existentes, sem substituir progresso nem dados fora do escopo. Valide cobertura dos módulos afetados, correspondência entre frase e decomposição, traduções, leitura e áudio; mantenha o card funcional quando campos opcionais estiverem ausentes.
