# 웹 개발 보안 지침

> 작성일: 2026-11-24 · 기준: 행정안전부·KISA **「소프트웨어 개발보안 가이드」**의 구현 단계 보안약점 항목
> 이 프로젝트(Next.js + SQLite, 카페24 서버 1대)에 해당하는 항목만 골라 **지켜야 할 규칙**과 **현재 적용 위치**를 적는다.
> 새 기능(특히 고객 입력·파일 업로드·관리자 기능)을 만들 때는 이 문서의 체크리스트를 먼저 확인한다.
> 최종 납품 전 가이드 원문(최신판)과 항목명을 다시 대조한다.

## 기본 원칙

1. **브라우저 검사는 편의, 서버 검사가 차단.** 브라우저의 검사는 우회할 수 있으므로 모든 검사를 서버에서 다시 한다. 규칙은 한 파일에 두고 양쪽이 같이 쓴다 (`src/lib/inquiry/rules.ts`).
2. **허용 목록(whitelist)으로 검사.** "이건 막자"가 아니라 "이것만 받자" — 확장자·선택지·형식 모두 허용 목록으로 검사한다.
3. **사용자에게는 필요한 만큼만 알려 준다.** 오류의 내부 사정(경로·DB·스택)은 서버 로그에만 남긴다.
4. **비밀은 코드에 두지 않는다.** 계정·SMTP 등은 `.env`로 관리하고 git에 올리지 않는다.

## 1. 입력데이터 검증 및 표현

| 가이드 항목 | 규칙 | 적용 위치 |
| --- | --- | --- |
| SQL 삽입 | DB 쿼리는 항상 `?` 자리표시자(prepared statement)로. 입력값을 SQL 문자열에 이어 붙이지 않는다 | `src/lib/server/*.ts` 전체 |
| 크로스사이트 스크립트(XSS) | ① 저장 전 서버에서 새니타이저로 태그·스크립트 제거 ② 화면 출력은 React의 기본 이스케이프(`{값}`)만 사용 ③ `dangerouslySetInnerHTML` 금지 — 예외는 에디터 HTML을 보여 주는 `RichContent` 하나뿐이며, 저장할 때와 보여 주기 직전에 허용 목록 새니타이저(`sanitizeAnswerHtml()`, sanitize-html)를 두 번 거친 값만 넘긴다. 링크는 http·https·mailto·tel만, 새 창 + `rel=noopener noreferrer nofollow` | `sanitizeText()` (`src/lib/inquiry/rules.ts`), `/api/quote`, `src/lib/server/richText.ts`, `src/components/page/RichContent.tsx` |
| 위험한 형식 파일 업로드 | ① 확장자 허용 목록 ② 파일 앞부분 서명(매직 넘버) 확인 ③ 서버에서 구조 검사(이미지 크기 정보·MP4 상자) ④ 이미지 속 스크립트 문자열 검사 ⑤ 개수·용량 제한 ⑥ 무작위 이름으로 **공개 폴더(public) 밖**에 저장 ⑦ 실행 권한 없이(600) 저장 | `checkFile()`, `inspectFile()` (`src/lib/server/inquiry.ts`), 공지 첨부는 `inspectNoticeFile()` (`src/lib/server/notice.ts` — PDF·HWP·오피스·ZIP 서명과 끝 구조, 이미지는 `inspectImage()`) |
| 경로 조작 및 자원 삽입 | 사용자가 보낸 파일명·경로를 서버 경로에 쓰지 않는다. 표시용 이름만 정리해 DB에 저장 | `safeDisplayName()`, 저장 경로 = UUID |
| 크로스사이트 요청 위조(CSRF) | 상태를 바꾸는 API는 `Origin` 헤더가 우리 사이트인지 확인. 관리자 기능은 Server Action(Next가 Origin 확인) 사용 | `isSameOrigin()` (`src/lib/server/request.ts`) |
| 보안기능 결정에 사용되는 부적절한 입력값 | 선택지(게시판·제품·시도·전화 앞자리)는 서버의 허용 목록과 대조. 숨은 칸·쿠키 값도 신뢰하지 않는다 | `validateInquiry()` |
| 정수형 오버플로우 / 자원 고갈 | 글자 수·숫자 자릿수·요청 전체 크기(`Content-Length`) 상한을 둔다 | `LIMITS`, `MAX_BODY_BYTES` |

## 2. 보안기능

| 가이드 항목 | 규칙 | 적용 위치 |
| --- | --- | --- |
| 반복된 인증시도 제한 기능 부재 | 관리자 로그인은 실패 횟수로 잠금 (같은 IP 10분 5번 → 10분 잠금, 같은 아이디 10분 20번 → 10분 잠금, 잠금 확인은 비밀번호 해시 계산 전에). 아이디·비밀번호 찾기 메일은 IP별 10분 5번(비밀번호 찾기는 아이디 존재 여부와 관계없이 같은 문구). 글 등록·캡차 발급은 IP별 횟수 제한. 비밀글 비밀번호는 틀린 횟수로 잠금 (같은 IP·같은 글 10분 5번, 같은 글 전체 20번, 같은 IP 전체 30번) | `src/lib/server/rateLimit.ts`, `openInquiry()` (`src/lib/server/inquiryRead.ts`), 관리자 `actions.ts` |
| 솔트 없이 일방향 해시 함수 사용 | 비밀번호는 scrypt + 무작위 솔트. 요청 처리 중에는 비동기로 계산해 서버가 멈추지 않게 하고, 횟수 제한은 계산 전에 시도를 먼저 기록(성공하면 지움)해 동시 요청으로 한도를 넘지 못하게 함 | `hashPassword()` (`src/lib/server/password.ts`) |
| 적절하지 않은 난수 값 사용 | 토큰·캡차·파일명은 `node:crypto`(randomBytes·randomInt·randomUUID)만 사용. `Math.random()` 금지 | `password.ts`, `captcha.ts`, `inquiry.ts` |
| 취약한 비밀번호 허용 | 관리자 비밀번호 최소 길이 강제. 문의 글 비밀번호는 현재 4자 이상 — **강화 여부 확인 필요** | `MIN_PASSWORD`, `LIMITS.passwordMin` |
| 하드코드된 중요정보 | 계정·비밀번호·SMTP는 `.env`. 저장소에 올리지 않음 (`.gitignore`) | `.env.example` |
| 암호화되지 않은 중요정보 | 운영은 HTTPS만. 로그인 쿠키 `Secure`·`HttpOnly`·`SameSite` (예외: 인증서 발급 전 임시로 `APP_URL`이 `http://`인 동안은 Secure 없음) | `session.ts`, Nginx |
| 중요한 자원에 대한 잘못된 권한 설정 | 업로드 폴더 700, 파일 600. DB·업로드 폴더는 웹으로 직접 열 수 없는 위치 | `data/` (공개 폴더 밖) |
| 적절한 인증 없는 중요 기능 허용 / 부적절한 인가 | 관리자 화면(page.tsx)은 `requireAdmin()`, 관리자 Server Action(삭제·답변 저장)은 실행할 때마다 `getAdmin()`으로 다시 확인 (Server Action은 주소만 알면 호출 가능). 공지 저장(`POST /api/admin/notice`)은 Origin + 로그인 확인. 공지 첨부는 `/notice/files/:id`로 누구나 받되 숨긴 글의 첨부는 관리자만, 항상 내려받기(attachment). 문의 첨부 파일은 관리자만 `/admin/files/:id`로 — 응답에 nosniff·CSP sandbox·no-store, 저장 경로가 업로드 폴더 밖이면 거부 | `src/app/admin/**/page.tsx`, `src/views/admin/inquiry/actions.ts`, `src/app/admin/files/[id]/route.ts` |
| 개인정보 최소화 | IP는 원문 대신 해시로 저장. 공개 목록에는 글쓴이 가운데 가림(`maskName()`), 글 내용·연락처는 비밀번호 확인 후 서버에서만 내려 줌 (페이지 소스에 없음) | `ipKey()`, `inquiryRead.ts` |

## 3. 에러처리

| 가이드 항목 | 규칙 | 적용 위치 |
| --- | --- | --- |
| 오류 메시지 정보노출 | 사용자 응답은 일반 문구("일시적인 오류…"), 상세는 `console.error`(서버 로그)에만 | `/api/quote` |
| 오류상황 대응 부재 / 부적절한 예외 처리 | 저장 실패 시 이미 쓴 파일을 지워 주인 없는 파일이 남지 않게. 예외를 삼키지 않는다 | `saveInquiry()` |

## 4. 캡슐화·API 오용 등

| 가이드 항목 | 규칙 | 적용 위치 |
| --- | --- | --- |
| 제거되지 않고 남은 디버그 코드 | 목업용 데이터·안내는 백엔드 연동 시 제거 | 견적·설계문의 목업(`src/data/quotes.ts`, "목업 확인용 비밀번호") 2026-11-25 제거 |
| 서버 전용 코드의 노출 | DB·비밀번호·메일 코드는 첫 줄에 `import 'server-only'` → 브라우저 번들에 섞이면 빌드 오류 | `src/lib/server/*` |
| 시스템 정보 노출 | `X-Powered-By` 헤더 끔 | `next.config.ts` |

## 5. 보안 응답 헤더 (`next.config.ts`)

| 헤더 | 값 | 목적 |
| --- | --- | --- |
| `X-Content-Type-Options` | `nosniff` | 업로드 파일을 다른 형식(스크립트)으로 해석하지 않게 |
| `X-Frame-Options` / CSP `frame-ancestors` | `SAMEORIGIN` / `'self'` | 클릭재킹 차단 |
| CSP `object-src` / `base-uri` / `form-action` | `'none'` / `'self'` / `'self'` | 플러그인·base 태그 조작·외부 폼 전송 차단 |
| CSP `default-src`·`script-src`·`connect-src`·`img-src`·`font-src`·`media-src` | `'self'` 중심 (script는 `'unsafe-inline'`, img는 `data:`·`blob:` 추가) | XSS가 생겨도 바깥 스크립트를 불러오거나 빼낸 정보를 바깥 서버로 보내지 못하게 (2026-12-04 추가) |
| CSP `frame-src` | 구글 지도·유튜브(nocookie)·비메오 | 페이지 안에 넣을 수 있는 외부 화면 제한 |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | 외부로 나가는 주소 정보 최소화 |
| `Permissions-Policy` | 카메라·마이크·위치·결제 끔 | 쓰지 않는 기능 차단 |

※ `script-src`의 `'unsafe-inline'`은 Next가 페이지에 직접 넣는 스크립트 때문에 필요하다. nonce 방식은 모든 페이지를 요청마다 새로 그려야 해서(정적 페이지 사용 불가) 1코어 서버에 부담이 커 쓰지 않는다 (2026-12-04 결정). 그래서 XSS 1차 방어는 계속 sanitize(`sanitizeText`·`sanitizeAnswerHtml`)이다.
※ 바깥 스크립트·폰트·이미지(분석 도구, 웹폰트 CDN 등)를 새로 쓰면 `next.config.ts`의 CSP에 주소를 추가해야 한다 — 추가하지 않으면 브라우저가 막는다.

## 6. 봇·자동 등록 방지 (견적·설계문의)

봇은 화면을 거치지 않고 API를 직접 호출할 수 있다. 헤더·쿠키는 얼마든지 흉내 낼 수 있으므로 **한 가지 수단으로는 막을 수 없고, 여러 겹으로 비용을 높인다.**

| 수단 | 막는 것 | 위치 |
| --- | --- | --- |
| 자체 이미지 캡차 (선으로 그린 문자, 정답은 서버에 해시로, 1회용, 10분 만료) | 사람이 아닌 자동 등록 | `src/lib/server/captcha.ts`, `GET /api/quote/captcha` |
| 최소 작성 시간 (캡차 발급 후 3초 이내 제출 거부) | 화면을 열자마자 제출하는 봇 | `verifyCaptcha()` |
| 허니팟 (사람에게 안 보이는 칸이 채워지면 성공한 척하고 저장 안 함) | 모든 칸을 채우는 단순 봇 | `website` 칸 |
| IP별 횟수 제한 (등록 30초 간격·시간당 5건, 시도 10분 20번, 캡차 발급 10분 30번) | 대량 등록·캡차 무차별 대입 | `rateLimit.ts` |
| Origin 확인 | 다른 사이트에서 방문자 브라우저로 몰래 보내는 요청 | `isSameOrigin()` |
| 연속 클릭 방지 (전송 중 버튼 비활성·중복 무시) + 1회용 캡차 | 같은 글 중복 등록 | `QuoteWritePage.tsx` |

## 7. 운영 체크리스트

- [ ] Nginx `client_max_body_size`가 업로드 상한(약 77MB) 이상인지(`80m`) — 그보다 작으면 큰 첨부가 413 오류, 너무 크면 앱까지 큰 요청이 들어옴 (`docs/deploy-cafe24.md`)
- [ ] 국가별 접근 제한 — 관리자·견적문의·설계문의·서버 액션이 해외 IP에서 403인지 (`docs/deploy-cafe24.md` 2-1의 시험 명령), 국가 DB 월간 갱신이 성공하는지 (`journalctl -t update-geoip`)
- [ ] Nginx가 `X-Real-IP`를 실제 접속 IP로 덮어쓰는지, 3000 포트가 외부에 닫혀 있는지 — 아니면 IP 횟수 제한을 우회할 수 있음
- [ ] `.env`의 `APP_URL`이 실제 주소인지 — 운영에서 없으면 Origin 확인이 모든 등록을 거부
- [ ] `data/`(DB·업로드 파일) 백업
- [ ] OS·Node·Nginx 보안 업데이트

## 새 기능 개발 시 체크리스트

- [ ] 고객 입력은 서버에서 다시 검사하고(허용 목록·길이), 저장 전 `sanitizeText()`로 정리했는가
- [ ] 화면 출력에 `dangerouslySetInnerHTML`을 쓰지 않았는가
- [ ] DB 쿼리에 `?` 자리표시자를 썼는가
- [ ] 파일을 받는다면 확장자·서명·구조·용량을 서버에서 확인하고, 공개 폴더 밖에 무작위 이름으로 저장하는가
- [ ] 상태를 바꾸는 API에 Origin 확인·횟수 제한이 있는가
- [ ] 관리자 기능은 세션을 확인하는가
- [ ] 오류 응답에 내부 정보가 없는가
- [ ] 비밀 값을 코드에 넣지 않았는가
