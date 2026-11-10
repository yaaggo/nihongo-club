begin;
create table public.flashcard_review_receipts(
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  word_id text not null references public.words(id) on delete cascade,
  correct boolean not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);
create index flash_review_receipts_user_idx on public.flashcard_review_receipts(user_id);
create index flash_review_receipts_word_idx on public.flashcard_review_receipts(word_id);
alter table public.flashcard_review_receipts enable row level security;
revoke all on public.flashcard_review_receipts from public,anon,authenticated;
grant all on public.flashcard_review_receipts to service_role;
create function public.record_flashcard_review_once(p_id uuid,p_user_id uuid,p_word_id text,p_correct boolean) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare saved public.flashcard_review_receipts; result jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('flash-review:'||p_id::text));
  select * into saved from public.flashcard_review_receipts where id=p_id;
  if found then
    if saved.user_id<>p_user_id or saved.word_id<>p_word_id or saved.correct<>p_correct then raise exception 'review_conflict' using errcode='23505';end if;
    return saved.result;
  end if;
  perform pg_advisory_xact_lock(hashtext('flash-stat:'||p_user_id::text||':'||p_word_id));
  result:=public.record_flashcard_review(p_user_id,p_word_id,p_correct);
  insert into public.flashcard_review_receipts(id,user_id,word_id,correct,result) values(p_id,p_user_id,p_word_id,p_correct,result);
  return result;
end $$;
revoke all on function public.record_flashcard_review_once(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.record_flashcard_review_once(uuid,uuid,text,boolean) to service_role;
commit;
