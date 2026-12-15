-- =====================================================================
-- Thêm tiếng Trung: mỗi folder và mỗi từ thuộc một ngôn ngữ ('en' | 'zh').
-- Dữ liệu cũ mặc định là tiếng Anh.
-- =====================================================================

alter table public.folders
  add column language text not null default 'en' check (language in ('en', 'zh'));

alter table public.words
  add column language text not null default 'en' check (language in ('en', 'zh')),
  add column pinyin text not null default '',        -- "nǐ hǎo"
  add column han_viet text not null default '',      -- âm Hán Việt: "nhĩ hảo"
  add column traditional text not null default '',   -- chữ phồn thể (nếu khác giản thể)
  add column measure_word text not null default '',  -- lượng từ: "个 (gè)"
  add column hsk text;                                -- "1".."6", "7-9"

create index folders_user_lang_idx on public.folders (user_id, language);
create index words_user_lang_due_idx on public.words (user_id, language, due_at);

-- Folder phải thuộc cùng user VÀ cùng ngôn ngữ với từ
create or replace function public.check_word_folder_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.folder_id is not null and not exists (
    select 1 from public.folders f
    where f.id = new.folder_id and f.user_id = new.user_id and f.language = new.language
  ) then
    raise exception 'FOLDER_NOT_FOUND' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger words_check_folder_owner on public.words;
create trigger words_check_folder_owner
  before insert or update of folder_id, language on public.words
  for each row execute function public.check_word_folder_owner();

-- Folder con phải cùng ngôn ngữ với folder cha
create or replace function public.check_folder_parent_language()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.folders p
    where p.id = new.parent_id and p.user_id = new.user_id and p.language = new.language
  ) then
    raise exception 'PARENT_FOLDER_NOT_FOUND' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger folders_check_parent_language
  before insert or update of parent_id, language on public.folders
  for each row execute function public.check_folder_parent_language();
