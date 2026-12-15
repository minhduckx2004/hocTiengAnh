-- Kho từ vựng có sẵn theo chủ đề — dùng chung cho mọi người, chỉ đọc.
-- Người dùng bấm "Thêm vào sổ" thì từ được chép sang bảng words của riêng họ
-- (kèm folder cùng tên), từ đó ôn bằng flashcard/quiz như từ tự thêm.
-- Dữ liệu được nạp ở migration seed_decks ngay sau.

create table public.decks (
  slug text primary key,
  language text not null check (language in ('en', 'zh')),
  title text not null check (char_length(title) between 1 and 60),
  emoji text not null default '📚',
  color text not null default 'violet',
  description text not null default '',
  position int not null default 0,
  -- Danh sách từ theo thứ tự thông dụng: trang danh sách dùng để tính tiến độ
  -- mà không phải tải chi tiết của hàng nghìn từ.
  terms text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index decks_language_idx on public.decks (language, position);

create table public.deck_words (
  deck_slug text not null references public.decks (slug) on update cascade on delete cascade,
  position int not null,
  -- Nội dung đầy đủ như một dòng words (term, meaning_vi, ví dụ, họ từ…)
  content jsonb not null check (jsonb_typeof(content) = 'object' and content ? 'term'),
  primary key (deck_slug, position)
);

alter table public.decks enable row level security;
alter table public.deck_words enable row level security;

-- Ai đăng nhập cũng đọc được; không có policy ghi nên chỉ migration mới sửa được.
create policy "decks: read" on public.decks for select to authenticated using (true);
create policy "deck_words: read" on public.deck_words for select to authenticated using (true);
