-- food_labels_v0.8.1.sql 되돌리기. 저장된 이름표도 함께 사라진다(음식 목록 ingredients는 그대로).
alter table public.logs drop constraint if exists logs_food_labels_object;
alter table public.logs drop column if exists food_labels;
