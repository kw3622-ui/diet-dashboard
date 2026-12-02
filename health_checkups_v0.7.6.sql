-- v0.7.6: 건강검진 결과(날짜와 항목 수치만). 이름·생년월일·주소·수검번호·PDF는 저장하지 않는다.
-- 앱의 입력 칸 또는 본인이 넣은 PDF를 Claude가 읽어 확인받은 뒤 넣는다. 본인 행만 다룬다(RLS).
create table if not exists public.health_checkups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  checkup_date date not null,
  items jsonb not null default '[]'::jsonb,
  note text,
  source text not null default 'form',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint health_checkups_items_array check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 80),
  constraint health_checkups_note_len check (note is null or char_length(note) <= 1000),
  constraint health_checkups_source check (source in ('form', 'pdf')),
  constraint health_checkups_one_per_day unique (user_id, checkup_date)
);
comment on table public.health_checkups is '건강검진 결과. items: [{key, name, value, unit, group, flag(normal|caution|high|low), ref?}]. 개인 식별 정보는 넣지 않는다.';
alter table public.health_checkups enable row level security;
drop policy if exists "health_checkups 본인 읽기" on public.health_checkups;
drop policy if exists "health_checkups 본인 추가" on public.health_checkups;
drop policy if exists "health_checkups 본인 수정" on public.health_checkups;
drop policy if exists "health_checkups 본인 삭제" on public.health_checkups;
create policy "health_checkups 본인 읽기" on public.health_checkups for select to authenticated using ((select auth.uid()) = user_id);
create policy "health_checkups 본인 추가" on public.health_checkups for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "health_checkups 본인 수정" on public.health_checkups for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "health_checkups 본인 삭제" on public.health_checkups for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.health_checkups from anon;
grant select, insert, update, delete on public.health_checkups to authenticated;
