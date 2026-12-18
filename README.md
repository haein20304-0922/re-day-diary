# Re:Day
공개 Plan Do See 다이어리입니다. 로그인 없이 누구나 데이터를 열람·변경·내보내기 할 수 있습니다. 개인정보를 입력하지 마세요. 삭제한 계획과 할 일도 전체 JSON에는 남습니다.

## 빌드
Windows Node 24와 tar.exe를 사용합니다. .openai/hosting.json에 {"project_id":"발급받은 ID","d1":"DB","r2":null}을 작성합니다.
node tests.mjs로 메모리 SQLite를 검증하고 node scripts/build.mjs로 빌드합니다. Cloudflare Worker 진입점은 dist/server/index.js입니다. D1 DB 바인딩에 drizzle 파일을 번호 순서대로 한 번씩 적용합니다. Sites에서는 배포 시 자동 적용합니다.
스키마는 contracts/pds-schema-v2.json에 있습니다. 데이터는 소스에 포함되지 않습니다.

## 사용
계획을 저장하고 할 일을 추가한 뒤 각 할 일에서 실행 기록을 남기세요. 완료 상태는 실행 기록과 별도입니다. 회고 통계의 기간은 마감일 기준입니다. 회고에 개선점을 저장하고 새 계획에 반영을 선택한 뒤 다음 계획을 저장하세요.
목표 달성은 계획 카드의 성공 기준 옆에서 체크하거나 취소합니다. 목표 달성 여부는 할 일 완료 수와 실행 시간에 합산되지 않습니다.

## 공개 사이트

[re:day 다이어리 열기](https://haru-galpi-6pds.biglime64.chatgpt.site/)
