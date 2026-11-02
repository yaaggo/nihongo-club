# AI CONTEXT — Nihongo Club

Este é o documento de referência primário para qualquer inteligência artificial ou desenvolvedor assumindo este repositório.

## 1. O que é o Projeto?
O **Nihongo Club** é uma aplicação web completa desenvolvida para um pequeno grupo de amigos aprenderem a língua japonesa de forma séria, visualmente elegante e competitiva.
O escopo inicial (MVP v1) foca exclusivamente nas **5 vogais do Hiragana (`あ`, `い`, `う`, `え`, `お`)**, mas a arquitetura é extensível e orientada a dados.

## 2. Decisões Arquiteturais Fundamentais
1. **Pivot de Gamificação (Sem XP / Níveis)**:
   - A plataforma NÃO utiliza acúmulo de XP ou níveis como mecanismo competitivo principal.
   - **Competição Tipo 1 (Speedrun Individual)**: Cada exercício testa a velocidade e precisão do usuário. A ordenação é por **menor tempo (ms)**.
   - **Competição Tipo 2 (Desafio Geral da Etapa - 3 Erros)**: O usuário responde a perguntas contínuas aleatórias do conteúdo da etapa até acumular 3 erros. A ordenação é por **maior quantidade de acertos**.
2. **Anti-Cheat e Integridade**:
   - Tempos de conclusão e gabaritos são validados pelo servidor (`started_at` e `completed_at` gravados pelo backend).
   - O cliente nunca pode enviar seu próprio tempo de conclusão ou pontuação manipulada.
3. **Autenticação**:
   - Apenas `username` e `password`.
   - Nenhum e-mail público, telefone ou login social.
   - Mapeamento determinístico interno para provedores que exigem sintaxe de e-mail: `[username]@nihongo.local`.
4. **Design Visual**:
   - Dark mode obrigatório e sofisticado.
   - Cores: Background `#101114`, Surface `#191B20`, Surface Secundária `#22252B`, Textos `#F1F1F1` / `#9297A1`, Accent `#A78BFA`.
   - Sem glow, neon, glassmorphism excessivo ou gradientes chamativos.
5. **Custo**:
   - 100% gratuito (Vercel Hobby + Supabase Free).

## 3. Estrutura de Código
- `src/app`: Next.js App Router.
- `src/components`: Componentes UI reutilizáveis com Tailwind CSS.
- `src/lib/content`: Arquitetura orientada a dados contendo a definição estática/dinâmica das etapas e módulos de japonês.
- `src/lib/db`: Abstração de persistência Supabase com fallback seguro para ambiente de desenvolvimento local/testes.
- `src/lib/auth`: Gestão de sessões criptografadas com cookies HTTP-only.

## 4. O que ler antes de alterar código
Sempre leia na seguinte ordem:
1. `docs/AI_CONTEXT.md` (este documento)
2. `docs/PROJECT_OVERVIEW.md`
3. `docs/ARCHITECTURE.md`
4. `docs/DATABASE.md`
5. `docs/ROADMAP.md`

## 5. Como rodar o projeto localmente
```bash
# Instalar dependências
npm install

# Rodar em modo de desenvolvimento
npm run dev

# Rodar os testes
npm test

# Build de produção
npm run build
```
