-- Additive migration: existing attempts and administrator settings are preserved.
alter table public.characters add column if not exists stroke_count integer not null default 1 check (stroke_count between 1 and 40);
alter table public.stage_challenges add column if not exists time_limit_ms integer check (time_limit_ms > 0);
create table public.words (
  id text primary key,
  module_id varchar(50) not null references public.modules(id),
  kana text not null,
  romaji text not null,
  meaning text not null,
  aliases text[] not null default '{}'
);
create index words_module_id_idx on public.words(module_id);
alter table public.words enable row level security;
revoke all on public.words from anon, authenticated;
grant all on public.words to service_role;

drop policy if exists "Allow write access to module_journey_configs" on public.module_journey_configs;
revoke insert, update, delete on public.module_journey_configs from anon, authenticated;
grant all on public.module_journey_configs to service_role;
alter view public.view_exercise_leaderboard set (security_invoker = true);
alter view public.view_stage_challenge_leaderboard set (security_invoker = true);

create table public.active_attempt_sessions (
  attempt_id uuid primary key,
  kind text not null check (kind in ('exercise', 'challenge')),
  user_id uuid not null references public.users(id) on delete cascade,
  payload jsonb not null,
  expires_at timestamptz not null
);
create index active_sessions_expiry_idx on public.active_attempt_sessions(expires_at);
create index active_sessions_user_idx on public.active_attempt_sessions(user_id);
alter table public.active_attempt_sessions enable row level security;
revoke all on public.active_attempt_sessions from anon, authenticated;
grant all on public.active_attempt_sessions to service_role;

create or replace function public.get_learning_content() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'STAGES', coalesce((select jsonb_agg(s order by order_index) from public.stages s), '[]'),
    'MODULES', coalesce((select jsonb_agg(m order by stage_id, order_index) from public.modules m), '[]'),
    'CHARACTERS', coalesce((select jsonb_agg(c order by order_index) from public.characters c), '[]'),
    'WORDS', coalesce((select jsonb_agg(w order by id) from public.words w), '[]'),
    'EXERCISES', coalesce((select jsonb_agg(e order by order_index) from public.exercises e), '[]'),
    'STAGE_CHALLENGES', coalesce((select jsonb_agg(c order by id) from public.stage_challenges c), '[]')
  );
$$;
revoke all on function public.get_learning_content() from public, anon, authenticated;
grant execute on function public.get_learning_content() to service_role;

create or replace function public.save_module_journey(p_module_id text, p_steps jsonb, p_bonus_coords jsonb, p_module_updates jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from public.modules where id = p_module_id) then raise exception 'Unknown module'; end if;
  insert into public.module_journey_configs(module_id, steps, bonus_coords, module_updates)
  values(p_module_id, p_steps, p_bonus_coords, p_module_updates)
  on conflict (module_id) do update set steps = excluded.steps, bonus_coords = excluded.bonus_coords,
    module_updates = excluded.module_updates, updated_at = now();
  update public.modules set title = coalesce(p_module_updates->>'title', title),
    description = coalesce(p_module_updates->>'description', description) where id = p_module_id;
end;
$$;
revoke all on function public.save_module_journey(text,jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.save_module_journey(text,jsonb,jsonb,jsonb) to service_role;

-- Lock the question and update both session and result in one transaction.
create or replace function public.commit_challenge_answer(p_attempt_id uuid, p_user_id uuid, p_question_id text, p_payload jsonb, p_finished boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare session_row public.active_attempt_sessions; result public.stage_challenge_attempts;
begin
  select * into session_row from public.active_attempt_sessions
    where attempt_id = p_attempt_id and user_id = p_user_id and kind = 'challenge' and expires_at > now() for update;
  if not found or session_row.payload->'currentQuestion'->>'id' <> p_question_id then return null; end if;
  update public.stage_challenge_attempts set
    correct_answers = (p_payload->>'correctAnswers')::integer,
    incorrect_answers = (p_payload->>'incorrectAnswers')::integer,
    status = case when p_finished then 'completed' else 'in_progress' end,
    completed_at = case when p_finished then clock_timestamp() else null end,
    duration_ms = case when p_finished then greatest(0, extract(epoch from (clock_timestamp() - started_at)) * 1000)::integer else null end
    where id = p_attempt_id and user_id = p_user_id and status = 'in_progress' returning * into result;
  if not found then return null; end if;
  if p_finished then delete from public.active_attempt_sessions where attempt_id = p_attempt_id;
  else update public.active_attempt_sessions set payload = p_payload where attempt_id = p_attempt_id; end if;
  return to_jsonb(result);
end;
$$;
revoke all on function public.commit_challenge_answer(uuid,uuid,text,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.commit_challenge_answer(uuid,uuid,text,jsonb,boolean) to service_role;

-- Fill missing bootstrap content without overwriting edited records.
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-vogais','hiragana','vogais','Módulo 1: Vogais (a, i, u, e, o)','As cinco vogais fundamentais que formam a base de quase todos os sons da língua japonesa.',1,true) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-linha-k','hiragana','linha-k','Módulo 2: Linha K (ka, ki, ku, ke, ko)','Consoante K combinada com as 5 vogais fundamentais.',2,true) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-linha-s','hiragana','linha-s','Módulo 3: Linha S (sa, shi, su, se, so)','Consoante S com o som especial "shi".',3,false) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-linha-t','hiragana','linha-t','Módulo 4: Linha T (ta, chi, tsu, te, to)','Consoante T com os sons especiais "chi" e "tsu".',4,false) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-linha-n','hiragana','linha-n','Módulo 5: Linha N (na, ni, nu, ne, no)','Consoante nasal N combinada com as vogais.',5,false) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-linha-h','hiragana','linha-h','Módulo 6: Linha H (ha, hi, fu, he, ho)','Consoante aspirada H com o som suave "fu".',6,false) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-linha-m','hiragana','linha-m','Módulo 7: Linha M (ma, mi, mu, me, mo)','Sons bilabiais suaves com M.',7,false) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-linha-y','hiragana','linha-y','Módulo 8: Linha Y (ya, yu, yo)','Semivogais combinadas com a, u, o.',8,false) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-linha-r','hiragana','linha-r','Módulo 9: Linha R (ra, ri, ru, re, ro)','Líquida alveolar suave japonesa (semelhante ao "r" brando em "caro").',9,false) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-linha-w-n','hiragana','linha-w-n','Módulo 10: Linha W e ん (wa, o/wo, n)','Semivogais finais e a única consoante isolada "n".',10,false) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-dakuten','hiragana','dakuten','Módulo 11: Dakuten e Handakuten','Modificadores sonoros (g, z, d, b, p).',11,false) on conflict (id) do nothing;
insert into public.modules (id,stage_id,slug,title,description,order_index,is_available) values ('hiragana-combinacoes','hiragana','combinacoes','Módulo 12: Combinações (Yōon)','Sons contraídos como kya, shu, cho.',12,false) on conflict (id) do nothing;
insert into public.characters (id,stroke_count,module_id,japanese_character,romaji,pronunciation,mnemonic,order_index) values ('hiragana-a',3,'hiragana-vogais','あ','a','Pronúncia clara e aberta como o "a" em "pai" ou "casa". Nunca anasalado.','Uma letra "a" estilizada com um corte horizontal suave.',1) on conflict (id) do nothing;
insert into public.characters (id,stroke_count,module_id,japanese_character,romaji,pronunciation,mnemonic,order_index) values ('hiragana-i',2,'hiragana-vogais','い','i','Pronúncia frontal e nítida como o "i" em "vida" ou "ilha". Curto e direto.','Dois traços paralelos verticais, lembrando duas agulhas ou dois remos lado a lado.',2) on conflict (id) do nothing;
insert into public.characters (id,stroke_count,module_id,japanese_character,romaji,pronunciation,mnemonic,order_index) values ('hiragana-u',2,'hiragana-vogais','う','u','Pronúncia comprimida sem arredondar os lábios excessivamente (diferente do "u" português, lábios relaxados).','Uma pessoa curvada para frente sentindo um impacto e exclamando "uh!".',3) on conflict (id) do nothing;
insert into public.characters (id,stroke_count,module_id,japanese_character,romaji,pronunciation,mnemonic,order_index) values ('hiragana-e',2,'hiragana-vogais','え','e','Pronúncia média e limpa como o "e" em "café" ou "pé".','Um atleta correndo com os braços erguidos em direção à linha de chegada.',4) on conflict (id) do nothing;
insert into public.characters (id,stroke_count,module_id,japanese_character,romaji,pronunciation,mnemonic,order_index) values ('hiragana-o',3,'hiragana-vogais','お','o','Pronúncia média e arredondada como o "o" em "porta" ou "olho".','Um golfinho saltando graciosamente sobre uma bola no ar.',5) on conflict (id) do nothing;
insert into public.characters (id,stroke_count,module_id,japanese_character,romaji,pronunciation,mnemonic,order_index) values ('hiragana-ka',3,'hiragana-linha-k','か','ka','Pronúncia clara do "k" aspirado suave com a vogal "a", como em "casa" ou "carro".','Um homem usando força com uma picareta cortando uma pedra ("ka-pow!").',1) on conflict (id) do nothing;
insert into public.characters (id,stroke_count,module_id,japanese_character,romaji,pronunciation,mnemonic,order_index) values ('hiragana-ki',4,'hiragana-linha-k','き','ki','Pronúncia nítida do "k" com a vogal "i", como em "quilo" ou "quiabo".','Uma chave dourada antiga (key) com dois dentes transversais.',2) on conflict (id) do nothing;
insert into public.characters (id,stroke_count,module_id,japanese_character,romaji,pronunciation,mnemonic,order_index) values ('hiragana-ku',1,'hiragana-linha-k','く','ku','Pronúncia curta do "k" com a vogal "u" relaxada, como em "cuca" ou "cupim".','O bico pontudo de um pássaro cuco gritando "ku!".',3) on conflict (id) do nothing;
insert into public.characters (id,stroke_count,module_id,japanese_character,romaji,pronunciation,mnemonic,order_index) values ('hiragana-ke',3,'hiragana-linha-k','け','ke','Pronúncia limpa do "k" com a vogal "e", como em "quero" ou "queda".','Um guerreiro em postura firme segurando uma espada de bambu (kendo).',4) on conflict (id) do nothing;
insert into public.characters (id,stroke_count,module_id,japanese_character,romaji,pronunciation,mnemonic,order_index) values ('hiragana-ko',2,'hiragana-linha-k','こ','ko','Pronúncia arredondada do "k" com a vogal "o", como em "copo" ou "coisa".','Dois peixes carpa (koi) nadando em círculos paralelos.',5) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-ai','hiragana-vogais','あい','ai','amor',ARRAY['o amor','amar']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-ie','hiragana-vogais','いえ','ie','casa',ARRAY['lar','a casa']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-ue','hiragana-vogais','うえ','ue','em cima',ARRAY['cima','acima','sobre']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-ao','hiragana-vogais','あお','ao','azul',ARRAY['o azul']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-oi','hiragana-vogais','おい','oi','sobrinho',ARRAY['o sobrinho']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-ii','hiragana-vogais','いい','ii','bom',ARRAY['boa','bem','legal']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-au','hiragana-vogais','あう','au','encontrar',ARRAY['encontro','se encontrar','conhecer','ver']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-uo','hiragana-vogais','うお','uo','peixe',ARRAY['o peixe']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-k-kao','hiragana-linha-k','かお','kao','rosto',ARRAY['face','o rosto']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-k-eki','hiragana-linha-k','えき','eki','estação',ARRAY['estação de trem','a estação']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-k-aki','hiragana-linha-k','あき','aki','outono',ARRAY['o outono']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-k-ike','hiragana-linha-k','いけ','ike','lago',ARRAY['lagoa','o lago']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-k-koe','hiragana-linha-k','こえ','koe','voz',ARRAY['a voz']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-k-akai','hiragana-linha-k','あかい','akai','vermelho',ARRAY['vermelha','cor vermelha']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-k-kioku','hiragana-linha-k','きおく','kioku','memória',ARRAY['lembrança','recordação']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-k-keiko','hiragana-linha-k','けいこ','keiko','treino',ARRAY['prática','ensaio']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-k-kikai','hiragana-linha-k','きかい','kikai','oportunidade',ARRAY['máquina','ocasião']::text[]) on conflict (id) do nothing;
insert into public.words (id,module_id,kana,romaji,meaning,aliases) values ('word-k-ookii','hiragana-linha-k','おおきい','ookii','grande',ARRAY['enorme']::text[]) on conflict (id) do nothing;
insert into public.exercises (id,module_id,slug,title,description,exercise_type,question_count,order_index,is_available) values ('ex-hiragana-vowels-romaji-to-char','hiragana-vogais','identificacao-hiragana','Reconhecimento de Caracteres','Veja o Romaji e selecione o caractere Hiragana correspondente no menor tempo possível.','romaji_to_char',8,1,true) on conflict (id) do nothing;
insert into public.exercises (id,module_id,slug,title,description,exercise_type,question_count,order_index,is_available) values ('ex-hiragana-vowels-char-to-romaji','hiragana-vogais','identificacao-romaji','Leitura em Romaji','Veja o caractere Hiragana e identifique a representação correta em Romaji com máxima precisão e agilidade.','char_to_romaji',8,2,true) on conflict (id) do nothing;
insert into public.exercises (id,module_id,slug,title,description,exercise_type,question_count,order_index,is_available) values ('ex-hiragana-vowels-mixed','hiragana-vogais','exercicio-misto','Desafio Misto de Vogais','Perguntas alternadas nos dois sentidos (Hiragana ↔ Romaji). Teste sua flexibilidade cognitiva instantânea.','mixed',12,3,true) on conflict (id) do nothing;
insert into public.exercises (id,module_id,slug,title,description,exercise_type,question_count,order_index,is_available) values ('ex-hiragana-vowels-words','hiragana-vogais','palavras-vogais','Palavras com Vogais','Leia palavras formadas só com as cinco vogais e escolha a leitura correta em Romaji.','word',10,4,true) on conflict (id) do nothing;
insert into public.exercises (id,module_id,slug,title,description,exercise_type,question_count,order_index,is_available) values ('ex-hiragana-k-char-romaji','hiragana-linha-k','leitura-linha-k','Leitura em Romaji (Linha K)','Veja o caractere Hiragana da Linha K e identifique a representação correta em Romaji com máxima agilidade.','char_to_romaji',10,1,true) on conflict (id) do nothing;
insert into public.exercises (id,module_id,slug,title,description,exercise_type,question_count,order_index,is_available) values ('ex-hiragana-k-romaji-char','hiragana-linha-k','identificacao-linha-k','Reconhecimento de Caracteres (Linha K)','Veja o Romaji da Linha K e selecione o caractere Hiragana correspondente no menor tempo possível.','romaji_to_char',10,2,true) on conflict (id) do nothing;
insert into public.exercises (id,module_id,slug,title,description,exercise_type,question_count,order_index,is_available) values ('ex-hiragana-k-words','hiragana-linha-k','palavras-linha-k','Palavras com Linha K e Vogais','Leia palavras formadas com caracteres da Linha K e Vogais e escolha a leitura correta em Romaji.','word',14,3,true) on conflict (id) do nothing;
insert into public.exercises (id,module_id,slug,title,description,exercise_type,question_count,order_index,is_available) values ('ex-hiragana-k-mixed','hiragana-linha-k','desafio-misto-linha-k','Desafio Misto da Linha K','Perguntas alternadas nos dois sentidos (Hiragana ↔ Romaji) e palavras com a Linha K.','mixed',16,4,true) on conflict (id) do nothing;
insert into public.stage_challenges (id,stage_id,slug,title,description,max_errors,is_available) values ('challenge-hiragana','hiragana','desafio-geral-hiragana','Desafio Geral — Hiragana','Responda o máximo de perguntas consecutivas que conseguir antes de cometer 3 erros. A cada módulo novo liberado, novos caracteres entram no sorteio.',3,true) on conflict (id) do nothing;
insert into public.stage_challenges (id,stage_id,slug,title,description,max_errors,time_limit_ms,is_available) values ('challenge-vogais-tempo','hiragana','modo-tempo-vogais','Modo Tempo — Vogais','Responda o máximo que conseguir em 60 segundos, com todos os tipos de exercício. O primeiro erro encerra a partida.',1,60000,true) on conflict (id) do nothing;
insert into public.stage_challenges (id,stage_id,slug,title,description,max_errors,time_limit_ms,is_available) values ('challenge-linha-k-tempo','hiragana','modo-tempo-linha-k','Modo Tempo — Linha K','Responda o máximo que conseguir em 60 segundos com conteúdos da Linha K e Vogais.',1,60000,true) on conflict (id) do nothing;
update public.characters set stroke_count=3 where id='hiragana-a';
update public.characters set stroke_count=2 where id='hiragana-i';
update public.characters set stroke_count=2 where id='hiragana-u';
update public.characters set stroke_count=2 where id='hiragana-e';
update public.characters set stroke_count=3 where id='hiragana-o';
update public.characters set stroke_count=3 where id='hiragana-ka';
update public.characters set stroke_count=4 where id='hiragana-ki';
update public.characters set stroke_count=1 where id='hiragana-ku';
update public.characters set stroke_count=3 where id='hiragana-ke';
update public.characters set stroke_count=2 where id='hiragana-ko';
update public.modules set is_available = true where id = 'hiragana-linha-k';
update public.stage_challenges set time_limit_ms = 60000 where id in ('challenge-vogais-tempo','challenge-linha-k-tempo');
insert into public.module_journey_configs (module_id,steps,bonus_coords) values ('hiragana-vogais','[{"key":"learn","number":1,"title":"Aprender os caracteres","description":"Conheça os caracteres e o que cada um representa.","coords":[491,745]},{"key":"questions","number":2,"title":"Perguntas e respostas","description":"Teste o que aprendeu com os caracteres.","exerciseId":"ex-hiragana-vowels-char-to-romaji","coords":[704,738]},{"key":"writing","number":3,"title":"Escrita dos caracteres","description":"Pratique o traçado de cada caractere.","coords":[880,685]},{"key":"romaji","number":4,"title":"Romaji para caractere","description":"Exercício inverso: leia o romaji e escolha o caractere.","exerciseId":"ex-hiragana-vowels-romaji-to-char","coords":[1048,619]},{"key":"words","number":5,"title":"Palavras com vogais","description":"Aplique tudo em palavras formadas só com vogais.","exerciseId":"ex-hiragana-vowels-words","coords":[1208,533]},{"key":"summit","number":6,"title":"Desafio final","description":"Teste final do módulo.","exerciseId":"ex-hiragana-vowels-mixed","coords":[1385,384]}]'::jsonb,'[1320,254]'::jsonb) on conflict (module_id) do nothing;
insert into public.module_journey_configs (module_id,steps,bonus_coords) values ('hiragana-linha-k','[{"key":"learn","number":1,"title":"Aprender Linha K","description":"Conheça か, き, く, け, こ e seus sons.","coords":[491,745]},{"key":"questions","number":2,"title":"Perguntas e respostas","description":"Teste sua leitura e audição dos caracteres da Linha K.","exerciseId":"ex-hiragana-k-char-romaji","coords":[704,738]},{"key":"writing","number":3,"title":"Caligrafia Linha K","description":"Pratique a ordem e precisão dos traços de cada caractere.","coords":[880,685]},{"key":"romaji","number":4,"title":"Romaji para caractere","description":"Exercício reverso com teclado virtual contendo Vogais e Linha K.","exerciseId":"ex-hiragana-k-romaji-char","coords":[1048,619]},{"key":"words","number":5,"title":"Palavras Linha K e Vogais","description":"Aprenda e monte palavras com 2, 3 e 4 hiraganas acumulados.","exerciseId":"ex-hiragana-k-words","coords":[1208,533]},{"key":"summit","number":6,"title":"Desafio final ⛩️","description":"Desafio definitivo no Portão Torii do Monte Fuji.","exerciseId":"ex-hiragana-k-mixed","coords":[1385,384]}]'::jsonb,'[1320,254]'::jsonb) on conflict (module_id) do nothing;

-- Match K node coordinates to the existing vowel journey, preserving its design.
update public.module_journey_configs k set steps = (select jsonb_agg(step || jsonb_build_object('coords', coalesce((select vstep->'coords' from public.module_journey_configs v, jsonb_array_elements(v.steps) vstep where v.module_id = 'hiragana-vogais' and vstep->>'key' = step->>'key'),step->'coords')) order by ord) from jsonb_array_elements(k.steps) with ordinality as nodes(step,ord)) where k.module_id = 'hiragana-linha-k';
-- Provision a draft and its exercises together; publication requires valid content.
create or replace function public.create_learning_module(p_module jsonb, p_exercises jsonb, p_steps jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.modules select * from jsonb_populate_record(null::public.modules, p_module);
  insert into public.exercises select * from jsonb_populate_recordset(null::public.exercises, p_exercises);
  insert into public.module_journey_configs(module_id, steps, bonus_coords)
    values(p_module->>'id', p_steps, '[1318,205]');
end;
$$;
revoke all on function public.create_learning_module(jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.create_learning_module(jsonb,jsonb,jsonb) to service_role;
