-- v0.8.1 / diet-ai v0.0.30: 사진 속 음식 이름표(이름·위치·먹은 양)를 기록마다 저장한다.
-- 새 칸 하나만 더한다. 예전 기록은 비어 있고(null), 화면·서버는 비어 있어도 동작한다.
alter table public.logs add column if not exists food_labels jsonb;
alter table public.logs drop constraint if exists logs_food_labels_object;
alter table public.logs add constraint logs_food_labels_object check (
  food_labels is null or (
    jsonb_typeof(food_labels) = 'object'
    and jsonb_typeof(coalesce(food_labels->'items', '[]'::jsonb)) = 'array'
    and jsonb_array_length(coalesce(food_labels->'items', '[]'::jsonb)) <= 40
    and pg_column_size(food_labels) <= 16000
  )
);
comment on column public.logs.food_labels is '사진 속 음식 이름표 {version, source: ai|manual, items:[{name, photo, box:[ymin,xmin,ymax,xmax](0~1000), eaten: all|half|little|none|null}]}. RLS는 logs 그대로(본인 행만).';
