# GUIA DE DEPLOY — Nihongo Club

Este guia fornece o passo a passo completo para publicar a plataforma **Nihongo Club** gratuitamente na nuvem utilizando o **Supabase** (PostgreSQL + Storage) e a **Vercel** (Hospedagem Next.js).

---

## 1. Passo 1 — Configurar o Supabase (100% Gratuito)

1. Acesse [supabase.com](https://supabase.com) e crie uma conta gratuita (ou faça login via GitHub).
2. Clique em **"New project"**:
   - **Name**: `nihongo-club`
   - **Database Password**: Escolha uma senha segura e guarde-a.
   - **Region**: Escolha a região mais próxima (ex: `São Paulo (sa-east-1)`).
   - **Plan**: `Free`.
3. Clique em **"Create new project"** e aguarde cerca de 1-2 minutos para a inicialização do banco.

---

## 2. Passo 2 — Executar o Schema e o Seed no Banco

1. No painel do Supabase, acesse **SQL Editor** no menu lateral esquerdo.
2. Clique em **"New query"**.
3. Copie todo o conteúdo do arquivo [`supabase/migrations/20261102_initial_schema.sql`](../supabase/migrations/20261102_initial_schema.sql) do projeto, cole no editor e clique em **"Run"** (ou `Ctrl+Enter`).
   - Isso criará as tabelas `users`, `profiles`, `stages`, `modules`, `characters`, `exercises`, `exercise_attempts`, `stage_challenges`, `stage_challenge_attempts` e as views otimizadas de leaderboard `view_exercise_leaderboard` e `view_stage_challenge_leaderboard`.
4. Abra uma nova aba no SQL Editor, copie o conteúdo de [`supabase/seed.sql`](../supabase/seed.sql), cole e clique em **"Run"**.
   - Isso inserirá a Etapa 1 (Hiragana), as 5 vogais (`あ`, `い`, `う`, `え`, `お`), os 3 exercícios cronometrados e o Desafio Geral de 3 erros.

---

## 3. Passo 3 — Criar o Bucket de Armazenamento para Fotos de Perfil

1. No painel do Supabase, clique em **Storage** no menu lateral.
2. Clique em **"New bucket"**:
   - **Name**: `avatars`
   - **Public bucket**: Marque como **LIGADO (Public)** para permitir que as imagens dos avatares sejam exibidas nos navegadores.
   - **File size limit**: Defina `2 MB`.
   - **Allowed MIME types**: Preencha com `image/png, image/jpeg, image/webp`.
3. Clique em **"Save"**.

---

## 4. Passo 4 — Obter as Credenciais do Supabase

1. Vá em **Project Settings** (ícone de engrenagem) > **API**.
2. Copie os seguintes valores:
   - **Project URL**: `https://[seu-projeto].supabase.co`
   - **Project API Keys — `anon` `public`**: (Sua chave pública anon)
   - **Project API Keys — `service_role` `secret`**: (Sua chave de serviço)

---

## 5. Passo 5 — Versionar no GitHub

No terminal do seu computador (na pasta do projeto `japanese-learn`):

```bash
git add .
git commit -m "feat: nihongo club complete mvp with speedrun & 3-strikes challenge"
git branch -M main
git remote add origin https://github.com/[seu-usuario-github]/nihongo-club.git
git push -u origin main
```

---

## 6. Passo 6 — Fazer o Deploy na Vercel (100% Gratuito)

1. Acesse [vercel.com](https://vercel.com) e conecte sua conta do GitHub.
2. Clique em **"Add New..."** > **"Project"**.
3. Importe o repositório `nihongo-club`.
4. Em **Environment Variables**, adicione as seguintes variáveis (baseadas no seu `.env.example`):

| Nome da Variável | Valor |
|---|---|
| `NEXT_PUBLIC_APP_URL` | A URL que a Vercel gerar (ex: `https://nihongo-club.vercel.app`) |
| `NEXT_PUBLIC_SUPABASE_URL` | A URL do seu projeto Supabase (`https://xxx.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sua chave pública `anon` do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Sua chave secreta `service_role` do Supabase |
| `NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET` | `avatars` |
| `AUTH_SECRET` | Uma string aleatória segura de 32+ caracteres (ex: gere via `openssl rand -hex 32`) |
| `SESSION_MAX_AGE` | `2592000` (30 dias) |

5. Clique em **"Deploy"**.
6. A Vercel executará o build e, em menos de 1 minuto, sua aplicação estará online com uma URL pública (ex: `https://nihongo-club.vercel.app`) pronta para você e seus amigos acessarem!
