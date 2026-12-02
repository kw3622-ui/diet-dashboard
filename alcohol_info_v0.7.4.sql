-- v0.7.4 / diet-ai v0.0.28: 술의 양(종류·수·단위·ml·도수·소주 환산)을 기록마다 저장한다.
-- 새 칸 하나만 더한다. 예전 기록은 비어 있고(null), 화면·서버는 비어 있어도 동작한다.
alter table public.logs add column if not exists alcohol_info jsonb;
alter table public.logs drop constraint if exists logs_alcohol_info_object;
alter table public.logs add constraint logs_alcohol_info_object check (alcohol_info is null or jsonb_typeof(alcohol_info) = 'object');
comment on column public.logs.alcohol_info is '술의 양 {version, items:[{kind, amount, unit, ml, abv, unsure?}], totalMl, pureG, sojuBottles, source: text|ai|backfill}. RLS는 logs 그대로(본인 행만).';
