# T07 인증 구현 설명서

## ① 무엇으로 붙였나
가입과 로그인, 세션 발급과 폐기, 소유권 검사를 Worker에서 직접 구현했습니다. 비밀번호는 Web Crypto API의 PBKDF2-HMAC-SHA-256으로 처리합니다. 서버 런타임 내장 API를 사용하며 별도 인증 패키지는 없습니다. 로컬 검증 환경은 Node.js 24.24.0과 내장 SQLite입니다.

## ② 왜 골랐나
기존 Worker와 D1을 유지하며 추가 로그인 서비스 없이 계정별 저장과 로그아웃을 확인할 수 있습니다. 외부 OAuth는 심사자가 별도 서비스 계정을 사용해야 하므로 선택하지 않았습니다. PBKDF2는 설치 없이 런타임 내장 구현을 사용하고 매번 다른 16바이트 무작위 소금을 적용할 수 있습니다. 알고리즘 자체를 직접 구현하지 않았습니다.

## ③ 어디를 어떻게 고쳤나
- 가입은 personal.js의 auth.onsubmit에서 POST /join으로 보냅니다. worker/index.js의 handle은 아이디를 소문자로 정규화하고 hash로 처리한 뒤 accounts에 저장합니다. UNIQUE 제약으로 중복을 막습니다.
- 로그인은 동일한 폼에서 POST /login으로 요청합니다. 존재하지 않는 아이디와 비밀번호 불일치의 오류는 같습니다. 성공하면 32바이트 무작위 토큰을 Secure, HttpOnly, SameSite=Lax, Path=/ 쿠키로 전달합니다. 서버는 다이제스트만 저장하고 발급 후 8시간에 만료합니다. URL이나 로컬 저장소에 토큰을 쓰지 않습니다.
- 로그아웃은 personal.js의 accountAction에서 POST /logout을 호출합니다. 서버의 sessions 행과 쿠키를 없앱니다. 비밀번호 변경 시 해당 계정의 모든 세션을 폐기합니다.
- 조회는 app.js의 load → GET /api → worker/index.js의 handle입니다. 세션을 계정과 조인해 본인 문서만 가져옵니다. GET /api/plan/{id}는 entitled로 소유 문서를 확인합니다. POST /api도 mutate에서 본인 자료만 찾고 계정 ID, 세션, revision을 다시 대조한 뒤 업데이트합니다. 전체 목록과 내보내기도 동일하게 제한합니다. 각 계정의 diary 문서에 T06 관계를 유지합니다. 스키마는 drizzle/0003_accounts.sql에 있습니다.

## ④ 안 열리는 것을 확인한 기록
아래 결과는 tests.mjs에서 일회용 두 계정 A와 B를 만들고 동일 Worker의 로컬 SQLite 환경에서 얻었습니다. 각 계정에 계획과 할 일을 하나씩 만들었습니다. 계정 이름은 test_aaa와 test_bbb입니다. 원문 비밀번호와 세션은 남기지 않았습니다.

| 점검 | 정상 요청 | 비교 요청과 결과 |
|---|---|---|
| 가입 | POST /join 201 | 같은 ID로 재가입 409 |
| 로그인 | POST /login 200 | 틀린 암호와 미등록 ID 모두 401, 같은 오류 |
| 미인증 | 본인 쿠키로 GET /api 200 | 쿠키 없이 GET /api, 단건 조회와 /export.json 모두 401 |
| 세션 폐기 | GET /api 200 | POST /logout 뒤 동일 쿠키로 GET /api 401. 비밀번호 변경 후 이전 쿠키도 401 |
| 소유권 | 각 계정 자신의 목록 조회와 계획 수정 200 | A→B 및 B→A 계획 읽기·수정·삭제 요청이 각각 404 |

양방향 모두 GET /api/plan/{상대 계획 ID}, POST /api의 plan 수정과 remove 삭제가 동일한 404 ‘기록을 찾을 수 없어요.’로 끝났습니다. 상대 계정의 자료는 거절 전후 계획 1건, 할 일 1건이며 전체 응답도 같았습니다. GET /api?owner=상대와 X-User-Id 헤더, 본인 계획 수정 본문의 owner를 바꿔도 자신의 자료에만 적용됐습니다. 목록에 상대 계획 ID가 없었습니다. 다른 출처의 쓰기는 403입니다. 실제 검증 코드는 tests.mjs의 양방향 루프에 있습니다.

같은 임의 비밀번호를 사용한 두 일회용 계정의 저장값이 달랐습니다. A 계정의 예시 저장값은 아래와 같습니다. 테스트 DB는 종료 시 사라집니다.

    pbkdf2-sha256$100000$48fb7e0e72227a6f6642777828e7b9cc$665ceb6562db8bdda48d50757e68f983c9d0150a54899763cff449dfa9514197

## ⑤ AI와 나
AI는 인증 코드, 데이터 이전, 관찰 화면 및 격리 테스트를 구현했습니다. 사용자는 기존 re:day를 이어서 사용하고 미리 수정 가능한 예시를 요청했습니다. T06에서는 작은 설정 드롭다운 대신 가운데 설정창을 선택했고 이 구성을 유지했습니다.

## ⑥ 아직 못 막은 것
로그인 시도 횟수 제한과 MFA가 없어 반복 추측이나 유출된 비밀번호 재사용에 취약합니다. PBKDF2 10만 회는 [OWASP 권장 설정](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)보다 낮습니다. 비밀번호 복구, 감사 로그와 삭제 후 백업 복원 기능도 없습니다. 별도의 전용 암호를 사용하고 민감한 자료를 입력하지 마세요. T06 파일은 공개 자료의 복사본으로 원래 작성자의 신원을 증명하지 않습니다. 로그아웃은 [세션 관리 지침](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)에 따라 서버 세션도 삭제합니다.
