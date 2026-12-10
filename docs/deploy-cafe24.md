# 카페24 이지업 서버호스팅 배포 절차

> 작성일: 2026-11-23 · 대상 상품: **카페24 이지업 서버호스팅 StartUP** (1코어 · 1GB, 월 14,900원) — 2026-11-23 결정
> 운영 중 주의 사항(환경 변수·백업·보안)은 `docs/admin-operations.md`

## 방식 요약

서버 메모리(1GB)로는 `next build`가 모자랄 수 있으므로 **빌드는 작업자 PC에서 하고, 결과물만 서버에 올린다.**

```
작업자 PC: npm run build → release/ 폴더 만들기 → 서버로 업로드
서버:      node server.js 를 PM2가 실행 · Nginx가 HTTPS(443) → 3000 포트로 전달
```

- `next.config.ts`의 `output: 'standalone'`으로 `.next/standalone`에 실행에 필요한 파일만 모인다 (서버에서 `npm install` 불필요).
- 빌드 PC(Mac 등)와 서버(리눅스 x64)가 달라도 되도록 `outputFileTracingIncludes`로 리눅스용 SQLite 바이너리(`better-sqlite3/prebuilds/linux-x64.node`)를 함께 넣는다.
  - 2026-11-23 Mac(arm64)에서 빌드한 결과를 리눅스 x64 + Node 24 컨테이너에서 실행해 페이지 응답·SQLite 동작 확인.

## 1. 서버 최초 준비 (한 번만)

OS는 신청 시 **Ubuntu 24.04** 선택 기준 (Rocky 9도 가능하나 명령어가 다름).

> 2026-12-02 실제 서버(`139.162.72.176`, Ubuntu 24.04.5, x86_64)에 아래 절차로 준비 완료.

### 접속 — SSH 키 (비밀번호 저장 금지)

root 비밀번호는 저장소·`.env`·메모 어디에도 적지 않는다 (비상용으로 비밀번호 관리자에만 보관). 작업자 PC에서 서버 전용 키로 접속한다.

```bash
ssh-keygen -t ed25519 -f ~/.ssh/dh365 -C "dh365-deploy"   # 키 암호는 비워 둠 (Claude Code가 접속할 수 있게)
ssh-copy-id -i ~/.ssh/dh365.pub root@서버IP              # root 비밀번호는 이때 한 번만 입력
```

`~/.ssh/config`에 등록하면 `ssh dh365`로 접속된다.

```
Host dh365
  HostName 서버IP
  User root
  IdentityFile ~/.ssh/dh365
  IdentitiesOnly yes
```

- 카페24 서버에는 **fail2ban**이 미리 설치되어 있어 로그인을 여러 번 틀리면 접속한 IP가 한동안 차단된다. 비밀번호가 거부되면 한/영 입력 상태·복사한 값의 공백부터 확인한다.

### 카페24가 미리 설치해 둔 서비스 — 끈다

이 사이트는 Nginx + Node + SQLite만 쓴다. 아래는 쓰지 않으므로 끈다 (지우지 않으므로 `systemctl enable --now 이름`으로 다시 켤 수 있음).

| 서비스 | 끄는 이유 |
| --- | --- |
| `vsftpd` (FTP, 21번 포트 외부 공개) | 배포는 SSH(rsync)로 함. FTP는 비밀번호가 암호화되지 않음 |
| `mariadb` (MySQL, 서버 안에서만 접속) | DB는 SQLite. 메모리만 차지 |
| `apache2` | 80번 포트를 Nginx와 다툼. 설치 상태로는 ModSecurity 설정 오류로 시작에 실패하지만 자동 시작이 켜져 있음. `/var/www/html/index.html`에 Apache 기본 페이지가 남아 있어, 배포 전 Nginx 기본 사이트가 이 페이지를 보여 줌 (Apache가 실행 중인 것이 아님) |

```bash
sudo systemctl disable --now vsftpd mariadb apache2
```

`fail2ban`은 그대로 둔다.

```bash
# Node.js 24 (서버와 빌드 PC의 Node 메이저 버전을 맞춤)
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs nginx
sudo npm install -g pm2

# 폴더 — 앱과 데이터(DB)를 분리해 재배포 때 DB가 지워지지 않게
sudo mkdir -p /srv/dh365/app /srv/dh365/data
sudo chown -R $USER /srv/dh365
```

`/srv/dh365/.env` 작성 (`.env.example` 참고):

```bash
NODE_ENV=production
PORT=3000
HOSTNAME=127.0.0.1           # 외부에서 3000 포트로 직접 접속 못 하게 — Nginx만 접근
ADMIN_ID=...
ADMIN_EMAIL=...
ADMIN_INITIAL_PASSWORD=...
APP_URL=https://도메인
# SESSION_SECRET=  (선택 — 비우면 DB에 자동 생성. 서버 한 대면 비워도 됨)
SITE_URL=https://dh365.co.kr
# GOOGLE_SITE_VERIFICATION=  (구글 서치콘솔 소유 확인 코드 — docs/seo-guide.md)
# NAVER_SITE_VERIFICATION=   (네이버 서치어드바이저 소유 확인 코드)
ADMIN_DB_PATH=/srv/dh365/data/admin.db
UPLOAD_DIR=/srv/dh365/data/uploads   # 견적·설계문의 첨부 파일 (공개 폴더 밖)
SMTP_HOST=...                # 아래 4번 참고
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
MAIL_FROM=...
```

```bash
chmod 600 /srv/dh365/.env
```

### 메모리 여유 (스왑 1GB — 권장)

카페24 서버에는 스왑 파티션(496MB)이 이미 있다 (`swapon --show`로 확인). 합쳐서 1GB가 되도록 512MB 파일을 더했다 (2026-12-02). 스왑이 없는 서버면 아래처럼 1G로 만든다.

```bash
sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 방화벽

카페24 콘솔 방화벽과 서버 방화벽 모두 **22(SSH), 80, 443**만 연다. 3000 포트는 열지 않는다.

서버 방화벽(ufw)은 처음에 꺼져 있다. **SSH를 먼저 허용한 뒤** 켠다 (순서가 바뀌면 접속이 끊김).

```bash
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
sudo ufw --force enable && sudo ufw status
```

## 2. Nginx + HTTPS

`/etc/nginx/sites-available/dh365`:

```nginx
server {
    listen 80;
    server_name 도메인 www.도메인;

    client_max_body_size 80m;  # 견적문의 첨부(이미지 5개×5MB + MP4 1개 50MB) — 앱 상한 중 가장 큰 값(약 77MB)보다 조금 크게 (2026-12-04 160m→80m)

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/dh365 /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# 무료 인증서 (Let's Encrypt) — 도메인 DNS가 서버 IP를 가리킨 뒤 실행. 443 설정·자동 갱신까지 처리
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d 도메인 -d www.도메인
```

- 운영에서는 로그인 쿠키에 `Secure`가 붙으므로 **HTTPS가 없으면 관리자 로그인이 유지되지 않는다.**

### 2-1. 국가별 접근 제한 (한국에서만) — 2026-12-07 적용

관리자·견적문의·설계문의는 **한국(KR) IP에서만** 열린다. 그 밖의 페이지(메인·제품·공지·자료실·시공사례 등)는 해외에서도 열린다 — 구글 검색 로봇(미국)과 Let's Encrypt 인증서 확인(해외 서버)이 막히지 않게.

| 해외에서 막는 것 | 이유 |
| --- | --- |
| `/admin`, `/api/admin` | 관리자 |
| `/quote`, `/design` (목록·글보기·작성) | 견적문의·설계문의 |
| `/api/quote` (등록·캡차) | 문의 등록 |
| `Next-Action` 헤더가 있는 요청 (주소와 관계없이) | Next 서버 액션(관리자 로그인·비밀글 열기 등)은 아무 주소로나 POST해도 실행되므로 경로만 막으면 우회됨 |

- 막힌 사람에게는 403과 안내 페이지(`/srv/dh365/nginx/geo-blocked.html`, 회사 전화번호 안내)를 보여 준다.
- 국가를 알 수 없는 IP(서버 내부 등)는 허용한다.
- 국가 DB는 **DB-IP Lite**(무료, 가입 불필요, CC BY 4.0 — 안내 페이지에 출처 표기). 매달 5일 04:30에 `/usr/local/bin/update-geoip`가 새 파일을 받아, 한국·미국 IP가 맞게 나오는지 확인한 뒤에만 바꾼다 (`/etc/cron.d/update-geoip`). 결과는 `journalctl -t update-geoip`.

**파일** — 저장소 `deploy/`에 서버와 같은 내용을 보관한다. 서버를 고치면 저장소도 같이 고친다.

| 저장소 | 서버 |
| --- | --- |
| `deploy/nginx/geoip-kr.conf` (국가 판별·막을 경로·예외 IP) | `/etc/nginx/conf.d/geoip-kr.conf` |
| `deploy/nginx/dh365.conf` (사이트 설정 — 차단 한 줄·안내 페이지) | `/etc/nginx/sites-available/dh365` |
| `deploy/nginx/geo-blocked.html` | `/srv/dh365/nginx/geo-blocked.html` |
| `deploy/update-geoip` | `/usr/local/bin/update-geoip` |

처음 설치(새 서버): `sudo apt-get install -y libnginx-mod-http-geoip2 mmdb-bin` → 위 파일 복사 → `sudo mkdir -p /etc/nginx/geoip && sudo /usr/local/bin/update-geoip` → `sudo nginx -t && sudo systemctl reload nginx`

**해외에서 관리자 접속이 필요할 때** (출장 등): `geoip-kr.conf`의 `geo $geo_src $geo_allow_ip { … }`에 그 IP를 `203.0.113.10 1;`처럼 한 줄 추가 → `sudo nginx -t && sudo systemctl reload nginx`. 끝나면 지운다.

**시험** — 서버 안에서만 `X-Geo-Test` 헤더로 IP를 바꿔 볼 수 있다 (바깥에서 보낸 이 헤더는 무시됨):

```bash
curl -s -o /dev/null -w "%{http_code}\n" -H "X-Geo-Test: 8.8.8.8" http://127.0.0.1/admin/login      # 403 (미국)
curl -s -o /dev/null -w "%{http_code}\n" -H "X-Geo-Test: 211.234.0.1" http://127.0.0.1/admin/login  # 200 (한국)
```

- `certbot --nginx`가 사이트 설정에 HTTPS 블록을 추가한 뒤에도 `location /` 안의 `if ($geo_deny) { return 403; }`와 `error_page 403` 줄이 HTTPS 쪽에 남아 있는지 확인하고, 위 시험을 다시 한다.
- 되돌리기: `sudo cp /root/dh365.nginx.bak-20261207 /etc/nginx/sites-available/dh365 && sudo rm /etc/nginx/conf.d/geoip-kr.conf && sudo nginx -t && sudo systemctl reload nginx`

## 3. 배포 (매번)

### 작업자 PC

```bash
npm ci
npm run lint && npm run build

rm -rf release && mkdir release
cp -R .next/standalone/. release/
cp -R .next/static release/.next/static
cp -R public release/public
# ⚠ standalone 빌드가 PC의 .env(개발용 비밀 값)를 같이 복사함 → 반드시 지움 (서버는 /srv/dh365/.env만 씀)
rm -f release/.env*

# 업로드 (예: rsync — Windows면 WinSCP 등으로 release 폴더 내용을 그대로 올림)
rsync -az --delete --exclude='.env*' release/ dh365:/srv/dh365/app/
```

- `.next/standalone`에는 빌드한 PC의 `.env`가 들어간다 (2026-12-02 첫 배포 때 확인). 그대로 올리면 개발용 비밀번호가 서버에 남고, Next가 앱 폴더의 `.env`도 읽으므로 운영 값과 섞일 수 있다.

- `release/` 폴더는 커밋하지 않는다 (`.gitignore` 등록됨).
- `--delete`는 `/srv/dh365/app/`만 정리한다. DB는 `/srv/dh365/data/`에 있어 영향 없음.

### 서버

```bash
cd /srv/dh365/app
# 처음 한 번
pm2 start server.js --name dh365 --node-args="--env-file=/srv/dh365/.env"
pm2 save && pm2 startup     # 출력되는 sudo 명령을 한 번 실행 → 재부팅 시 자동 시작

# 이후 배포 때
pm2 restart dh365
```

확인:

```bash
pm2 status
pm2 logs dh365 --lines 50   # SMTP 미설정이면 메일 내용도 여기 찍힘
curl -I https://도메인/admin  # 307 → /admin/login 이면 정상
```

## 현재 운영 상태 (2026-12-02 첫 배포, 2026-12-04 보안 수정 배포)

| 항목 | 상태 |
| --- | --- |
| 서버 | `139.162.72.176` (Ubuntu 24.04.5, Node 24.23, Nginx 1.24, PM2 — 재부팅 시 자동 시작 `pm2-root`) |
| 접속 | `http://139.162.72.176` (HTTP만). Nginx 설정은 `default_server` + `server_name dh365.co.kr www.dh365.co.kr 139.162.72.176` |
| `APP_URL` | 임시로 `http://139.162.72.176`. 앱이 같은 출처 검사를 `APP_URL`로 하므로 접속 주소와 같아야 문의 등록·관리자 처리가 됨 |
| 관리자 로그인 | **임시로 HTTP에서도 로그인됨** (2026-12-08) — `APP_URL`이 `http://`면 쿠키를 Secure 없이(`dh_admin`) 만듦. 비밀번호·쿠키가 암호화 없이 오가므로 공용 와이파이에서는 로그인하지 말 것. `APP_URL`을 `https://`로 바꾸고 재시작하면 자동으로 `__Host-dh_admin`(Secure)로 돌아감 |
| 메일 발송 | 2026-12-10 설정·발송 확인 — 네이버웍스 SMTP(`smtp.worksmobile.com:587`, 보내는 주소 `dh365@dh365.co.kr`). 값은 서버 `/srv/dh365/.env`의 `SMTP_*`·`MAIL_FROM` (4번 참고) |
| 관리자 계정 | 아이디·이메일은 작업자 PC `.env`와 같음. 초기 비밀번호는 서버 `/srv/dh365/.env`의 `ADMIN_INITIAL_PASSWORD`에만 있음 (`ssh dh365 grep ADMIN_INITIAL /srv/dh365/.env`로 확인 → 첫 로그인 후 변경) |
| 배포 이력 | 2026-12-02 첫 배포 / 2026-12-04 보안 수정(`cce31c1`까지 — 로그인 잠금·업로드 용량 축소·CSP·`__Host-` 쿠키 등) 배포, Nginx `client_max_body_size` 80m. / 2026-12-08 디자이너 수정분 병합·HTTP 임시 로그인 배포. 직전 앱 백업 `/srv/dh365/app.bak-20261208` (문제 시 `app`과 바꾸고 `pm2 restart dh365`) |
| 국가별 접근 제한 | 2026-12-07 적용 — 관리자·견적문의·설계문의는 한국에서만 (2-1 참고) |
| 앱 실행 계정 | root (`pm2-root`) — 전용 계정으로 바꾸는 작업 예정 (도메인 연결 후) |
| 데이터 | 서버 DB를 새로 만들어 기존 공지 8·자료실 12·FAQ 13·시공사례 27건이 자동으로 들어감 (작업자 PC의 DB는 올리지 않음) |

**DNS 이전 날 할 일**: dh365.co.kr(·www) A 레코드를 서버 IP로 변경 → 반영 확인 → `certbot --nginx -d dh365.co.kr -d www.dh365.co.kr` → `/srv/dh365/.env`의 `APP_URL=https://dh365.co.kr` → `pm2 restart dh365` (이때 관리자 쿠키가 Secure로 바뀌어 한 번 다시 로그인해야 함). DNS를 바꾸는 순간 기존 사이트가 내려가므로 날짜는 고객과 정한다.

## 4. 메일 발송

2026-12-10 설정 완료 — 네이버웍스 회사 메일 계정으로 보낸다.

- 카페24 이지업 서버에서 바깥으로 나가는 SMTP 포트(587·465)는 막혀 있지 않다 (2026-12-09 서버에서 연결 확인).
- `/srv/dh365/.env`: `SMTP_HOST=smtp.worksmobile.com` · `SMTP_PORT=587` · `SMTP_USER`·`MAIL_FROM`=`dh365@dh365.co.kr` · `SMTP_PASS`. 값을 바꾼 뒤 `pm2 restart dh365`.
- **네이버웍스는 관리자 화면(`admin.worksmobile.com`)에서 메일 IMAP/SMTP 사용을 허용해야 한다.** 꺼져 있으면 비밀번호가 맞아도 `535 5.7.1 Username and Password not accepted`가 난다. 켠 뒤 적용까지 약 5분 걸린다. 허용 전에는 사용자 메일 환경설정에 IMAP/SMTP 항목이 보이지 않는다.
- 계정에 2단계 인증을 켜면 일반 비밀번호로는 SMTP 로그인이 안 되므로, 환경설정 > 보안 > 「외부 앱 비밀번호」를 만들어 `SMTP_PASS`에 넣는다.
- SPF 레코드에 `include:spf.worksmobile.com`이 이미 있어 스팸 처리 가능성이 낮다. 네임서버를 옮길 때 이 레코드를 빠뜨리지 않는다.
- 발송 확인: 관리자 로그인 화면의 '아이디 찾기' 또는 비밀번호 찾기. 오지 않으면 `pm2 logs dh365 --lines 50`에서 SMTP 오류를 본다.

## 5. 주의 사항 (이 상품 특성)

| 항목 | 내용 |
| --- | --- |
| 서버 위치 | **일본**. 국내 접속은 약간 느릴 수 있음. 관리자 계정·견적문의 개인정보가 해외에 저장되므로 개인정보처리방침 반영 여부를 고객이 확인 |
| 관리 책임 | OS 보안 업데이트(`sudo apt-get upgrade`), Node·PM2·Nginx 관리, 백업은 직접 해야 함 |
| 백업 | `/srv/dh365/data/` 폴더(`admin.db`, `admin.db-wal`, `admin.db-shm`)와 `/srv/dh365/.env`를 정기적으로 서버 밖에 보관 |
| 계약 만료 | 만료 시 서버 차단, **7일 후 데이터 삭제** — 자동 연장 설정 권장 |
| 트래픽 | 기본 제공량 초과 시 GB당 110원 (서비스 중단은 없음) |
| 메모리 | 1GB — 서버에서 빌드하지 않는다. 그래도 부족하면 이지업 EASY A(2GB, 월 33,000원)로 변경 |
