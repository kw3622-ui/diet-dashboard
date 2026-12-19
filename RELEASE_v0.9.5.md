# v0.9.5 — 월간 캘린더 병수 글자 작게 + 운영 반영 (2026-12-19, v0.9.1~v0.9.4 함께)

## 바뀐 것
- 월간 캘린더 술 병수 알약 글자 11px → 10px(여백·높이도 살짝 줄임).
- 이번 운영 반영에 함께 들어간 것: v0.9.1(현황판 정리: 혈압·혈당 표, 7일 줄표, 월간 요약·큰 캘린더, 목표 맨 아래, 부위별 운동 균형 → 운동 탭), v0.9.2·v0.9.3(캘린더 초록 칸·주황 병수), v0.9.4(월간 표 펼친 주 구분). 각 `RELEASE_v0.9.1.md`~`RELEASE_v0.9.4.md`.
- DB·서버 변경 없음.

## 운영 교체 (2026-12-19)
- `index.html` ← `index_v0.9.5.html`, `version.json` 0.9.5. `node tests/new-version-v0.8.3.cjs index.html` 통과.

## 검사
- `node tests/calendar-v0.9.5.cjs`

## 되돌리기
- `index_rollback_pre_v0.9.5.html`(v0.9.0)을 `index.html`로 복사하고 `version.json`을 0.9.0으로.
