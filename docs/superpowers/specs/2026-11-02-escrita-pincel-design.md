# Escrita com pincel (nível 3 da jornada)

Data: 2026-11-02 · Subprojeto C · Alimenta o nível "Escrita dos caracteres" da jornada (`2026-11-02-jornada-monte-fuji-design.md`).

## Objetivo
Uma tela de treino de traçado em que o aluno desenha cada caractere do módulo com um pincel de caligrafia japonesa, com apagar, desfazer e refazer, guardando os desenhos como SVG leve no navegador e no banco.

## Sucesso
- `/stage/[stageSlug]/module/[moduleId]/write` abre só com o nível Escrita liberado; senão volta à jornada.
- Desenho com mouse, caneta e toque; pincel com largura pela velocidade e pontas afiladas.
- Apagar traço (toque/arraste sobre ele), limpar tudo, desfazer (`Ctrl+Z`) e refazer (`Ctrl+Y`/`Ctrl+Shift+Z`), tudo desfazível.
- Um caractere é confirmado com pelo menos o número esperado de traços (あ 3, い 2, う 2, え 2, お 3) e botão "Confirmar caractere".
- Com os 5 confirmados, o nível conclui no servidor e o aluno volta à jornada.
- Cada desenho tem no máximo ~3 KB de SVG e persiste ao recarregar e em outro aparelho.

## Decisões
- **Pincel:** biblioteca `perfect-freehand` (MIT, ~3 KB) gera o contorno variável; saída arredondada a 1 casa decimal.
- **Formato guardado:** SVG com `<path d="…">` por traço, `viewBox="0 0 300 300"`. Pontos brutos vivem só na sessão (desfazer/apagar).
- **Banco:** tabela `writing_drawings(user_id, module_id, character_id, svg, stroke_count, updated_at)`, chave `(user_id, module_id, character_id)`; RLS só `service_role`. Sem Supabase usa a memória (`localDb`). O navegador guarda um rascunho em `localStorage` e o servidor é a fonte de verdade.
- **Segurança:** o servidor nunca guarda o SVG recebido tal qual: extrai só os atributos `d` válidos (caracteres de comando de path e números), limita a 24 KB e 40 traços, e reconstrói o SVG. A tela renderiza `<path>` como elementos React, nunca HTML bruto.
- **Conclusão do nível (servidor):** `completeStep(…, 'writing')` só aceita se todos os caracteres do módulo têm desenho salvo com `stroke_count` ≥ o esperado.
- **Contagem de traços esperada:** campo opcional `stroke_count` em `Character` (`data.ts`).

## Fora de escopo
Reconhecer a forma do desenho, conferir a ordem dos traços, animação do traçado correto, escrita dos módulos além de Vogais.

## Limitação conhecida
O sistema confere quantidade de traços e a confirmação do aluno, não a forma. É um treino.

## Testes
- Unidade: brush, histórico (desfazer/refazer/apagar/limpar), colisão do apagador, construção e sanitização de SVG (inclui `<script>`, `onload`, `d` malicioso).
- Serviço: gravar/ler desenhos; `completeStep('writing')` recusa sem desenhos ou com traços a menos e aceita com todos.
- Visual: desenhar, apagar, desfazer/refazer por atalho, recarregar, concluir e voltar à jornada.
