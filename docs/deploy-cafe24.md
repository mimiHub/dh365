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
APP_URL=https://dh365.co.kr     # 접속 주소와 정확히 같아야 함 — 견적문의·관리자 처리의 출처(Origin) 검사 기준. www는 Nginx가 루트로 넘김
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

서버 방화벽(ufw)에서 **22(SSH), 80, 443**만 연다. 3000 포트는 열지 않는다.

- 카페24 콘솔 방화벽(나의서비스관리 > 호스팅관리 > 서버관리 > 방화벽관리)은 **꺼 둔 상태**다 (2026-12-10 확인). 기본 규칙이 `ANY (DROP)`뿐이라 그대로 켜면 SSH까지 막힌다. 켜야 하면 「허용 IP 추가」로 22·80·443을 먼저 등록한 뒤 켠다.

서버 방화벽(ufw)은 처음에 꺼져 있다. **SSH를 먼저 허용한 뒤** 켠다 (순서가 바뀌면 접속이 끊김).

```bash
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
sudo ufw --force enable && sudo ufw status
```

## 2. Nginx + HTTPS

사이트 설정은 저장소의 `deploy/nginx/dh365.conf` → 서버 `/etc/nginx/sites-available/dh365` (2026-12-10 HTTPS 적용본).

| 주소 | 처리 |
| --- | --- |
| `http://` (dh365.co.kr·www·IP) | `https://dh365.co.kr`로 301. 예외: `/.well-known/pki-validation/` (인증서 HTTP 인증 파일, `/srv/dh365/ssl-validation/` 아래) |
| `https://www.dh365.co.kr` | `https://dh365.co.kr`로 301 — 앱의 출처 검사가 `APP_URL` 하나만 허용하므로 대표 주소를 하나로 |
| `https://dh365.co.kr` | 3000 포트(앱)로 전달. 국가별 접근 제한(2-1)·업로드 상한 80m |

```bash
sudo cp deploy/nginx/dh365.conf /etc/nginx/sites-available/dh365   # 서버에 올린 뒤
sudo ln -sf /etc/nginx/sites-available/dh365 /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

- 운영에서는 로그인 쿠키에 `Secure`가 붙으므로 **HTTPS가 없으면 관리자 로그인이 유지되지 않는다.**

### 2-0. SSL 인증서 — 카페24 SSL보안 라이트 (2026-12-10 설치)

Let's Encrypt(certbot)는 쓰지 않는다. 고객이 카페24에서 산 인증서를 직접 설치했다.

| 항목 | 내용 |
| --- | --- |
| 상품 | SSL보안 라이트 (Sectigo DV) — `dh365.co.kr`, `www.dh365.co.kr` 포함. 카페24 아이디 `sdenc365`로 2026-09-17 결제, **상품 만료 2027-09-17** |
| 지금 인증서 | 1차 인증서, **2027-04-04 만료** |
| 서버 파일 | `/etc/ssl/dh365/fullchain.pem` (인증서 + `chain_all_ssl.crt`), `/etc/ssl/dh365/dh365.co.kr.key` (암호 푼 개인키, root 600) |
| 개인키 암호 | 카페24에서 받은 키는 암호로 잠겨 있음. 암호는 PM의 비밀번호 관리자에만 보관 (저장소·서버·대화에 적지 않음) |
| 관리 화면 | 카페24 나의서비스관리 > 인증서관리 > 인증서 받기 (`sdenc365`). 2차 인증서 발급 안내 메일도 이 아이디 가입자 메일로 옴 |

**2차 인증서로 교체 — 2027-03 (1차 만료 2027-04-04 전에 반드시)**

카페24는 1차 만료 약 33일 전(2027-03-02 무렵)부터 2차 인증서를 발급하고 가입자 메일로 알린다. **서버호스팅에는 자동 설치되지 않는다** — 교체하지 않으면 2027-04-04에 HTTPS가 끊긴다.

1. 재인증: 발급 방식이 HTTP 인증이면 [인증서 받기 > HTTP인증]의 새 파일을 서버 `/srv/dh365/ssl-validation/.well-known/pki-validation/`에 올리고(이전 파일은 지움), CNAME 인증이면 카페24 DNS 관리에 값 등록. 카페24는 CNAME 인증 전환을 권장 (인증서 받기 > 인증수단 변경).
2. 발급 후 [인증서 받기]에서 Apache-ModSSL 형식으로 **개인키·인증서·체인인증서(`chain_all_ssl.crt`) 모두** 다시 받는다 (개인키도 바뀔 수 있음).
3. PC에서 키 암호 풀기·짝 확인·체인 만들기:
   ```bash
   mkdir -p ~/dh365-ssl && chmod 700 ~/dh365-ssl
   openssl pkey -in ~/Downloads/ssl.key -out ~/dh365-ssl/dh365.co.kr.key && chmod 600 ~/dh365-ssl/dh365.co.kr.key   # 암호 입력 (영문 입력 상태 확인)
   # 두 값이 같아야 함
   openssl x509 -in ~/Downloads/ssl.crt -noout -pubkey | openssl sha256
   openssl pkey -in ~/dh365-ssl/dh365.co.kr.key -pubout | openssl sha256
   # 파일 끝 줄바꿈이 없어서 그냥 이어 붙이면 Nginx가 거부(bad end line) → 빈 줄 정리하며 합침
   { cat ~/Downloads/ssl.crt; echo; cat ~/Downloads/chain_all_ssl.crt; echo; } | sed '/^[[:space:]]*$/d' | tr -d '\r' > ~/dh365-ssl/fullchain.pem
   ```
4. 서버에 올려 교체:
   ```bash
   scp ~/dh365-ssl/fullchain.pem ~/dh365-ssl/dh365.co.kr.key dh365:/tmp/
   ssh dh365 'set -e; D=$(date +%Y%m%d)
     sudo cp -a /etc/ssl/dh365 /root/ssl-dh365.bak-$D
     sudo install -m 644 /tmp/fullchain.pem /etc/ssl/dh365/fullchain.pem
     sudo install -m 600 /tmp/dh365.co.kr.key /etc/ssl/dh365/dh365.co.kr.key
     rm -f /tmp/fullchain.pem /tmp/dh365.co.kr.key
     sudo nginx -t && sudo systemctl reload nginx'
   echo | openssl s_client -connect dh365.co.kr:443 -servername dh365.co.kr 2>/dev/null | openssl x509 -noout -enddate   # 새 만료일 확인
   ```
5. PC의 `~/dh365-ssl/dh365.co.kr.key`와 `~/Downloads`의 인증서 파일은 지운다.
6. 상품 만료(2027-09-17) 전에 연장 결제 — 연장하면 같은 절차로 다시 교체.

### 2-1. 국가별 접근 제한 (한국에서만) — 2026-12-07 적용

관리자·견적문의·설계문의는 **한국(KR) IP에서만** 열린다. 그 밖의 페이지(메인·제품·공지·자료실·시공사례 등)는 해외에서도 열린다 — 구글 검색 로봇(미국)과 인증서 HTTP 인증(해외 서버)이 막히지 않게.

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

- 사이트 설정을 고치면 HTTPS(443) 블록의 `location /` 안에 `if ($geo_deny) { return 403; }`와 `error_page 403` 줄이 있는지 확인하고, 위 시험을 다시 한다 (2026-12-10부터 80은 리다이렉트만 하므로 차단은 443 블록에서).
- 되돌리기: `sudo cp /root/dh365.nginx.bak-20261207 /etc/nginx/sites-available/dh365 && sudo rm /etc/nginx/conf.d/geoip-kr.conf && sudo nginx -t && sudo systemctl reload nginx`

### 2-2. 요청 횟수·동시 연결 제한 — 2026-12-10

악성 봇이나 한 IP에서 몰려오는 요청을 Nginx에서 걸러 Node까지 가지 않게 한다. 한도를 넘으면 **429**를 돌려준다. 앱 안의 IP별 제한(로그인·문의 등록, `rateLimit.ts`)과는 별개이며 그보다 앞에서 동작한다.

| 구분 | 대상 | 한도 (IP 하나 기준) |
| --- | --- | --- |
| 페이지·API | 정적 파일이 아닌 요청 | 초당 10, 한 번에 60까지 |
| 정적 파일 | `/_next/static/`, `/_next/image/`, `/images/`, favicon·robots·sitemap | 초당 30, 한 번에 200까지 |
| 쓰기 | GET·HEAD가 아닌 요청 (문의 등록, 로그인, 서버 액션) | 초당 2, 한 번에 10까지 |
| 동시 요청 | 전체 | 60 |
| 타임아웃 (443 블록) | 헤더 10초, 본문·응답 20초(읽기·쓰기 사이 간격 기준), keepalive 30초 | Slowloris 대비 |

- Next.js는 페이지 하나를 열어도 미리 불러오기·이미지 요청이 수십 개 생기고 회사는 여러 명이 한 IP를 쓰므로, 사람이 닿지 않게 넉넉히 잡았다. 2026-12-10 docker nginx 1.24에서 확인한 결과: 페이지 100건을 한꺼번에 보내면 61건 통과·39건 429, 정적 파일은 250건 중 201건 통과, POST는 20건 중 11건 통과, 페이지 30건은 전부 통과.
- 서버 안(127.0.0.1)에서 보낸 요청은 세지 않는다. 특정 IP(예: 고객사 사무실)를 빼려면 `ratelimit.conf`의 `geo $rl_exempt { … }`에 `203.0.113.10 1;`처럼 추가한다.
- 막힌 기록: `sudo grep "limiting" /var/log/nginx/error.log | tail` — 정상 사용자가 막힌다는 연락을 받으면 그 IP가 찍혔는지 보고 burst를 늘린다.

| 저장소 | 서버 |
| --- | --- |
| `deploy/nginx/ratelimit.conf` (영역·키·429 설정) | `/etc/nginx/conf.d/ratelimit.conf` |
| `deploy/nginx/dh365.conf` (443 블록의 타임아웃과 `limit_req`·`limit_conn` 줄) | `/etc/nginx/sites-available/dh365` |

적용 (PC에서 저장소 최상위 폴더 기준):

```bash
scp deploy/nginx/ratelimit.conf deploy/nginx/dh365.conf dh365:/tmp/
ssh dh365 'set -e; D=$(date +%Y%m%d-%H%M)
  sudo cp /etc/nginx/sites-available/dh365 /root/dh365.nginx.bak-$D
  sudo install -m 644 /tmp/ratelimit.conf /etc/nginx/conf.d/ratelimit.conf
  sudo install -m 644 /tmp/dh365.conf /etc/nginx/sites-available/dh365
  rm -f /tmp/ratelimit.conf /tmp/dh365.conf
  if sudo nginx -t; then sudo systemctl reload nginx; echo "적용됨 (백업 /root/dh365.nginx.bak-$D)";
  else sudo cp /root/dh365.nginx.bak-$D /etc/nginx/sites-available/dh365; sudo rm -f /etc/nginx/conf.d/ratelimit.conf; echo "문법 오류 → 원래대로 되돌림"; exit 1; fi'
curl -s -o /dev/null -w "%{http_code}\n" https://dh365.co.kr/   # 200
```

- 서버의 `sites-available/dh365`가 저장소와 다르면 덮어쓸 때 서버에서만 고친 내용이 사라진다. 적용 전에 `ssh dh365 'sudo cat /etc/nginx/sites-available/dh365' | diff - <(git show b65d1a5:deploy/nginx/dh365.conf)`로 같은지 확인한다 (`b65d1a5` = 이번 변경 직전).
- 되돌리기: `sudo cp /root/dh365.nginx.bak-<날짜> /etc/nginx/sites-available/dh365 && sudo rm /etc/nginx/conf.d/ratelimit.conf && sudo nginx -t && sudo systemctl reload nginx`
- 다음 단계(미적용): fail2ban `nginx-limit-req` jail로 429가 반복되는 IP를 방화벽에서 차단, 큰 공격 대비 Cloudflare 등 앞단 보호.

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
curl -I https://dh365.co.kr/admin  # 307 → /admin/login 이면 정상
```

## 현재 운영 상태 (2026-12-02 첫 배포, 2026-12-10 도메인 전환·HTTPS)

| 항목 | 상태 |
| --- | --- |
| 서버 | `139.162.72.176` (Ubuntu 24.04.5, Node 24.23, Nginx 1.24, PM2 — 재부팅 시 자동 시작 `pm2-root`) |
| 접속 | **`https://dh365.co.kr`** (2026-12-10 DNS 전환). `http://`·www·IP 주소는 모두 `https://dh365.co.kr`로 301 (2번 참고) |
| `APP_URL`·`SITE_URL` | `https://dh365.co.kr` (2026-12-10). 앱이 같은 출처 검사를 `APP_URL`로 하므로 접속 주소와 같아야 문의 등록·관리자 처리가 됨 |
| 관리자 로그인 | HTTPS 전용 쿠키 `__Host-dh_admin`(Secure) — 2026-12-10 `APP_URL`을 https로 바꾸며 복귀 (12-08~12-10은 HTTP 임시 로그인) |
| SSL 인증서 | 카페24 SSL보안 라이트, 지금 인증서 **2027-04-04 만료 → 2027-03에 2차 인증서로 직접 교체** (2-0 참고) |
| 도메인·DNS | `dh365.co.kr` — 등록 후이즈, 네임서버 카페24. 2026-12-10 카페24 관리 화면에서 **`sdenc365`(웹호스팅)의 도메인 연결을 삭제하고 `dhfire365`(이지업 서버호스팅)에 연결**해 루트가 `139.162.72.176`을 가리키게 함 (www는 `*.dh365.co.kr` CNAME으로 루트를 따름). 메일은 네이버웍스 — 전환 뒤에도 MX 2건·SPF 유지 확인. 예전 웹호스팅(`183.111.242.27`)은 이제 403을 줌 |
| 메일 발송 | 2026-12-10 설정·발송 확인 — 네이버웍스 SMTP(`smtp.worksmobile.com:587`, 보내는 주소 `dh365@dh365.co.kr`). 값은 서버 `/srv/dh365/.env`의 `SMTP_*`·`MAIL_FROM` (4번 참고) |
| 관리자 계정 | 아이디는 작업자 PC `.env`와 같음. 이메일은 `dh365@dh365.co.kr` (2026-12-10 예시 주소 `manager@example.com`이던 것을 DB에서 직접 변경 — 관리자 화면에 이메일 변경 메뉴 없음. 백업 `/root/admin.db.bak-20261210-email`). 초기 비밀번호는 서버 `/srv/dh365/.env`의 `ADMIN_INITIAL_PASSWORD`에만 있음 (`ssh dh365 grep ADMIN_INITIAL /srv/dh365/.env`로 확인 → 첫 로그인 후 변경) |
| 배포 이력 | 2026-12-02 첫 배포 / 2026-12-04 보안 수정(`cce31c1`까지 — 로그인 잠금·업로드 용량 축소·CSP·`__Host-` 쿠키 등) 배포, Nginx `client_max_body_size` 80m. / 2026-12-08 디자이너 수정분 병합·HTTP 임시 로그인 배포. 직전 앱 백업 `/srv/dh365/app.bak-20261208` (문제 시 `app`과 바꾸고 `pm2 restart dh365`) / 2026-12-10 퍼블리셔 배포(`530ba91` — 투명 헤더 입체 로고, 인사말 회사명, 랜딩 배너·제품 슬라이더 순서, '스크린방화셔터' 명칭 통일, 관리자 본문 폭). 직전 앱 백업 `/srv/dh365/app.bak-20261210-1148` / 2026-12-10 퍼블리셔 배포(`884e281` — 헤더 대메뉴 호버 밑줄 제거, 메가메뉴 세부 메뉴 펼침 동기화). 직전 앱 백업 `/srv/dh365/app.bak-20261210-1211` / 2026-12-10 도메인 전환·HTTPS — 카페24 인증서 설치, Nginx 리다이렉트, `.env`의 `APP_URL`·`SITE_URL` 변경 (백업 `/root/dh365.nginx.bak-20261210-https`, `/root/dh365.env.bak-20261210`), 앱 재배포(`7a91a35` — SITE_URL 기본값 수정. ⚠ origin을 받지 않고 빌드해 퍼블리셔 배포분이 빠졌음). 직전 앱 백업 `/srv/dh365/app.bak-20261210-1856` / 2026-12-10 퍼블리셔 배포분(`bf204e8`까지 — 대표번호·퀵메뉴 전화 아이콘 등)과 합쳐 재배포(`9a638ef`). 직전 앱 백업 `/srv/dh365/app.bak-20261210-2002` / 2026-12-10 퍼블리셔 배포(`e3f0b3d` — 모바일 조직도 사업장 상자, 모바일 배너 도면 배경 겹침, 모바일 탭 화살표 숨김). 직전 앱 백업 `/srv/dh365/app.bak-20261210-2034` / 2026-12-10 퍼블리셔 배포(`3e54940` — 모바일 2번 배너 셔터 그림 위치·크기). 직전 앱 백업 `/srv/dh365/app.bak-20261210-2040` / 2026-12-10 20:42 Nginx 요청 횟수·동시 연결 제한·타임아웃 적용(2-2, `conf.d/ratelimit.conf` 추가). 직전 사이트 설정 백업 `/root/dh365.nginx.bak-20261210-2042` / 2026-12-10 퍼블리셔 배포(`784f2c2` — 모바일 2번 배너 세로 치수 잘림 수정). 직전 앱 백업 `/srv/dh365/app.bak-20261210-2044` / 2026-12-15 15:57 배포(`b17cd41` — 설계문의 등록 시에도 관리자 알림 메일, 브랜치 `fix/design-inquiry-notify`). 직전 앱 백업 `/srv/dh365/app.bak-20261215-1557` / 2026-12-15 20:11 배포(`65455c7` — 관리자로 로그인하면 고객 페이지의 견적·설계문의 글을 비밀번호 없이 열람, 브랜치 `feat/admin-read-inquiry`). 직전 앱 백업 `/srv/dh365/app.bak-20261215-2011` / 2026-12-16 11:58 배포(`8b2e401` — 견적·설계문의 알림 메일 제목에 제품·지역 표시, 본문에 이메일·문의 내용 포함, 브랜치 `feat/inquiry-mail-content`). 직전 앱 백업 `/srv/dh365/app.bak-20261216-1158` / 2026-12-16 12:08 퍼블리셔 배포(`b355b32` — 고객 요청: 시공사례 순서, 설계문의를 견적문의 메뉴로, 대표번호 031-388-0228 추가, 본사 주소, 복합셔터 품질인정서 저해상도·원본 보기 제거). 직전 앱 백업 `/srv/dh365/app.bak-20261216-1208` / 2026-12-18 16:11 퍼블리셔 배포(`f9074be` — 시공사례 '단열/내풍압' 명칭, 메인 '인정제품 시공' 사진, 스틸 단열내풍압셔터 사진 2장 교체). 직전 앱 백업 `/srv/dh365/app.bak-20261218-1611` / 2026-12-18 16:30 퍼블리셔 배포(`7327efa` — 본문이 짧은 페이지에서도 푸터가 화면 맨 아래에 붙게). 직전 앱 백업 `/srv/dh365/app.bak-20261218-1630` / 2026-12-21 16:45 퍼블리셔 배포(`0a65786` — 메인 방범셔터 카드 사진 교체, 내풍압셔터 현장 사진·영상 적용(메인 카드, 제품소개 배너·분류 카드, 상세 갤러리)). 직전 앱 백업 `/srv/dh365/app.bak-20261221-1645` |
| 국가별 접근 제한 | 2026-12-07 적용 — 관리자·견적문의·설계문의는 한국에서만 (2-1 참고) |
| 앱 실행 계정 | root (`pm2-root`) — 전용 계정으로 바꾸는 작업 예정 |
| 데이터 | 서버 DB를 새로 만들어 기존 공지 8·자료실 12·FAQ 13·시공사례 27건이 자동으로 들어감 (작업자 PC의 DB는 올리지 않음) |

**DNS 전환 (2026-12-10 완료)**: 인증서를 새 서버에 먼저 설치(도메인 기준 발급이라 DNS 전환 전에도 가능) → 카페24에서 `sdenc365` 웹호스팅의 dh365.co.kr 연결 삭제 → `dhfire365` 서버호스팅에 도메인 연결 → 반영 확인(`dig +short dh365.co.kr @8.8.8.8`)과 MX·SPF 유지 확인(`dig +short dh365.co.kr MX`) → Nginx 80→443 리다이렉트 → `/srv/dh365/.env`의 `APP_URL`·`SITE_URL`=`https://dh365.co.kr` → `pm2 restart dh365` (관리자는 한 번 다시 로그인). 브라우저가 예전 IP를 기억하면 잠시 403(예전 호스팅)이 보일 수 있음 → 크롬 `chrome://net-internals/#dns`에서 캐시 비우기.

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
