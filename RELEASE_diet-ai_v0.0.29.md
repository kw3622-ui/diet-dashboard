# diet-ai v0.0.29: 화면에서 고친 술의 양 유지

v0.0.28을 바탕으로 합니다. 화면 v0.7.9와 함께 씁니다. DB 변경은 없습니다. AI 호출 수는 그대로입니다.

## 바뀐 점

- 기록 수정(reanalyze) 때 저장된 `alcohol_info`도 읽습니다.
- 저장된 값이 화면에서 고친 것(`source: "manual"`)이고 기록 내용(글·메모·종류)이 그대로면(날짜·시간만 바꾼 경우 등), 글에서 다시 읽지 않고 고친 값을 그대로 둡니다. 이때 `is_alcohol`도 true로 둡니다.
- 글이나 메모를 바꾸면 지금처럼 글에서 다시 읽습니다(새로 적은 양이 우선).
- 새 기록(analyze)은 바뀌지 않았습니다.

## 검증

- `tests/alcohol-edit-v0.7.9.cjs`: 서버 항목 통과(저장된 값 읽기, 유지 조건, 새 기록 경로 그대로).
- `tests/alcohol-v0.0.28.cjs`, `tests/edit-photos-v0.0.27.cjs`를 v0.0.29로 실행: 모두 통과.

## 배포

```
npx.cmd supabase functions deploy diet-ai --project-ref nppkwxwzbyhfwsmdudge --use-api --workdir .claude/deploy
```

배포 뒤 올라간 코드가 `diet-ai_v0.0.29.ts`와 같은지 확인합니다.

## 배포 기록

- 2026-12-04 배포. 받아 본 코드가 `diet-ai_v0.0.29.ts`와 같음, 로그인 없는 요청 401.

## 되돌리기

- `diet-ai_v0.0.28.ts`를 다시 배포합니다. 고친 값은 DB에 남고, 기록을 수정할 때만 글에서 다시 읽힙니다.
