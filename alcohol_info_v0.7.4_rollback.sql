-- alcohol_info_v0.7.4.sql 되돌리기. 저장된 술의 양도 함께 사라진다(음주 여부 is_alcohol은 그대로).
alter table public.logs drop constraint if exists logs_alcohol_info_object;
alter table public.logs drop column if exists alcohol_info;
