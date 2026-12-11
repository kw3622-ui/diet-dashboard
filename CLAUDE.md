# diet-dashboard 작업 규칙

## 1. 토큰 절약 및 탐색 제한 (최우선)
- `PROGRESS.md`, `WORKOUT_COACH_PLAN.md`는 시작 시 무조건 읽지 말고, 진행 상황 확인이나 운동 코치 설계 요청 시에만 읽는다.
- 과거 시험판(`index_v*.html` 중 이전 버전), 롤백 파일(`index_rollback_*.html`), `RELEASE_*.md`, `exercise_library_v1.json` 내부는 절대 읽지 않는다.
- 코드 수정 후 `node tools/serve.cjs` 서버 실행, 미리보기·브라우저 확인은 하지 않는다. 실행과 브라우저(F5) 확인은 사용자가 직접 한다.
- 검사는 고친 기능의 `node tests/해당검사.cjs` **1개만** 돌리고 출력은 마지막 몇 줄만 본다(`| tail -5`). 검사 전체 실행·버전 간 비교는 사용자가 요청할 때만.
- 전역 CLAUDE.md 3번(1,000줄 넘으면 파일 나누기)은 이 프로젝트에 적용하지 않는다. 화면 부품이 JSX(브라우저 Babel)라 일반 `<script>`로 뗄 수 없고, 예전 검사가 html 안의 구역을 잘라 실행한다. 큰 파일은 통째로 읽지 말고 grep으로 필요한 부분만 읽는다.

## 2. 대화 및 설계 모드
- 메시지에 `%%` 또는 `(구현아님)`이 있으면 파일 수정 없이 검토 의견·설계안만 먼저 제시하고 확인을 기다린다.
- 선택 사항은 권장안을 함께 제시한다.

## 3. 파일 구조 및 버전 관리
- GitHub Pages(`main` 브랜치 직접 작업, 빌드 없음) 기반 React-in-HTML PWA다.
- **운영 화면**: `index.html` / **시험판**: `index_vX.Y.Z.html` (이전 시험판을 복사해 새 버전으로 생성).
- 운영 교체 시에만 기존 운영 파일을 `index_rollback_pre_vX.Y.Z.html`로 백업하고, `APP_VERSION`과 `version.json`을 함께 올린다.
- **서버(Edge Function `diet-ai`)**: `diet-ai_vX.Y.Z.ts`로 관리하며, 배포용 `.claude/deploy/supabase/functions/diet-ai/index.ts`에 복사한다.
- **DB**: `이름_vX.Y.Z.sql`과 `이름_vX.Y.Z_rollback.sql`을 함께 작성한다.
- 버전 작업 완료 시 `RELEASE_vX.Y.Z.md` 또는 `RELEASE_diet-ai_vX.Y.Z.md`에 변경점·되돌리기를 짧게 기록한다.

## 4. 코딩 필수 제약 (기존 테스트 호환)
- 페이지 상단 도우미 함수 구역(`const formatExerciseSet` ~ `// ★ v0.3.8 항목별 근거`)에는 **JSX를 절대 넣지 않는다**.
- React 훅(`useMemo` 등)은 `if` 분기 안에 두지 않는다.

## 5. 사전 확인 필수 항목 (임의 실행 금지)
- **서버 배포**, **DB 변경**, **예전 기록 일괄 처리**, **운영 `index.html` 교체**는 반드시 사전 확인을 받는다.
- 서버 배포는 확인을 받은 뒤 Claude가 명령줄로 한다(`.claude/deploy`에서 `npx.cmd supabase functions deploy diet-ai --remote=nppkwxwzbyhfwsmdudge --use-api --yes`). 대조는 `get_edge_function`(코드 전체가 대화에 들어옴) 대신 임시 폴더에 `npx.cmd supabase functions download diet-ai --remote=nppkwxwzbyhfwsmdudge --use-api`로 받아 `diff`로 버전 파일과 비교하고 "같음/다름"만 본다. 배포 전에도 같은 방법으로 올라가 있는 코드가 이전 버전과 같은지 확인한다.
- 실제 계정 데이터(장소 목록 등)는 건드리지 않으며, 시험용 임시 데이터는 확인 후 삭제하고 보고한다.

## 6. Git 커밋 규칙
- 사용자가 "커밋하고 push"라고 지시할 때만 아래 형식으로 실행하고 파일 내용은 다시 읽지 않는다.
  `git -c user.name="kw3622-ui" -c user.email="243304182+kw3622-ui@users.noreply.github.com" commit` (한국어 요약 메시지 + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`)

## 7. 서비스 도메인 원칙
- 칼로리 개념은 앱 전체에서 다루지 않는다.
- Gemini API는 무료 등급이므로 규칙 기반 처리를 우선하고, 실패해도 앱이 정상 작동하게 만든다. 개인정보(이름·계정·질환) 최소화 및 의학적 진단·치료 조언 금지.
