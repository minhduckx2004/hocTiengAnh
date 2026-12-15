-- =====================================================================
-- Lexi — sổ từ vựng thông minh
-- Schema khởi tạo: folders, words, review/quiz logs, AI cache, allowlist
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Allowlist: chỉ email có trong bảng này mới đăng ký được.
--    Thêm email bằng SQL Editor:
--      insert into public.allowed_emails (email) values ('ban@example.com');
-- ---------------------------------------------------------------------
create table public.allowed_emails (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.allowed_emails enable row level security;
-- Không có policy nào => client không đọc/ghi được, chỉ admin (SQL Editor) quản lý.

create or replace function public.enforce_email_allowlist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.allowed_emails a where lower(a.email) = lower(new.email)
  ) then
    raise exception 'EMAIL_NOT_ALLOWED' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger enforce_email_allowlist
  before insert on auth.users
  for each row execute function public.enforce_email_allowlist();

-- ---------------------------------------------------------------------
-- 2. Folders (lồng nhau qua parent_id)
-- ---------------------------------------------------------------------
create table public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid references public.folders (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  emoji text not null default '📚',
  color text not null default 'violet',
  created_at timestamptz not null default now()
);
create index folders_user_idx on public.folders (user_id);
create index folders_parent_idx on public.folders (parent_id);

alter table public.folders enable row level security;
create policy "folders: owner select" on public.folders for select to authenticated using (user_id = (select auth.uid()));
create policy "folders: owner insert" on public.folders for insert to authenticated with check (user_id = (select auth.uid()));
create policy "folders: owner update" on public.folders for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "folders: owner delete" on public.folders for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 3. Words — mỗi user có bản sao riêng (sửa thoải mái không ảnh hưởng ai)
-- ---------------------------------------------------------------------
create table public.words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  folder_id uuid references public.folders (id) on delete set null,

  term text not null check (char_length(term) between 1 and 120),
  meaning_vi text not null default '',
  part_of_speech text not null default 'other',
  ipa_uk text not null default '',
  ipa_us text not null default '',
  audio_uk text,
  audio_us text,
  definition_en text not null default '',
  cefr text,
  examples jsonb not null default '[]'::jsonb,      -- [{en, vi}]
  cloze jsonb not null default '[]'::jsonb,         -- [{sentence, answer, vi}]
  word_family jsonb not null default '[]'::jsonb,   -- [{word, pos, meaning_vi}]
  synonyms text[] not null default '{}',
  antonyms text[] not null default '{}',
  collocations jsonb not null default '[]'::jsonb,  -- [{phrase, meaning_vi}]
  usage_note text not null default '',
  personal_note text not null default '',
  tags text[] not null default '{}',

  -- Spaced repetition (ts-fsrs card serialized)
  srs jsonb,
  due_at timestamptz not null default now(),
  srs_state smallint not null default 0,            -- 0 new, 1 learning, 2 review, 3 relearning
  stability real not null default 0,
  lapses int not null default 0,
  review_count int not null default 0,
  last_reviewed_at timestamptz,

  -- Quiz stats
  correct_count int not null default 0,
  wrong_count int not null default 0,
  is_hard boolean generated always as (
    (wrong_count + lapses) >= 2 and (wrong_count + 2 * lapses) > correct_count
  ) stored,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index words_user_due_idx on public.words (user_id, due_at);
create index words_user_folder_idx on public.words (user_id, folder_id);
create index words_user_term_idx on public.words (user_id, lower(term));

alter table public.words enable row level security;
create policy "words: owner select" on public.words for select to authenticated using (user_id = (select auth.uid()));
create policy "words: owner insert" on public.words for insert to authenticated with check (user_id = (select auth.uid()));
create policy "words: owner update" on public.words for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "words: owner delete" on public.words for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger words_touch_updated_at
  before update on public.words
  for each row execute function public.touch_updated_at();

-- Folder phải thuộc cùng user với từ
create or replace function public.check_word_folder_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.folder_id is not null and not exists (
    select 1 from public.folders f where f.id = new.folder_id and f.user_id = new.user_id
  ) then
    raise exception 'FOLDER_NOT_FOUND' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger words_check_folder_owner
  before insert or update of folder_id on public.words
  for each row execute function public.check_word_folder_owner();

-- ---------------------------------------------------------------------
-- 4. Logs: ôn flashcard và làm quiz (dùng cho thống kê / chuỗi ngày)
-- ---------------------------------------------------------------------
create table public.review_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  word_id uuid not null references public.words (id) on delete cascade,
  rating smallint not null check (rating between 1 and 4),
  created_at timestamptz not null default now()
);
create index review_logs_user_time_idx on public.review_logs (user_id, created_at desc);

alter table public.review_logs enable row level security;
create policy "review_logs: owner select" on public.review_logs for select to authenticated using (user_id = (select auth.uid()));
create policy "review_logs: owner insert" on public.review_logs for insert to authenticated with check (user_id = (select auth.uid()));

create table public.quiz_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  word_id uuid not null references public.words (id) on delete cascade,
  mode text not null check (mode in ('meaning-to-word', 'word-to-meaning', 'cloze')),
  correct boolean not null,
  created_at timestamptz not null default now()
);
create index quiz_attempts_user_time_idx on public.quiz_attempts (user_id, created_at desc);

alter table public.quiz_attempts enable row level security;
create policy "quiz_attempts: owner select" on public.quiz_attempts for select to authenticated using (user_id = (select auth.uid()));
create policy "quiz_attempts: owner insert" on public.quiz_attempts for insert to authenticated with check (user_id = (select auth.uid()));

-- Ghi kết quả quiz + cập nhật bộ đếm đúng/sai trong 1 lần gọi
create or replace function public.record_quiz_results(p_results jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.quiz_attempts (user_id, word_id, mode, correct)
  select auth.uid(), (r ->> 'word_id')::uuid, r ->> 'mode', (r ->> 'correct')::boolean
  from jsonb_array_elements(p_results) as r;

  update public.words w
  set correct_count = w.correct_count + agg.c,
      wrong_count = w.wrong_count + agg.wr
  from (
    select (r ->> 'word_id')::uuid as word_id,
           count(*) filter (where (r ->> 'correct')::boolean) as c,
           count(*) filter (where not (r ->> 'correct')::boolean) as wr
    from jsonb_array_elements(p_results) as r
    group by 1
  ) agg
  where w.id = agg.word_id and w.user_id = auth.uid();
end;
$$;

-- Các ngày có hoạt động (giờ Việt Nam) trong N ngày gần nhất
create or replace function public.activity_days(p_days int default 60)
returns table (day date, reviews bigint, quizzes bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with r as (
    select (created_at at time zone 'Asia/Ho_Chi_Minh')::date as day, count(*) as n
    from public.review_logs
    where user_id = auth.uid() and created_at > now() - make_interval(days => p_days)
    group by 1
  ),
  q as (
    select (created_at at time zone 'Asia/Ho_Chi_Minh')::date as day, count(*) as n
    from public.quiz_attempts
    where user_id = auth.uid() and created_at > now() - make_interval(days => p_days)
    group by 1
  )
  select coalesce(r.day, q.day) as day,
         coalesce(r.n, 0) as reviews,
         coalesce(q.n, 0) as quizzes
  from r full outer join q on r.day = q.day
  order by 1 desc;
$$;

-- ---------------------------------------------------------------------
-- 5. Kho từ điển dùng chung (cache kết quả AI) — key = từ|nghĩa đã chuẩn hoá
-- ---------------------------------------------------------------------
create table public.dictionary_cache (
  key text primary key,
  term text not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.dictionary_cache enable row level security;
create policy "dictionary_cache: read" on public.dictionary_cache for select to authenticated using (true);
create policy "dictionary_cache: insert" on public.dictionary_cache for insert to authenticated with check (true);

-- ---------------------------------------------------------------------
-- 6. Hạn mức AI mỗi ngày (chống tiêu quá tay credit)
-- ---------------------------------------------------------------------
create table public.ai_usage (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null default current_date,
  words int not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;
create policy "ai_usage: owner select" on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

-- Trừ hạn mức (p_words > 0) hoặc hoàn lại (p_words < 0). Trả về false nếu vượt giới hạn.
create or replace function public.consume_ai_quota(p_words int, p_limit int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_used int;
begin
  if v_uid is null then
    return false;
  end if;

  insert into public.ai_usage (user_id, day, words)
  values (v_uid, current_date, 0)
  on conflict (user_id, day) do nothing;

  select words into v_used
  from public.ai_usage
  where user_id = v_uid and day = current_date
  for update;

  if p_words > 0 and v_used + p_words > p_limit then
    return false;
  end if;

  update public.ai_usage
  set words = greatest(0, words + p_words)
  where user_id = v_uid and day = current_date;

  return true;
end;
$$;

revoke execute on function public.consume_ai_quota(int, int) from public, anon;
grant execute on function public.consume_ai_quota(int, int) to authenticated;
revoke execute on function public.record_quiz_results(jsonb) from public, anon;
grant execute on function public.record_quiz_results(jsonb) to authenticated;
revoke execute on function public.activity_days(int) from public, anon;
grant execute on function public.activity_days(int) to authenticated;
