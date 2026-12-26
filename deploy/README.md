# Triển khai lên VPS

Một VPS chạy `docker compose`: Caddy nhận HTTPS ở cổng 443, hỏi mật khẩu chung (basic auth), rồi chia đường:

```
Internet ──443──> Caddy (HTTPS + basic auth) ─┬─ /mcp ───────────> mcp:8080     (máy chủ MCP, không mật khẩu chung)
                                              ├─ /api/*, /docs ──> backend:8000 (FastAPI)
                                              └─ còn lại ────────> web:3000     (Next.js standalone)
```

Backend, web và mcp không mở cổng ra ngoài, chỉ nói chuyện trong mạng nội bộ của compose. Không chạy `compose.yaml` một mình trên server công khai: nó mở cổng 3000 không HTTPS, không mật khẩu.

`/mcp` nằm ngoài lớp mật khẩu chung là có chủ ý: harness chỉ gửi được một header `Authorization`, nên nó không thể vừa qua `basic_auth` vừa mang token. Đường đó tự bảo vệ bằng token `sgt_` của từng người.

| File | Việc |
|---|---|
| `../compose.yaml` | Ba service `backend`, `web`, `mcp`; dùng được cả trên máy cá nhân |
| `compose.prod.yaml` | Lớp phủ cho server: thêm Caddy, đóng cổng 3000/8000/8080, `restart: unless-stopped` |
| `Caddyfile` | HTTPS tự động, basic auth, chia `/mcp`, `/api/*` và phần còn lại |
| `env.prod.example` | Mẫu `deploy/.env.prod` (tên miền, mật khẩu, giới hạn RAM/CPU) |
| `update.sh` | `git pull` repo này, build lại, khởi động lại |
| `unit-test.sh` | Chạy unit case của một hàm trên mã đang có ở server |
| `../.github/workflows/deploy.yml` | Chạy unit test, rồi chạy `update.sh` qua SSH khi push lên `dev` (khi đã cấu hình) |

## Chuẩn bị

- **VPS** Ubuntu 22.04/24.04, từ 1 vCPU, 2 GB RAM, 20 GB ổ đĩa (build Next.js là bước cần RAM nhất).
- **Tên miền** có bản ghi DNS `A` trỏ về IP của VPS; Caddy cần nó để xin chứng chỉ HTTPS.
- **Quyền đọc repo này**: dùng một deploy key chỉ đọc.

## Cài đặt (một lần)

```bash
# 1. Docker và tường lửa
curl -fsSL https://get.docker.com | sh
sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw allow 443/udp && sudo ufw enable

# 2. Lấy mã nguồn
sudo mkdir -p /opt/specgate && sudo chown "$USER" /opt/specgate && cd /opt/specgate
git clone git@github.com:<tài-khoản>/<repo-này>.git spec_gate

# 3. Cấu hình
cd spec_gate
cp deploy/env.prod.example deploy/.env.prod
docker run --rm caddy:2 caddy hash-password --plaintext 'mat-khau-cua-ban'   # dán vào BASIC_HASH, giữ nháy đơn
nano deploy/.env.prod                                                         # DOMAIN, BASIC_USER, BASIC_HASH, BACKEND_MEM/CPUS
cp backend/.env.example backend/.env && nano backend/.env                     # SECRET_KEY, OAuth, LLM_FAKE=false, AUTH_DEV_LOGIN=false

# 4. Chạy
./deploy/update.sh
```

Lần build đầu mất vài phút. Xem Caddy xin chứng chỉ bằng `docker compose --env-file deploy/.env.prod -f compose.yaml -f deploy/compose.prod.yaml logs -f caddy`, rồi mở `https://<tên-miền>`.

## Đăng nhập Google, GitHub và mã email

Ba cách đăng nhập đều chạy qua backend. Địa chỉ gọi lại (callback) có dạng `<PUBLIC_API_URL>/api/v1/auth/<google|github>/callback`. Trên server, Caddy chuyển `/api/*` thẳng tới backend, nên `PUBLIC_API_URL` và `FRONTEND_URL` cùng là `https://<tên-miền>`.

### Google

1. Vào [Google Cloud Console](https://console.cloud.google.com/) và tạo một project, ví dụ `specgate-demo`.
2. **APIs & Services → OAuth consent screen**: chọn **External**, điền tên ứng dụng và email hỗ trợ. Ở **Test users**, thêm email Google của mọi người sẽ đăng nhập thử. Khi ứng dụng còn ở trạng thái **Testing**, chỉ những email này đăng nhập được.
3. **Credentials → Create credentials → OAuth client ID**, loại **Web application**:
   - Authorized JavaScript origins: `https://<tên-miền>`
   - Authorized redirect URIs: `https://<tên-miền>/api/v1/auth/google/callback`
4. Chép Client ID và Client secret vào `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

### GitHub

1. Vào **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Homepage URL: `https://<tên-miền>`. Authorization callback URL: `https://<tên-miền>/api/v1/auth/github/callback`.
3. Tạo xong, bấm **Generate a new client secret**, rồi chép vào `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`.

Mỗi OAuth App của GitHub chỉ nhận một callback. Muốn thử trên máy thì tạo thêm một app riêng với callback `http://localhost:8000/api/v1/auth/github/callback`.

### Mã gửi qua email (SMTP)

Với Gmail, bật xác minh 2 bước cho tài khoản gửi, rồi tạo **App password** tại `https://myaccount.google.com/apppasswords`. Không dùng mật khẩu đăng nhập Gmail. Có thể dùng dịch vụ gửi thư khác: port 465 dùng TLS ngay từ đầu, các port khác dùng STARTTLS.

### Điền `backend/.env` trên server

```bash
SECRET_KEY=<python -c "import secrets;print(secrets.token_urlsafe(48))">
FRONTEND_URL=https://<tên-miền>
PUBLIC_API_URL=https://<tên-miền>
COOKIE_SECURE=true
AUTH_DEV_LOGIN=false
LLM_FAKE=false
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=<địa chỉ gửi>@gmail.com
SMTP_PASSWORD=<app password 16 ký tự>
SMTP_FROM_ADDRESS=SpecGate <<địa chỉ gửi>@gmail.com>
```

Chạy lại `./deploy/update.sh`, rồi kiểm tra từng bước:

1. `curl -u <BASIC_USER>:<mật-khẩu> https://<tên-miền>/api/v1/auth/providers` trả `{"google":true,"github":true,"devLogin":false,"email":true}`.
2. Trang `/login` có hai nút Google, GitHub và ô email; không còn màn giả lập.
3. Đăng nhập lần lượt bằng Google, bằng GitHub, và bằng mã email. Lần đầu mỗi cách phải mở màn nhập API key, lần sau mở Trang chủ.

| Lỗi thường gặp | Nguyên nhân |
| --- | --- |
| Google báo `redirect_uri_mismatch` | Redirect URI trong Console khác `PUBLIC_API_URL` + `/api/v1/auth/google/callback` (sai `https`, thừa `/` cuối, hoặc sai tên miền) |
| Google báo `access_denied` hoặc "app chưa được xác minh" | Email chưa có trong Test users |
| Quay về `/login?error=oauth` | Sai client secret, hoặc mã đổi token đã hết hạn; xem `docker compose logs backend` |
| Đăng nhập xong vẫn bị đá ra `/login` | `COOKIE_SECURE=true` nhưng trang mở bằng `http`, hoặc `FRONTEND_URL` khác tên miền đang mở |
| Ô email không hiện | Thiếu `SMTP_HOST` hoặc `SMTP_FROM_ADDRESS` |
| Báo "Không gửi được email" | Sai app password, hoặc nhà mạng chặn port 587; xem log backend (log không chứa mã) |

## Unit test chạy trong mỗi lần deploy

Image `backend` và `mcp` có một bước `unit-test` trong Dockerfile: unit case Lab 2 chạy bằng đúng Python và thư viện mà server sẽ dùng. Test trượt thì `docker compose ... up -d --build` dừng ở bước build, container đang chạy được giữ nguyên. Bước này có cả khi chạy tay `./deploy/update.sh` lẫn khi GitHub Actions deploy. Muốn thử trước trên máy (cần Docker đang chạy), ở thư mục gốc:

```bash
docker compose build backend mcp
```

## Chạy unit test của một hàm trên server

Dùng khi cần chạy test của đúng một hàm trên bản deploy, ví dụ hàm do giảng viên chỉ định. Tên hàm là tên sheet trong Lab 2, số phía sau là mã UTCID (không bắt buộc):

```bash
ssh <user>@<server>
cd /opt/specgate/spec_gate
./deploy/unit-test.sh decide
./deploy/unit-test.sh run 3
```

Gõ `./deploy/unit-test.sh` không kèm tên để xem danh sách hàm. Script dựng bước `test-runner` của Dockerfile rồi chạy pytest trong một container tạm: không gắn volume dữ liệu, không có mạng, chạy xong tự xoá, nên không đụng tới web đang phục vụ. Dòng `code:` cho biết commit đang được test.

Ca đang chờ sửa lỗi được đánh dấu `xfail` trong mã test nên build image và CI vẫn qua. Script này chạy với `--runxfail`, vì vậy các ca đó hiện `FAILED` đúng như cột Passed/Failed của Lab 2.

## Tự deploy khi push (GitHub Actions)

`deploy.yml` chỉ chạy khi repo có biến `DEPLOY_HOST`, nên chưa cấu hình thì không đỏ. Vào **Settings → Environments → production** của repo:

- Variables: `DEPLOY_HOST` (IP hoặc tên miền VPS), `DEPLOY_USER` (user SSH), `DEPLOY_DIR` (mặc định `/opt/specgate/spec_gate`).
- Secret: `DEPLOY_SSH_KEY` là khoá riêng của một cặp khoá chỉ dùng để deploy; khoá công khai thêm vào `~/.ssh/authorized_keys` của user đó trên VPS. User này cần chạy được `docker`.

Từ đó mỗi lần push lên `dev` có thay đổi ở `web_ui/`, `backend/`, `mcp_server/`, `deploy/` hoặc `compose.yaml`, workflow chạy test trước (`backend.yml`: toàn bộ pytest của backend và unit case Lab 2 của MCP). Test đạt thì mới SSH vào VPS, chuyển mã trên server sang nhánh `dev` và chạy `./deploy/update.sh`; test trượt thì bản đang chạy được giữ nguyên. Chạy tay ở tab Actions → deploy → Run workflow.

Nếu environment `production` có giới hạn **Deployment branches**, hãy cho phép nhánh `dev`. Trước lần deploy đầu từ một bản cũ, sao lưu SQLite theo lệnh ở mục Vận hành.

## Vận hành

```bash
alias sg='docker compose --env-file deploy/.env.prod -f compose.yaml -f deploy/compose.prod.yaml'
sg ps                 # trạng thái
sg logs -f backend    # log
sg down               # dừng, giữ dữ liệu; "down -v" xoá luôn SQLite
docker run --rm -v specgate_backend-data:/d -v "$PWD":/b busybox tar czf /b/backup.tgz -C /d .   # sao lưu
```

## Hạn chế cần biết

- **Đăng nhập trong web hiện là giả lập bằng cookie** (chưa có Supabase Auth), nên lớp bảo vệ thật là mật khẩu chung của Caddy. Đừng bỏ `basic_auth` khi chưa có auth thật. Riêng `/mcp` không có lớp đó, nên nó phải giữ `MCP_ALLOWED_HOSTS` và `MCP_ALLOWED_ORIGINS` đúng; xem `../mcp_server/README.md`.
- Code do LLM sinh chạy trong container backend (bỏ capability, giới hạn RAM/CPU/tiến trình) nhưng vẫn có mạng; đừng chạy chung VPS với dịch vụ nhạy cảm khác.
- Hỏi đáp (`POST /api/run`) vẫn trả 501 cho tới khi engine trong `backend/app/judge.py` xong.
- Cấu hình đã kiểm tra bằng `docker compose config` và build thử web ở chế độ standalone; chưa chạy thật trên VPS.
