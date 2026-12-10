# 퍼블리셔용 서버 배포 지침 (Claude Code용)

> 작성일: 2026-12-10 · 대상: 디자이너 겸 퍼블리셔 PC의 Claude Code
> 서버 구성·최초 설치·Nginx·국가 차단 등 전체 내용은 `docs/deploy-cafe24.md`. 이 문서는 **매번 하는 앱 배포**만 다룬다.

## 0. 원칙 — 먼저 읽기

- **배포는 운영 사이트를 바꾸는 일**이다. Claude Code는 작업자가 "배포해 줘"라고 요청했을 때만 하고, 서버에 올리기 직전(아래 4번)에 작업자에게 한 번 더 확인한다.
- 서버에서 하는 일은 **앱 폴더 교체 + `pm2 restart dh365`** 뿐이다. 아래는 하지 않는다 (필요하면 PM에게 요청).

| 하지 않는 것 | 이유 |
| --- | --- |
| `/srv/dh365/.env` 수정·출력·복사 | 운영 비밀 값 (관리자 초기 비밀번호·SMTP 등). 내용을 화면·대화에 찍지 않는다 |
| `/srv/dh365/data/` 수정·삭제 | 운영 DB·고객 첨부 파일. 지우면 복구 불가 |
| Nginx·ufw·SSL 인증서·cron 설정 변경, `apt upgrade`, 재부팅 | 사이트 전체가 내려갈 수 있음 — PM 담당 |
| 서버에서 `npm install` / `npm run build` | 메모리 1GB라 빌드가 서버를 멈출 수 있음. 빌드는 PC에서만 |
| PC의 `data/admin.db`·`.env`를 서버로 올리기 | 서버 DB는 따로 있음. 덮으면 운영 데이터가 사라짐 |
| 서버 키(`~/.ssh/dh365`)를 저장소·대화·메모에 붙여 넣기 | 키가 새면 서버 전체 권한이 넘어감 |

## 1. 처음 한 번 — 접속 설정

PM에게 받은 서버 키 파일을 `~/.ssh/dh365`로 저장한다 (파일 이름이 다르면 아래 경로만 바꿈).

**Mac**

```bash
mkdir -p ~/.ssh && chmod 700 ~/.ssh
mv ~/Downloads/받은키파일 ~/.ssh/dh365
chmod 600 ~/.ssh/dh365
```

**Windows (PowerShell)** — Windows 10/11에는 `ssh`·`scp`·`tar`가 기본으로 있다.

```powershell
mkdir $HOME\.ssh -Force
Move-Item $HOME\Downloads\받은키파일 $HOME\.ssh\dh365
icacls $HOME\.ssh\dh365 /inheritance:r /grant:r "$($env:USERNAME):R"   # 본인만 읽게 (안 하면 ssh가 키를 거부)
```

`~/.ssh/config`(Windows: `%USERPROFILE%\.ssh\config`)에 추가:

```
Host dh365
  HostName 139.162.72.176
  User root
  IdentityFile ~/.ssh/dh365
  IdentitiesOnly yes
```

접속 확인:

```bash
ssh dh365 "hostname && pm2 status"
```

- 처음 접속 때 서버 지문 확인 질문(`yes/no`)이 나오면 작업자가 직접 `yes`를 입력한다.
- 접속이 거부되면 여러 번 재시도하지 않는다 — 서버의 fail2ban이 IP를 한동안 차단한다. 키 경로·권한을 확인하고 PM에게 알린다.

## 2. 배포 전 확인 (PC)

```bash
git status                 # 커밋 안 된 변경이 없어야 함
git pull                   # PM 커밋까지 받은 main 기준으로 배포
git log --oneline -5       # 배포할 커밋 확인 — 맨 위 해시를 기록해 둠
npm ci
npm run lint && npm run build
```

- 커밋 안 된 수정이 있으면 배포하지 않고 작업자에게 커밋 여부를 묻는다 (커밋되지 않은 코드가 운영에 올라가면 나중에 같은 상태를 재현할 수 없음).
- `git push`가 안 된 커밋이 있으면 먼저 푸시하고 배포한다 (PM이 운영과 같은 코드를 볼 수 있게).
- lint·build가 실패하면 배포하지 않는다.

## 3. 올릴 파일 만들기 (PC)

**Mac / Linux**

```bash
rm -rf release && mkdir release
cp -R .next/standalone/. release/
cp -R .next/static release/.next/static
cp -R public release/public
rm -f release/.env*        # ⚠ 필수 — standalone 빌드에 PC의 .env(개발용 비밀 값)가 들어감
ls release/node_modules/better-sqlite3/prebuilds/linux-x64.node   # 서버용 SQLite 파일이 있어야 함
tar -czf release.tgz -C release .
```

**Windows (PowerShell)**

```powershell
Remove-Item release, release.tgz -Recurse -Force -ErrorAction SilentlyContinue
New-Item release -ItemType Directory | Out-Null
Copy-Item .next\standalone\* release -Recurse -Force
Copy-Item .next\static release\.next\static -Recurse
Copy-Item public release\public -Recurse
Remove-Item release\.env* -Force -ErrorAction SilentlyContinue   # ⚠ 필수
Test-Path release\node_modules\better-sqlite3\prebuilds\linux-x64.node   # True여야 함
tar -czf release.tgz -C release .
```

- `.env`를 지웠는지 꼭 확인: `tar -tzf release.tgz | grep -i "\.env"` (Windows: `tar -tzf release.tgz | findstr /i .env`) → **아무것도 안 나와야** 한다.
- `release/`·`release.tgz`는 커밋하지 않는다 (`release.tgz`는 배포 후 지움).

## 4. 서버에 올리고 교체

> 여기서 작업자에게 확인: "커밋 `해시`를 운영 서버(139.162.72.176)에 배포합니다. 진행할까요?"

```bash
# 1) 업로드 — 서버의 임시 폴더로 (운영 앱은 아직 그대로)
scp release.tgz dh365:/tmp/release.tgz

# 2) 서버에서: 새 폴더에 풀기 → 기존 앱 백업 → 교체 → 재시작
ssh dh365 'set -e
  D=$(date +%Y%m%d-%H%M)
  rm -rf /srv/dh365/app.new && mkdir /srv/dh365/app.new
  tar -xzf /tmp/release.tgz -C /srv/dh365/app.new
  rm -f /srv/dh365/app.new/.env*
  mv /srv/dh365/app /srv/dh365/app.bak-$D
  mv /srv/dh365/app.new /srv/dh365/app
  rm -f /tmp/release.tgz
  pm2 restart dh365
  echo "백업: /srv/dh365/app.bak-$D"'
```

- 백업 폴더 이름(`app.bak-날짜-시각`)을 작업자에게 알려 준다.
- PM2는 폴더 경로(`/srv/dh365/app`)로 실행하므로 폴더를 바꾼 뒤 `restart`만 하면 새 앱이 뜬다. `pm2 start`·`pm2 delete`는 하지 않는다 (환경 변수 연결 옵션이 빠짐).

## 5. 확인

```bash
ssh dh365 "pm2 status && pm2 logs dh365 --lines 30 --nostream"
curl -s -o /dev/null -w "%{http_code}\n" https://dh365.co.kr/          # 200
curl -s -o /dev/null -w "%{http_code}\n" https://dh365.co.kr/admin     # 307 (로그인 화면으로 이동)
curl -s https://dh365.co.kr/robots.txt | grep -i sitemap               # https://dh365.co.kr/sitemap.xml 이어야 함 (localhost면 빌드 문제)
```

- `pm2 status`에서 `dh365`가 `online`, 재시작 횟수(↺)가 계속 늘지 않아야 한다 (늘면 시작하자마자 죽는 것 → 6번 되돌리기).
- 가능하면 Playwright로 메인·이번에 고친 페이지를 열어 콘솔 오류와 이동을 확인한다.
- 관리자 화면은 작업자가 직접 로그인해서 본다 (Claude Code가 비밀번호를 입력하지 않음).
- 확인 후 PC의 `release.tgz` 삭제.

## 6. 문제가 생기면 — 되돌리기

```bash
ssh dh365 'set -e
  B=/srv/dh365/app.bak-YYYYMMDD-HHMM      # 4번에서 알려 준 백업 이름
  mv /srv/dh365/app /srv/dh365/app.failed-$(date +%Y%m%d-%H%M)
  mv $B /srv/dh365/app
  pm2 restart dh365'
```

되돌린 뒤 5번으로 다시 확인하고, `pm2 logs dh365 --lines 100 --nostream`의 오류 내용과 함께 PM에게 알린다.

## 7. 정리·기록

- 서버의 오래된 백업은 **최근 2개만** 남긴다 (디스크가 작음). 지우기 전에 목록을 보여 주고 작업자 확인을 받는다.
  ```bash
  ssh dh365 "ls -dt /srv/dh365/app.bak-* /srv/dh365/app.failed-* 2>/dev/null"
  ```
- `docs/deploy-cafe24.md`의 「현재 운영 상태」 표 **배포 이력** 칸에 한 줄 추가한다: `/ YYYY-MM-DD 퍼블리셔 배포(커밋 해시 — 내용 요약). 직전 앱 백업 /srv/dh365/app.bak-…`
- 이 기록은 `docs: YYYY-MM-DD 운영 배포 이력 반영` 형식으로 커밋한다 (푸시는 작업자 요청 시).

## 8. 자주 나는 문제

| 증상 | 원인 → 해결 |
| --- | --- |
| `Permission denied (publickey)` | 키 경로·권한 문제 → 1번 확인. 여러 번 재시도하지 말 것 (fail2ban 차단) |
| `UNPROTECTED PRIVATE KEY FILE` | 키 파일 권한이 넓음 → Mac `chmod 600`, Windows는 1번의 `icacls` |
| 접속이 아예 안 됨 (timeout) | 잦은 실패로 IP가 차단됐을 수 있음 → 잠시 뒤 다시, 계속되면 PM에게 |
| `pm2 status`가 `errored`, ↺가 계속 증가 | 6번으로 되돌리고 `pm2 logs` 내용을 PM에게 |
| `better-sqlite3` / `invalid ELF header` 오류 | 서버용 SQLite 파일이 빠짐 → 3번의 `linux-x64.node` 확인 후 다시 빌드 |
| 견적문의 등록·관리자 처리가 "잘못된 요청" | 서버 `APP_URL`과 접속 주소가 다름 — 서버 `.env` 문제이므로 PM에게 (직접 고치지 않음) |
| 화면은 바뀌었는데 이미지·CSS가 깨짐 | `.next/static` 또는 `public` 복사가 빠짐 → 3번 다시 |
