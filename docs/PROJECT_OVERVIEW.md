# PROJECT OVERVIEW — Nihongo Club

## 1. Visão Geral
O **Nihongo Club** é uma plataforma web privada, moderna e gamificada, projetada para um grupo seleto de amigos aprenderem japonês de maneira progressiva, competitiva e intuitiva.

A plataforma combina rigor educacional (respeitando a ordem pedagógica da língua japonesa) com mecânicas competitivas focadas em **velocidade, precisão e retenção**, distanciando-se de grindings tradicionais de XP e priorizando o domínio real dos caracteres.

## 2. Objetivos Principais
- **Acesso Descomplicado**: Autenticação direta e segura utilizando apenas `username` e `senha`, sem fricção de e-mails, telefones ou logins sociais públicos.
- **Competição Baseada em Domínio**:
  - *Exercícios Individuais (Speedrun)*: Menor tempo válido para resolver conjuntos de caracteres sem erros.
  - *Desafio Geral da Etapa (Modo Sobrevivência)*: Acertar o maior número de caracteres possíveis até cometer 3 erros (*3 strikes*).
- **Design Japonês Noturno & Minimalista**: Atmosfera imersiva inspirada na noite japonesa (céu escuro `#0B0C0F`, névoa, Monte Fuji, Torii em silhueta, pétalas de sakura e lua vermelha carmesim `#B8323C` como destaque sutil e disciplinado). Tipografia editorial com Noto Serif JP para caracteres e títulos, Noto Sans JP e Geist, zero neon/glow extravagante e alta legibilidade.
- **Arquitetura Extensível & Custo Zero**: Estrutura de dados desacoplada que suporta adição de novos módulos (linhas K, S, T...), etapas (Katakana, Kanji) e exercícios sem alterações estruturais, operando 100% nas camadas gratuitas da Vercel e Supabase.

## 3. Escopo da Versão 1 (MVP)
- **Etapa Ativa**: Etapa 1 — Hiragana.
- **Módulo Ativo**: Módulo 1 — Vogais (`あ`, `い`, `う`, `え`, `お`).
- **Módulos Futuros**: Apresentados como planejados/bloqueados no dashboard e visualizador de etapas.
- **Modos de Estudo & Jogo**:
  1. *Modo Aprender*: Cartões visuais detalhados para estudo individual das 5 vogais (caractere em destaque, romaji, guia fonético e mnemônica).
  2. *Exercício 1*: Identificação Romaji -> Hiragana (cronometrado).
  3. *Exercício 2*: Identificação Hiragana -> Romaji (cronometrado).
  4. *Exercício 3*: Misto (cronometrado).
  5. *Desafio Geral Hiragana*: Rodadas dinâmicas com perguntas aleatórias até 3 erros.
- **Perfil & Customização**: Upload de foto de perfil (Supabase Storage), alteração de nome de exibição e visualização de recordes pessoais.
- **Leaderboards**:
  - Leaderboard individual por exercício (ordenada por menor tempo em ms).
  - Leaderboard geral da etapa (ordenada por maior número de acertos).

## 4. Tecnologias Principais
- **Frontend / Fullstack**: Next.js (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons.
- **Banco de Dados**: Supabase PostgreSQL com Row-Level Security (RLS) e Views otimizadas de Leaderboard.
- **Armazenamento de Imagens**: Supabase Storage (Bucket privado/público restrito com validação de MIME type e tamanho).
- **Autenticação**: Sessões HTTP-only seguras, senhas com hashing criptográfico (Argon2id/Scrypt/Bcrypt), identificador determinístico interno para provedores que exigem formato RFC 5322.
- **Hospedagem & CI/CD**: Vercel Hobby & GitHub.
