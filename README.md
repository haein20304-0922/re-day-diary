# re:day · T07

[최종 T06 커밋](https://github.com/haein20304-0922/re-day-diary/commit/64d8826a6d6fcc72359754330551edca25d64365)에서 이어지는 개인 다이어리입니다. [6번 공개 앱](https://haru-galpi-6pds.biglime64.chatgpt.site/)과 DB를 분리했습니다.

## 실행

Node.js 24에서 npm test로 테스트하고 npm run dev로 로컬 미리보기를 엽니다. 별도 패키지는 필요 없습니다. 미리보기는 임시 SQLite를 사용하고 15분 뒤 종료됩니다. npm run build는 dist/server/index.js를 생성합니다. 호스팅에는 전용 D1 바인딩 DB와 .openai/hosting.json의 별도 프로젝트 식별자가 필요합니다. drizzle/meta/_journal.json 순서대로 SQL을 적용하세요. 기존 T06 테이블은 이력 호환용이며 T07은 accounts와 sessions만 사용합니다.

## 이전과 관찰

가입 후 설정에서 ‘6번 기록 가져오기’를 눌러 본인이 보관한 6번 전체 JSON을 선택하세요. 기존 계정 내 데이터에 한 번만 복사하며 공개 원본은 유지됩니다. 원본에 없는 새 UUID를 발급하고 연결을 다시 구성합니다. 제출자 데이터나 인증값은 소스에 포함하지 않습니다. 설정에서 본인 자료를 JSON 한 파일로 내려받을 수 있습니다. 계정 삭제는 자료와 세션까지 제거합니다.

‘5일 관찰’에서 질문과 단위, 규칙을 확인한 뒤 실제 오늘의 합계를 저장합니다. 예시 편집은 연습 전용입니다. 2일차 기록 후 규칙 변경을 확정하고 3일차를 시작합니다. 과정 기록 사이트에도 별도로 기록해야 합니다. [인증 구현과 검증](AUTH.md)을 참고하세요.
