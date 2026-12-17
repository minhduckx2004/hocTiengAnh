-- Giáo viên AI: người dùng tải tài liệu lên, AI chia chương, giảng từng chương,
-- trả lời câu hỏi và ra quiz. Mọi bảng đều riêng của từng người (RLS).

-- ---------------------------------------------------------------------
-- 1. Hạn mức theo ngày: số tài liệu tải lên và số câu hỏi chat
-- ---------------------------------------------------------------------
alter table public.ai_usage
  add column docs int not null default 0,
  add column chats int not null default 0;

-- Trừ (p_amount > 0) hoặc hoàn lại (p_amount < 0) một bộ đếm. Trả về false nếu vượt giới hạn.
create or replace function public.consume_ai_counter(p_kind text, p_amount int, p_limit int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_used int;
begin
  if v_uid is null or p_kind not in ('docs', 'chats') then
    return false;
  end if;

  insert into public.ai_usage (user_id, day)
  values (v_uid, current_date)
  on conflict (user_id, day) do nothing;

  if p_kind = 'docs' then
    select docs into v_used from public.ai_usage where user_id = v_uid and day = current_date for update;
  else
    select chats into v_used from public.ai_usage where user_id = v_uid and day = current_date for update;
  end if;

  if p_amount > 0 and v_used + p_amount > p_limit then
    return false;
  end if;

  if p_kind = 'docs' then
    update public.ai_usage set docs = greatest(0, docs + p_amount) where user_id = v_uid and day = current_date;
  else
    update public.ai_usage set chats = greatest(0, chats + p_amount) where user_id = v_uid and day = current_date;
  end if;
  return true;
end;
$$;

revoke execute on function public.consume_ai_counter(text, int, int) from public, anon;
grant execute on function public.consume_ai_counter(text, int, int) to authenticated;

-- ---------------------------------------------------------------------
-- 2. Tài liệu
-- ---------------------------------------------------------------------
create table public.teacher_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  file_name text not null default '',
  -- text: đã trích được chữ (Word, PDF có chữ); pdf: PDF dạng ảnh scan, gửi nguyên trang cho AI
  source_kind text not null check (source_kind in ('text', 'pdf')),
  subject text not null default '',
  doc_language text not null default 'other' check (doc_language in ('en', 'zh', 'vi', 'other')),
  summary text not null default '',
  created_at timestamptz not null default now()
);
create index teacher_documents_user_idx on public.teacher_documents (user_id, created_at desc);

-- Nội dung gốc để tách riêng, danh sách tài liệu không phải tải phần nặng
create table public.teacher_sources (
  document_id uuid primary key references public.teacher_documents (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocks jsonb,      -- source_kind = text: mảng các đoạn văn
  pdf_base64 text,   -- source_kind = pdf: file PDF gốc
  page_count int
);

-- ---------------------------------------------------------------------
-- 3. Chương, bài giảng, quiz
-- ---------------------------------------------------------------------
create table public.teacher_chapters (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.teacher_documents (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position int not null,
  title text not null,
  summary text not null default '',
  -- Phạm vi của chương: số thứ tự đoạn (text) hoặc số trang (pdf), tính cả hai đầu, bắt đầu từ 1
  start_ref int not null,
  end_ref int not null check (end_ref >= start_ref),
  lesson text,
  lesson_at timestamptz,
  quiz jsonb,
  opened_at timestamptz,
  best_score int check (best_score between 0 and 100),
  unique (document_id, position)
);

create table public.teacher_messages (
  id bigint generated always as identity primary key,
  chapter_id uuid not null references public.teacher_chapters (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 40000),
  created_at timestamptz not null default now()
);
create index teacher_messages_chapter_idx on public.teacher_messages (chapter_id, id);

create table public.teacher_quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.teacher_chapters (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  score int not null check (score between 0 and 100),
  correct int not null,
  total int not null,
  answers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index teacher_quiz_attempts_chapter_idx on public.teacher_quiz_attempts (chapter_id, created_at desc);

-- ---------------------------------------------------------------------
-- 4. RLS: chỉ chủ sở hữu, và bản ghi con phải trỏ tới bản ghi cha của chính mình
-- ---------------------------------------------------------------------
alter table public.teacher_documents enable row level security;
alter table public.teacher_sources enable row level security;
alter table public.teacher_chapters enable row level security;
alter table public.teacher_messages enable row level security;
alter table public.teacher_quiz_attempts enable row level security;

create policy "teacher_documents: owner" on public.teacher_documents for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "teacher_sources: owner" on public.teacher_sources for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.teacher_documents d where d.id = document_id and d.user_id = (select auth.uid()))
  );

create policy "teacher_chapters: owner" on public.teacher_chapters for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.teacher_documents d where d.id = document_id and d.user_id = (select auth.uid()))
  );

create policy "teacher_messages: owner" on public.teacher_messages for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.teacher_chapters c where c.id = chapter_id and c.user_id = (select auth.uid()))
  );

create policy "teacher_quiz_attempts: owner" on public.teacher_quiz_attempts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.teacher_chapters c where c.id = chapter_id and c.user_id = (select auth.uid()))
  );
