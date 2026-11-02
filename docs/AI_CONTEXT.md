# AI CONTEXT — Nihongo Club

Este é o documento de referência primário para qualquer IA ou desenvolvedor assumindo este repositório.

## 1. O que é o Projeto?
O **Nihongo Club** é uma plataforma web completa para um pequeno grupo de amigos aprenderem japonês com design minimalista, alta performance e mecânicas competitivas focadas em velocidade e precisão.

## 2. Estado Atual do Projeto (v1.0.0 Concluída)
- **Etapa 1 — Hiragana** está ativa.
- **Módulo 1: Vogais (`あ`, `い`, `う`, `え`, `お`)** está totalmente implementado e jogável:
  - Modo de estudo (Flashcards).
  - 3 Exercícios individuais cronometrados (Speedrun).
  - 1 Desafio de etapa com eliminação no 3º erro.
- Demais módulos (Linha K a Yōon) e etapas futuras (Katakana, Vocabulário, Gramática, Kanji) aparecem bloqueados na interface.
- Autenticação ativa (apenas username + senha) com cookies HTTP-only.
- Banco de dados Supabase PostgreSQL + Supabase Storage para fotos de perfil, com fallback local robusto para testes.
- Leaderboards independentes em tempo real.
- Suíte de 30 testes unitários e de integração verdes (incluindo compressão de imagem e sessão).
- Build de produção verificado e pronto para deploy na Vercel.
- Identidade visual refinada: estética noturna japonesa com paleta neutra profunda (`#0B0C0F`, `#171A20`, `#1E222A`, `#292D35`), carmesim pontual (`#B8323C`), e tipografia Noto Serif JP / Noto Sans JP.
- Regra de Leaderboard Speedrun: Apenas tentativas com **0 erros** qualificam para a tabela de líderes.
- Imagens de perfil comprimidas automaticamente no client-side para ficarem abaixo de 2MB antes de subir ao Supabase Storage.

## 3. Arquitetura de Código
- `src/lib/content/data.ts`: Onde estão declarados os dados das etapas, módulos, caracteres, exercícios e desafios. **Adicionar novos caracteres ou módulos NÃO exige alterar páginas ou regras de negócio.**
- `src/lib/db/index.ts`: Camada de persistência. Detecta automaticamente se o Supabase está configurado pelas variáveis de ambiente (`NEXT_PUBLIC_SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`); caso contrário, usa o store em memória persistido no processo.
- `src/lib/auth/session.ts`: Funções criptográficas de validação de username, hashing de senha (`scrypt`) e assinatura de tokens de sessão HMAC SHA-256.
- `src/lib/exercises/generator.ts`: Geradores randômicos de perguntas e opções para speedruns e desafio geral.
- `src/lib/exercises/active-sessions.ts`: Gerenciamento do estado da tentativa no servidor (garante que o cliente não falsifique gabaritos ou tempo).
- `src/components/exercises/SpeedrunRunner.tsx`: Componente de speedrun com cronômetro em tempo real e envio de respostas para validação do backend.
- `src/components/challenge/ChallengeRunner.tsx`: Componente do desafio geral com contador de vidas (3 erros) e acertos.
- `src/components/leaderboard/LeaderboardTable.tsx`: Tabela visual de ranking.
- `supabase/migrations/20261102_initial_schema.sql`: Migração inicial completa com tabelas e views analíticas.
- `supabase/seed.sql`: Carga inicial de dados.

## 4. Regras de Negócio e Gamificação
- **Sem XP / Níveis**: O sistema não utiliza acúmulo de XP ou níveis genéricos.
- **Speedrun Individual**:
  - Métrica: Menor tempo (`duration_ms`).
  - Leaderboard: Menor tempo primeiro, desempate por menor número de erros e data.
  - Segurança: Servidor marca `started_at` e `completed_at`, impedindo envio de tempo pelo frontend.
- **Desafio da Etapa (3 Erros)**:
  - Métrica: Maior quantidade de acertos.
  - Eliminação: No 3º erro a tentativa encerra imediatamente.
  - Leaderboard: Maior número de acertos primeiro, desempate por tempo e data.

## 5. Como expandir para os próximos módulos
Para adicionar um novo módulo (ex: Linha K):
1. No arquivo `src/lib/content/data.ts`:
   - Mude `is_available: true` no módulo `hiragana-linha-k`.
   - Adicione os 5 caracteres da linha K em `CHARACTERS` (`か`, `き`, `く`, `け`, `こ`).
   - Adicione os exercícios correspondentes em `EXERCISES`.
2. Automaticamente o Desafio Geral da Etapa (`challenge-hiragana`) passará a sortear perguntas incluindo a linha K, as páginas de etapa renderizarão os exercícios e as leaderboards passarão a registrar os novos tempos!

## 6. Comandos Essenciais
```bash
# Rodar em desenvolvimento
npm run dev

# Rodar os testes
npm test

# Build de produção
npm run build
```
