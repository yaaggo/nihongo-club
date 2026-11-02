# ROADMAP — Nihongo Club

## 1. Status do Desenvolvimento

### Fase 1: Planejamento & Arquitetura [CONCLUÍDO]
- [x] Levantamento de requisitos do produto e restrições de custo (100% gratuito).
- [x] Pivot do sistema competitivo: transição de XP para Speedrun (tempo) e Desafio da Etapa (3 erros).
- [x] Definição da stack tecnológica (Next.js, TypeScript, Tailwind CSS, Supabase).
- [x] Especificação do modelo de banco de dados, views de ranking e RLS.
- [x] Criação da suíte de documentação obrigatória em `/docs`.

### Fase 2: Fundação & Autenticação [EM ANDAMENTO]
- [ ] Inicialização do projeto Next.js App Router com TypeScript e Tailwind CSS.
- [ ] Configuração do design system minimalista dark mode.
- [ ] Implementação da camada de autenticação (username + senha) com hashing e cookies seguros.
- [ ] Middleware de proteção de rotas privadas (`/dashboard`, `/profile`, `/stage/*`).
- [ ] Perfil de usuário com edição de display name e upload de fotos para o Supabase Storage.

### Fase 3: Conteúdo Educacional & Modo Aprender [PENDENTE]
- [ ] Carregador de dados de etapas, módulos e caracteres.
- [ ] Cadastro da Etapa 1 (Hiragana) e Módulo 1 (Vogais: あ, い, う, え, お).
- [ ] Interface do Modo Aprender (Flashcards visuais com romaji e pronúncia).

### Fase 4: Exercícios Individuais Cronometrados (Speedrun) [PENDENTE]
- [ ] Runner interativo com cronômetro de precisão no frontend.
- [ ] Validação server-authoritative de início, finalização e cálculo de duração.
- [ ] Exercícios 1, 2 e 3 (Char -> Romaji, Romaji -> Char, Misto).
- [ ] Leaderboard individual por exercício.

### Fase 5: Desafio Geral da Etapa (3 Erros) [PENDENTE]
- [ ] Runner de sobrevivência com visualização dos 3 erros restantes (*strikes*).
- [ ] Sorteio randômico de perguntas sem repetições consecutivas.
- [ ] Encerramento automático no 3º erro e persistência no banco.
- [ ] Leaderboard geral da etapa ordenada por acertos.

### Fase 6: Dashboard & Polimento Visual [PENDENTE]
- [ ] Dashboard com resumo dos recordes pessoais e links de acesso rápido.
- [ ] Interface de etapas bloqueadas/planejadas.
- [ ] Responsividade completa (desktop, tablet e mobile).

### Fase 7: Testes, Build & Deploy [PENDENTE]
- [ ] Cobertura de testes unitários e de integração (auth, tentativas, rankings).
- [ ] Validação de build em produção (`npm run build`).
- [ ] Preparação para deploy gratuito na Vercel e Supabase.

---

## 2. Próximos Módulos Educacionais Planejados (Futuras Sessões)

- **Etapa 1 — Hiragana**:
  - Módulo 2: Linha K (か, き, く, け, こ)
  - Módulo 3: Linha S (さ, し, す, せ, そ)
  - Módulo 4: Linha T (た, ち, つ, て, と)
  - Módulo 5: Linha N (な, に, ぬ, ね, の)
  - Módulo 6: Linha H (は, ひ, ふ, へ, ほ)
  - Módulo 7: Linha M (ま, み, む, め, も)
  - Módulo 8: Linha Y (や, ゆ, よ)
  - Módulo 9: Linha R (ら, り, る, れ, ろ)
  - Módulo 10: Linha W e ん (わ, を, ん)
  - Módulo 11: Dakuten e Handakuten
  - Módulo 12: Combinações (Yōon: きゃ, しゅ, ちょ...)
- **Etapa 2 — Katakana**: Progressão espelhada com os 46 caracteres básicos + variações.
- **Etapa 3 — Vocabulário Básico**: Saudações, números, dias da semana, cores, alimentos e verbos fundamentais.
- **Etapa 4 — Gramática**: Partículas (は, が, を, に, で), estrutura SOV e conjugação verbal básica.
- **Etapa 5 — Kanji**: Radicais primitivos e os 100 primeiros kanjis do JLPT N5.
