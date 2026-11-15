# Estudo: troca de vocabulário da Linha H em diante (15/11/2026)

Troca de palavras pouco úteis por palavras de comunicação real, da Linha H até Combinações.

**Estado (15/11/2026):** as 35 trocas firmes foram aplicadas no código local, com a migração `20261115065218_vocabulary_review_h_onwards.sql`. As opcionais ficaram de fora. A migração ainda não foi aplicada no Supabase remoto. A consulta ao banco confirmou que ninguém tinha progresso, conclusão ou flashcard nesses módulos; havia só uma tentativa abandonada no desafio final do Dakuten G. Na implementação, as frases de しずか e ざんねん mudaram para しずかな へや e ああ、ざんねん, porque です tem で, da família D.

## Regras que toda palavra nova precisa cumprir

Essas regras já são cobradas pelos testes de conteúdo:

- **Linhas H a W/N**: a palavra só usa kana ensinado até a linha e contém pelo menos um kana da linha. Cada linha tem 15 palavras. A frase de exemplo contém a palavra exatamente como ela é escrita. Por isso o exemplo usa a forma de dicionário quando a palavra é verbo: ともだちと はなす, e não はなします. Os trechos do vocabulário, juntos, formam a frase sem espaços e sem 。、. Não use ！ nem ？.
- **Dakuten (G, Z, D, B, P)**: sete palavras por família. A palavra **e a frase** só podem usar sons sonoros da própria família e das anteriores (G → Z → D → B → P). As palavras da família, juntas, precisam usar todos os cinco caracteres dela.
- **Combinações**: três palavras por grupo, uma para cada som. Cada grupo só usa combinações do próprio grupo e dos anteriores. O texto passa em `combinacoes-language.test.ts`.
- **Kana não ensinado**: o っ pequeno não tem módulo próprio, então fica de fora (exclui ちょっと, がっこう, ろっぴゃく). Hoje as frases de exemplo das linhas H a W/N já usam kana de linhas posteriores (ひもを, この ほん); isso continua permitido, mas é melhor evitar quando der.

Legenda: **trocar** = recomendação firme; **opcional** = melhora, mas a palavra atual é aceitável; **manter** = já é útil.

## Linha H (15 palavras): seis trocas

| Atual | Avaliação | Proposta | Frase nova |
|---|---|---|---|
| はな flor | manter | | |
| はこ caixa | manter | | |
| はし hashi | manter | | |
| ひと pessoa | manter | | |
| ひく puxar | trocar: pouco usada no começo | **はなす** falar (話す) | ともだちと はなす。 *Tomodachi to hanasu.* Conversar com um amigo. |
| ひふ pele | trocar: termo técnico | **はは** mãe (母) | ははに てがみを かきます。 *Haha ni tegami o kakimasu.* Escrevo uma carta para minha mãe. Dica: はは é a própria mãe; para chamá-la, おかあさん. Faz par com ちち (Linha T). |
| ふね barco | manter | | |
| ふく roupa | manter | | |
| ふた tampa | trocar | **ふたつ** dois (objetos) | りんごを ふたつ かいます。 *Ringo o futatsu kaimasu.* Compro duas maçãs. |
| へた sem habilidade | manter (única palavra com へ) | | |
| へそ umbigo | trocar | **ひとつ** um (objeto) | これを ひとつ ください。 *Kore o hitotsu kudasai.* Um destes, por favor. |
| へい muro | trocar | **はい** sim | はい、そうです。 *Hai, sou desu.* Sim, é isso. |
| ほし estrela | manter | | |
| ほね osso | opcional | ふつう normal (普通) | ふつうの ひです。 *Futsuu no hi desu.* É um dia normal. |
| ほほ bochecha | trocar: a forma comum é ほお | **ひこうき** avião (飛行機) | ひこうきで いきます。 *Hikouki de ikimasu.* Vou de avião. |

## Linha M (15 palavras): quatro trocas

| Atual | Avaliação | Proposta | Frase nova |
|---|---|---|---|
| まえ, まち, まつ, みせ, みち, むし, むすこ, め, もの, もつ | manter | | |
| みみ orelha | opcional | まいにち todo dia (毎日) | まいにち にほんごを よみます。 *Mainichi nihongo o yomimasu.* Leio japonês todo dia. |
| まめ feijão | trocar | **いま** agora (今) | いま なんじですか。 *Ima nanji desu ka.* Que horas são agora? |
| むね peito | trocar | **なまえ** nome (名前) | おなまえは なんですか。 *O-namae wa nan desu ka.* Qual é o seu nome? |
| めし refeição | trocar: forma rude/masculina | **あめ** chuva (雨) | きょうは あめです。 *Kyou wa ame desu.* Hoje está chovendo. |
| もも pêssego | trocar | **さむい** frio (寒い) | ふゆは さむいです。 *Fuyu wa samui desu.* O inverno é frio. |

## Linha Y (15 palavras): cinco trocas

| Atual | Avaliação | Proposta | Frase nova |
|---|---|---|---|
| やま, やさい, やすい, やすみ, はやい, ゆき, ゆめ, おゆ, よむ, よこ | manter | | |
| やね telhado | trocar | **へや** quarto (部屋) | へやを そうじします。 *Heya o souji shimasu.* Limpo o quarto. |
| ゆか chão | trocar | **ふゆ** inverno (冬) | ふゆは ゆきが ふります。 *Fuyu wa yuki ga furimasu.* No inverno, neva. |
| よい bom | trocar: no dia a dia se diz いい, que já existe | **つよい** forte (強い) | かぜが つよいです。 *Kaze ga tsuyoi desu.* O vento está forte. |
| ようす situação | trocar: abstrata para iniciante | **ゆうめい** famoso (有名) | ふじさんは ゆうめいです。 *Fujisan wa yuumei desu.* O monte Fuji é famoso. |
| ようい preparação | trocar | **やさしい** gentil / fácil (優しい) | せんせいは やさしいです。 *Sensei wa yasashii desu.* A professora é gentil. |

## Linha R (15 palavras): três trocas e uma opcional

| Atual | Avaliação | Proposta | Frase nova |
|---|---|---|---|
| さくら, そら, とり, くすり, くる, きる, ふる, これ, それ, しろ, おふろ | manter | | |
| からい picante | opcional | みる ver (見る) | えいがを みる。 *Eiga o miru.* Assistir a um filme. |
| りす esquilo | trocar | **よる** noite (夜) | よるは しずかです。 *Yoru wa shizuka desu.* A noite é tranquila. |
| ちから força | trocar | **くるま** carro (車) | くるまを かいました。 *Kuruma o kaimashita.* Comprei um carro. |
| はれ tempo limpo | trocar | **ある** haver, ter (coisas) | つくえの うえに ほんが ある。 *Tsukue no ue ni hon ga aru.* Há um livro em cima da mesa. |

## Linha W e N (15 palavras): três trocas

| Atual | Avaliação | Proposta | Frase nova |
|---|---|---|---|
| わたし, わかる, かわ, かわいい, わかい, ほん, てんき, せんせい, かんたん, にほん, えん, しんせつ | manter | | |
| わに crocodilo | trocar | **ほんとう** verdade (本当) | ほんとうに おいしいです。 *Hontou ni oishii desu.* É gostoso de verdade. A primeira ideia era こんにちは, mas o tutorial de palavras monta o romaji kana por kana, e o は final daria "konnichiha" em vez de "konnichiwa". |
| わたす entregar | trocar | **すみません** com licença / desculpe | すみません、えきは どこですか。 *Sumimasen, eki wa doko desu ka.* Com licença, onde fica a estação? |
| こんや esta noite | trocar | **みんな** todos | みんなで たべます。 *Minna de tabemasu.* Comemos todos juntos. |

## Dakuten: G (7 palavras): duas trocas e uma opcional

| Atual | Avaliação | Proposta | Frase nova |
|---|---|---|---|
| がくせい, げんき, ぎんこう, ごはん | manter (ぎんこう é a única palavra com ぎ) | | |
| かぐ móvel | trocar (precisa manter o ぐ) | **すぐ** logo, já | すぐ いきます。 *Sugu ikimasu.* Já vou. |
| りんご maçã | trocar | **ありがとう** obrigado | せんせい、ありがとう。 *Sensei, arigatou.* Obrigado, professor. ありがとう ございます tem ざ, que só aparece em Z; vai na dica, não na frase. |
| えいが filme | opcional | にほんご japonês (日本語) | にほんごを はなす。 *Nihongo o hanasu.* Falar japonês. |

## Dakuten: Z (7 palavras): três trocas

| Atual | Avaliação | Proposta | Frase nova |
|---|---|---|---|
| じかん, みず, かぞく, かぜ | manter (かぞく dá o ぞ, かぜ dá o ぜ) | | |
| ぞう elefante | trocar | **かんじ** kanji (漢字) | かんじを かきます。 *Kanji o kakimasu.* Escrevo kanji. |
| すずめ pardal | trocar | **しずか** silencioso (静か) | へやは しずかです。 *Heya wa shizuka desu.* O quarto é silencioso. (Evita としょかん, que tem しょ, combinação ainda não ensinada.) |
| ひざ joelho | trocar (precisa manter o ざ) | **ざんねん** que pena (残念) | ざんねんです。 *Zannen desu.* Que pena. |

## Dakuten: D (7 palavras): uma troca e uma opcional

| Atual | Avaliação | Proposta | Frase nova |
|---|---|---|---|
| でぐち, からだ, こども | manter | | |
| つづく, はなぢ | manter por necessidade: são os exemplos de づ e ぢ, kana raros | | |
| だいどころ cozinha | trocar (a frase atual, "Bebo na cozinha", também soa estranha) | **ともだち** amigo (友達) | ともだちが きます。 *Tomodachi ga kimasu.* Meu amigo vem. |
| でんき eletricidade | opcional | どこ onde | ぎんこうは どこですか。 *Ginkou wa doko desu ka.* Onde fica o banco? |

## Dakuten: B (7 palavras): duas trocas

| Atual | Avaliação | Proposta | Frase nova |
|---|---|---|---|
| そば, ぼうし, たべもの, ばんごはん, あぶない | manter | | |
| へび cobra | trocar (precisa manter o び) | **さびしい** solitário (寂しい) | ひとりで さびしいです。 *Hitori de sabishii desu.* Sozinho, sinto solidão. |
| ぶた porco | trocar (o ぶ continua em あぶない) | **ことば** palavra, língua (言葉) | この ことばの いみは なんですか。 *Kono kotoba no imi wa nan desu ka.* O que significa esta palavra? |

## Handakuten: P (7 palavras): quatro trocas

ぱん, ぺん e ぱんや são palavras estrangeiras: em japonês real se escrevem パン, ペン e パン屋, em katakana. Ensiná-las em hiragana passa uma grafia errada.

| Atual | Avaliação | Proposta | Frase nova |
|---|---|---|---|
| えんぴつ, さんぽ, てんぷら | manter (dão ぴ, ぽ e ぷ) | | |
| ぱん pão | trocar: grafia katakana | **しんぱい** preocupação (心配) | しんぱいしないで ください。 *Shinpai shinaide kudasai.* Não se preocupe. |
| ぺん caneta | trocar: grafia katakana | **せんぱい** veterano (先輩) | せんぱいに ききます。 *Senpai ni kikimasu.* Pergunto ao meu veterano. |
| ぱんや padaria | trocar: grafia katakana | **ぺらぺら** fluente | にほんごが ぺらぺらです。 *Nihongo ga perapera desu.* Fala japonês fluentemente. (Precisa manter o ぺ.) |
| たんぽぽ dente-de-leão | trocar | **かんぱい** saúde! (brinde, 乾杯) | みんなで かんぱいします。 *Minna de kanpai shimasu.* Brindamos todos juntos. |

## Combinações (3 palavras por grupo)

A regra de uma palavra por som limita as escolhas: alguns sons quase não existem em palavras nativas. Por isso a lista é curta.

| Grupo | Situação | Proposta |
|---|---|---|
| KY, SH, GY, J, BY, RY | manter | |
| CH | ちょう (borboleta) é pouco útil | **trocar** por ちょうど, exatamente: いま ちょうど さんじです。 *Ima choudo sanji desu.* Agora são exatamente três horas. |
| NY | にょうぼう (esposa) é antiquada e soa mal | **trocar** por にょろにょろ, rastejando como cobra: へびが にょろにょろ うごきます。 *Hebi ga nyoronyoro ugokimasu.* A cobra rasteja. (Não há palavra comum com にょ.) |
| HY | ひゅうが é nome de lugar | opcional; ひゅ quase não aparece fora de onomatopeias, e ひゅうひゅう repetiria o vento de BY e PY. Sugestão: manter e deixar isso claro na dica. |
| MY | みゅうみゅう não é a onomatopeia usual (o gato faz にゃあ); みゅ quase só aparece em katakana (ミュージック) | não há alternativa nativa; reescrever a dica dizendo que みゅ é raro. |
| PY | ぴゃあぴゃあ é duvidosa | trocar só quando houver um módulo de っ: aí entra はっぴゃく (oitocentos), no mesmo padrão de さんびゃく. Até lá, manter. |

## Resumo

- Trocas firmes: H 6, M 4, Y 5, R 3, W/N 3, G 2, Z 3, D 1, B 2, P 4, Combinações 2, num total de **35**. Opcionais: H 1, M 1, R 1, G 1, D 1, num total de **5**.
- O que entra: cumprimentos e frases prontas (はい, すみません, ありがとう, ほんとう, ざんねん, かんぱい), números (ひとつ, ふたつ), tempo (いま, よる, ふゆ, すぐ, ちょうど), pessoas (はは, みんな, ともだち, せんぱい), adjetivos comuns (さむい, つよい, やさしい, しずか, ゆうめい, さびしい) e verbos básicos (はなす, ある).
- O que sai: anatomia rara (ひふ, へそ, ほほ, むね, ひざ), animais pouco úteis (りす, わに, ぞう, すずめ, へび, ぶた), objetos de nicho (へい, ふた, やね, ゆか, かぐ) e palavras katakana escritas em hiragana (ぱん, ぺん, ぱんや).

## Plano de implementação

0. **Confirmar no Supabase** que ninguém tem dados nos módulos afetados: `module_step_progress`, `exercise_attempts` e `rp_module_completions` dos módulos com `order_index >= 6`, e `word_flashcard_stats` e `flashcard_review_receipts` das palavras que saem (essas duas tabelas apagam em cascata quando a palavra é removida). Se houver dados, parar e decidir com o dono.
1. **Código local**:
   - `linha-h/m/y/r/wn-words.json`.
   - `dakuten-family.ts`: G hoje reaproveita `word-daku-ringo` por `lineGWordIds` e define `word-daku-g-kagu`.
   - `dakuten-family-words.ts` (Z, D, B, P) e `combinacoes-sub-words.ts` (CH, NY).
   - IDs novos seguem o padrão atual (`word-h-hanasu`, `word-daku-z-kanji`…). Não reaproveite o ID de uma palavra que saiu.
2. **Exemplos da tela Aprender**: atualizar `src/lib/content/examples.ts` onde ele cita palavra removida.
3. **Pesos**: acrescentar as palavras de comunicação ao conjunto `EVERYDAY` em `src/lib/exercises/sampling.ts` e anotar em `DIFFICULTY.md`.
4. **Migração aditiva** criada pela CLI (`npx supabase migration new vocabulary_review_h_onwards`). Ela apaga as palavras que saem, insere as novas com exemplo e é idempotente. Aplicar antes do deploy do código.
5. **Testes**: os `*-persistence.test.ts` comparam o banco com o conteúdo local. Eles precisam aplicar a nova migração depois das antigas. Rodar `linha-*-content`, `dakuten-family-words` (cobertura dos cinco caracteres), `combinacoes-language` e a suíte completa (`npm test -- src`), mais `npx tsc --noEmit` e `npm run lint`.
6. **Leitura irregular**: o romaji da palavra precisa ser a soma do romaji de cada kana (teste `tutorial.test.ts`). Por isso こんにちは, com o は lido como wa, foi trocada por ほんとう.
7. **Tela**: abrir Aprender, Palavras e flashcards de um módulo alterado no celular em pé e no computador.
8. **Documentação**: registrar o estado final em `CONTEUDO.md` e marcar este estudo como aplicado.
9. Commit local. Aplicar a migração no remoto e publicar só quando o dono pedir.
