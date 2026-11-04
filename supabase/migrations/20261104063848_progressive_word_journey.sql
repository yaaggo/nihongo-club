-- Version assessments instead of mixing records from tests of different lengths.
-- Existing attempts and student history are retained on the archived exercise IDs.
insert into public.exercises (id, module_id, slug, title, description, exercise_type, question_count, order_index, is_available)
select 'ex-hiragana-vowels-words-speedrun', module_id, 'palavras-contra-o-tempo', 'Palavras contra o tempo',
  'Leitura, significado, montagem e audição de palavras, com dificuldade crescente e cronômetro.', 'word', 16, 3, true
from public.exercises where id = 'ex-hiragana-vowels-words' on conflict (id) do nothing;
insert into public.exercises (id, module_id, slug, title, description, exercise_type, question_count, order_index, is_available)
select 'ex-hiragana-k-words-speedrun', module_id, 'palavras-contra-o-tempo', 'Palavras contra o tempo',
  'Vocabulário acumulado: leitura, significado, montagem e audição com cronômetro.', 'word', 20, 3, true
from public.exercises where id = 'ex-hiragana-k-words' on conflict (id) do nothing;
insert into public.exercises (id, module_id, slug, title, description, exercise_type, question_count, order_index, is_available)
select 'ex-hiragana-vowels-final', module_id, 'desafio-final-progressivo', 'Desafio final',
  '32 questões cumulativas em quatro níveis de dificuldade crescente.', 'mixed', 32, 4, true
from public.exercises where id = 'ex-hiragana-vowels-mixed' on conflict (id) do nothing;
insert into public.exercises (id, module_id, slug, title, description, exercise_type, question_count, order_index, is_available)
select 'ex-hiragana-k-final', module_id, 'desafio-final-progressivo', 'Desafio final',
  '40 questões cumulativas: Linha K, vogais e palavras, em quatro níveis.', 'mixed', 40, 4, true
from public.exercises where id = 'ex-hiragana-k-mixed' on conflict (id) do nothing;

-- Preserve custom titles, other nodes, bonus placement and module metadata.
do $$
declare
  config record;
  step jsonb;
  new_steps jsonb;
  timed_id text;
  final_id text;
  has_timed boolean;
begin
  for config in select * from public.module_journey_configs
    where module_id in ('hiragana-vogais', 'hiragana-linha-k') loop
    timed_id := case config.module_id when 'hiragana-vogais' then 'ex-hiragana-vowels-words-speedrun' else 'ex-hiragana-k-words-speedrun' end;
    final_id := case config.module_id when 'hiragana-vogais' then 'ex-hiragana-vowels-final' else 'ex-hiragana-k-final' end;
    new_steps := '[]'::jsonb;
    select exists(select 1 from jsonb_array_elements(config.steps) s where s->>'key' = 'words_speedrun') into has_timed;
    for step in select value from jsonb_array_elements(config.steps) loop
      if step->>'key' = 'words' then
        new_steps := new_steps || jsonb_build_array((step - 'exerciseId') || jsonb_build_object('description', 'Pratique leitura, significado, montagem e audição de palavras, sem cronômetro.'));
        if not has_timed then
          new_steps := new_steps || jsonb_build_array(jsonb_build_object(
            'key', 'words_speedrun', 'number', 6, 'title', 'Palavras contra o tempo',
            'description', 'Teste de palavras com cronômetro e dificuldade crescente.',
            'exerciseId', timed_id, 'coords', jsonb_build_array(1310,455)));
        end if;
      elsif step->>'key' = 'words_speedrun' then
        new_steps := new_steps || jsonb_build_array(step || jsonb_build_object('exerciseId', timed_id));
      elsif step->>'key' = 'summit' then
        new_steps := new_steps || jsonb_build_array(step || jsonb_build_object('exerciseId', final_id, 'coords', jsonb_build_array(1380,380)));
      else
        new_steps := new_steps || jsonb_build_array(step);
      end if;
    end loop;
    select jsonb_agg(node || jsonb_build_object('number', position) order by position)
      into new_steps from jsonb_array_elements(new_steps) with ordinality as nodes(node, position);
    update public.module_journey_configs set steps = new_steps, updated_at = now() where module_id = config.module_id;
  end loop;
end;
$$;

update public.exercises set is_available = false where id in (
  'ex-hiragana-vowels-words', 'ex-hiragana-k-words',
  'ex-hiragana-vowels-mixed', 'ex-hiragana-k-mixed'
);
