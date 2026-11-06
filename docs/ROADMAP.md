# ROADMAP — NihongoClimb

## 1. Status do Desenvolvimento

### Fase 1: Planejamento & Arquitetura [CONCLUÍDO]
- [x] Levantamento de requisitos do produto e restrições de custo (100% gratuito).
- [x] Pivot do sistema competitivo: transição de XP para Speedrun (tempo) e Desafio da Etapa (3 erros).
- [x] Definição da stack tecnológica (Next.js, TypeScript, Tailwind CSS, Supabase).
- [x] Especificação do modelo de banco de dados, views de ranking e RLS.
- [x] Criação da suíte de documentação obrigatória em `/docs`.

### Fase 2: Fundação & Autenticação [CONCLUÍDO]
- [x] Inicialização do projeto Next.js App Router com TypeScript e Tailwind CSS.
- [x] Configuração do design system minimalista dark mode (`#101114`, `#191B20`, `#22252B`, `#F1F1F1`, `#9297A1`, `#A78BFA`).
- [x] Implementação da camada de autenticação (username + senha) com hashing scrypt e cookies seguros HTTP-only.
- [x] Middleware e endpoints de proteção de sessão (`/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`).
- [x] Perfil de usuário com edição de display name e upload de fotos com validação MIME e limite de 2MB.

### Fase 3: Conteúdo Educacional & Modo Aprender [CONCLUÍDO]
- [x] Carregador de dados modular e desacoplado (`src/lib/content/data.ts`).
- [x] Cadastro da Etapa 1 (Hiragana) e Módulo 1 (Vogais: あ, い, う, え, お).
- [x] Módulos futuros (Linha K a Yōon) e etapas futuras (Katakana, Kanji) configurados como bloqueados/planejados.
- [x] Interface do Modo Aprender (Flashcards visuais com romaji, fonética autêntica e mnemônica).

### Fase 4: Exercícios Individuais Cronometrados (Speedrun) [CONCLUÍDO]
- [x] Runner interativo com cronômetro em tempo real no frontend.
- [x] Validação server-authoritative de início, gabarito e cálculo de duração no backend.
- [x] Exercícios 1, 2 e 3 (Char -> Romaji, Romaji -> Char, Misto).
- [x] Leaderboard individual por exercício ordenada por menor tempo em ms.

### Fase 5: Desafio Geral da Etapa (3 Erros) [CONCLUÍDO]
- [x] Runner de sobrevivência com visualização dos 3 erros restantes (*strikes*).
- [x] Sorteio randômico de perguntas sem repetições consecutivas.
- [x] Encerramento automático no 3º erro e persistência no banco.
- [x] Leaderboard geral da etapa ordenada por maior quantidade de acertos.

### Fase 6: Dashboard & Polimento Visual [CONCLUÍDO]
- [x] Dashboard com resumo dos recordes pessoais (melhor tempo e melhor desafio).
- [x] Seção de etapas com destaque para Hiragana e etapas seguintes bloqueadas.
- [x] Página de perfil completa com visualização de todos os recordes e edição de avatar/nome.
- [x] Responsividade completa para desktop, tablet e mobile.

### Fase 7: Testes, Build & Deploy [CONCLUÍDO]
- [x] Cobertura de testes unitários e de integração (27 testes passando em 5 arquivos).
- [x] Compilação limpa do build de produção (`npm run build`).
- [x] Criação do guia completo de deploy gratuito (`docs/DEPLOYMENT.md`).
- [x] Preparação de variáveis de ambiente de exemplo (`.env.example`).
- [x] Scripts de migração SQL e seed de dados (`supabase/migrations/20261102_initial_schema.sql` e `supabase/seed.sql`).

---

## 2. Próximos Módulos Educacionais Planejados (Futuras Expansões)

- **Etapa 1 — Hiragana**:
  - Módulo 2: Linha K (か, き, く, ke, ko)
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
- **Etapa 4 — Gramática**: Partículas (wa, ga, o, ni, de), estrutura SOV e conjugação verbal básica.
- **Etapa 5 — Kanji**: Radicais primitivos e os 100 primeiros kanjis do JLPT N5.
