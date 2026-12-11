# Cài đặt SpecGate

Hướng dẫn cài từ đầu trên một máy sạch, rồi nối máy chủ MCP vào một harness (công cụ lập trình có agent). Viết cho
người ngoài nhóm: làm đúng thứ tự dưới đây là chạy được, không cần đọc mã nguồn.

Phần MCP cài đặt chi tiết hơn ở [`mcp_server/README.md`](mcp_server/README.md). Triển khai lên server công khai ở
[`deploy/README.md`](deploy/README.md). Quyết định thiết kế đã chốt ở
[`docs/mcp-server-design.md`](docs/mcp-server-design.md).

## 1. Cần có trước

| Thứ | Bản đã kiểm |
|---|---|
| Docker | 29.9.3 (kèm Docker Compose v5.7.0) |
| Git | bất kỳ |

Không cần cài Python hay Node trên máy: cả ba service chạy trong container.

## 2. Lấy mã nguồn

```bash
git clone https://github.com/Jin2509/Specgate_BlackBoard.git
cd Specgate_BlackBoard
git checkout dev
```

## 3. Cấu hình backend

Image dựng từ repo **không** kèm `backend/.env` (file này bị gitignore), và không có `backend/.env` thì không đăng
nhập được. Chép mẫu:

```bash
cp backend/.env.example backend/.env
```

Ba dòng cần đúng trong `backend/.env`:

```bash
LLM_FAKE=true          # agent giả tất định: không gọi mạng, không tốn tiền
AUTH_DEV_LOGIN=true    # chỉ trên máy riêng: đăng nhập giả lập, vào được mọi tài khoản không cần mã
DATABASE_URL=sqlite:///./specgate.db
```

`DATABASE_URL` trong `.env` không phải cái được dùng khi chạy bằng compose: `compose.yaml` ghi đè thành
`sqlite:////data/specgate.db` trên volume `backend-data`. Đặt nó vì vẫn cần khi chạy backend ngoài Docker.

Đổi `SECRET_KEY` trên server thật. Nó ký phiên đăng nhập và sinh khóa mã hóa API key:

```bash
python -c "import secrets;print(secrets.token_urlsafe(48))"
```

## 4. Chạy cả hệ thống

```bash
docker compose up -d --build
```

Ba service dựng lên:

| Service | Địa chỉ trên máy | Việc |
|---|---|---|
| `web` | http://localhost:3000 | Giao diện Next.js |
| `backend` | http://localhost:8000/docs | API FastAPI |
| `mcp` | http://127.0.0.1:8080 | Máy chủ MCP cho harness |

Cổng 8080 chỉ mở trên `127.0.0.1`, nên máy khác trong mạng LAN không vào được. Đó là chủ ý.

Kiểm tra:

```bash
docker compose ps                      # cả ba phải "healthy"
curl http://localhost:8000/api/v1/health    # {"status":"ok"}
curl http://127.0.0.1:8080/health           # {"status":"ok"}
```

## 5. Nạp dữ liệu mẫu

```bash
docker compose exec backend python -m app.ws.seed
```

Có ba tài khoản để thử: GitHub `Lan` (chủ workspace "Đồ án Kiểm chứng"), GitHub `Long` (thành viên), Google `Trang`
(có key riêng, chưa vào workspace chung nào).

Mở http://localhost:3000 → `/login` → chọn Google hoặc GitHub → chọn một tài khoản ở màn giả lập.

## 6. Tạo token cho harness

Token là thứ duy nhất harness cần, ngoài địa chỉ máy chủ.

Trên website, màn **Token truy cập** nằm cạnh màn nhập API key: bấm tạo, đặt tên (ví dụ `[CC] trên laptop`), chép
token ngay — nó chỉ hiện một lần.

Chưa có màn đó thì gọi thẳng API. Hai bước:

```bash
# 1) Đăng nhập lấy phiên (máy dev, AUTH_DEV_LOGIN=true)
curl -X POST http://localhost:8000/api/v1/auth/dev-sessions \
  -H "Content-Type: application/json" \
  -d '{"provider":"google","login":"trang@example.edu"}'
# → {"token":"...","user":{...},...}

# 2) Tạo token, dán token ở bước 1 vào đây
curl -X POST http://localhost:8000/api/v1/me/tokens \
  -H "Authorization: Bearer <token bước 1>" \
  -H "Content-Type: application/json" \
  -d '{"name":"[CC] trên laptop","scopes":"read"}'
# → {"id":"...","token":"sgt_...","prefix":"sgt_..."}
```

Chuỗi `sgt_...` chỉ hiện đúng lần này. Máy chủ chỉ giữ mã băm sha256 và 12 ký tự đầu, nên không ai đọc ngược ra
được, kể cả người quản trị. Làm mất thì tạo token mới.

Kiểm tra token còn sống:

```bash
curl http://localhost:8000/api/v1/me -H "Authorization: Bearer sgt_..."
```

Token **không tự hết hạn**, nên thu hồi là cách cắt duy nhất. Xem danh sách rồi thu hồi:

```bash
curl http://localhost:8000/api/v1/me/tokens -H "Authorization: Bearer <phiên đăng nhập>"
curl -X DELETE http://localhost:8000/api/v1/me/tokens/<id> -H "Authorization: Bearer <phiên đăng nhập>"
```

Token thu hồi mất hiệu lực ngay ở lời gọi kế tiếp, không phải chờ phiên nào đóng.

## 7. Nối harness

Địa chỉ máy chủ:

- chạy trên máy bạn: `http://127.0.0.1:8080/mcp`
- chạy trên server: `https://<tên-miền>/mcp`

Cần đúng hai thứ: URL ở trên, và header `Authorization: Bearer sgt_...`.

Để token trong biến môi trường, đừng dán thẳng vào tệp cấu hình — tệp cấu hình hay bị lỡ tay đưa lên GitHub.

```bash
export SPECGATE_TOKEN="sgt_..."
```

### LobeHub

Settings → MCP / Plugin → thêm máy chủ loại **Streamable HTTP**: URL `http://127.0.0.1:8080/mcp`, header
`Authorization: Bearer <token>`. LobeHub chạy trong trình duyệt cần thêm origin của nó vào `MCP_ALLOWED_ORIGINS`
(xem mục 9).

### Cursor — `~/.cursor/mcp.json`

```json
{
  "mcpServers": {
    "specgate": {
      "url": "http://127.0.0.1:8080/mcp",
      "headers": { "Authorization": "Bearer ${env:SPECGATE_TOKEN}" }
    }
  }
}
```

### Codex — `~/.codex/config.toml`

```toml
[mcp_servers.specgate]
url = "http://127.0.0.1:8080/mcp"
bearer_token_env_var = "SPECGATE_TOKEN"
```

### Antigravity

Mục MCP trong Settings, thêm máy chủ với URL `http://127.0.0.1:8080/mcp` và header `Authorization: Bearer <token>`.
Nếu công cụ cho sửa tệp cấu hình JSON thì dạng là:

```json
{
  "mcpServers": {
    "specgate": {
      "serverUrl": "http://127.0.0.1:8080/mcp",
      "headers": { "Authorization": "Bearer <token>" },
      "timeoutSeconds": 300
    }
  }
}
```

### Copilot, và harness khác

Chỗ nào khai được một MCP server kiểu HTTP/Streamable thì điền đúng hai thứ ở trên. Tên khoá trong tệp cấu hình
khác nhau giữa các bản; lấy theo tài liệu của chính harness đó.

## 8. Kiểm tra đã nối được

Trong harness, hỏi:

> Dùng SpecGate, cho tôi biết tôi là ai và tôi đang ở những workspace nào.

Agent phải gọi `whoami` rồi `list_workspaces` và trả về tên bạn cùng danh sách workspace. Nếu nó trả lời chung
chung mà không gọi công cụ nào, xem mục 9.

Thử tiếp, để chắc dữ liệu đúng chứ không chỉ kết nối được:

> Đọc bảng ý tưởng của workspace đó, cho tôi biết ý nào đang bàn và ai đề xuất.

Agent phải gọi `get_board` và nêu đúng tên người đưa ý lên.

## 9. Khi không nối được

Ba lỗi dưới đây hiện ra ở harness **giống hệt nhau** — "không kết nối được" — nên phải soi từng lớp.

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| **421** Misdirected Request | `Host` client gửi không có trong `MCP_ALLOWED_HOSTS` | Trên server, thêm **tên miền trần** (`specgate.example.com`, không kèm cổng) vào biến |
| **403** Forbidden | Harness chạy trong trình duyệt gửi `Origin` lạ | Thêm origin đó vào `MCP_ALLOWED_ORIGINS` |
| **401** hoặc `UNAUTHENTICATED` | Thiếu token, token sai, hoặc đã thu hồi | Tạo token mới ở mục 6 |

Gọi thử trực tiếp để biết lớp nào chặn:

```bash
curl -i https://<tên-miền>/mcp -X POST \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Authorization: Bearer $SPECGATE_TOKEN" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"probe","version":"0"}}}'
```

- **421** → sai `MCP_ALLOWED_HOSTS`.
- **403** → sai `MCP_ALLOWED_ORIGINS`.
- **401** → sai token.
- **200** → máy chủ ổn; lỗi nằm ở cấu hình harness.

Hai nguyên nhân hay gặp nữa:

- **Kết nối đứt giữa chừng.** Caddy phải chuyển dữ liệu ngay (`flush_interval -1`) và báo đúng là kết nối gốc dùng
  HTTPS. `deploy/Caddyfile` đã đặt sẵn; đừng bỏ khi sửa tay.
- **Mật khẩu chung của Caddy.** Harness chỉ gửi được một header `Authorization`, nên không thể vừa qua `basic_auth`
  vừa mang token. `/mcp` và `/.well-known/*` phải nằm ngoài lớp mật khẩu, đúng như trong `deploy/Caddyfile`.

## 10. Biến môi trường của máy chủ MCP

Tên có tiền tố `MCP_`. Đặt trong `compose.yaml`, hoặc trong `mcp_server/.env` khi chạy riêng.

| Biến | Mặc định | Việc |
|---|---|---|
| `MCP_BACKEND_URL` | `http://backend:8000` | Địa chỉ backend. **Không** phải `SPECGATE_BACKEND_URL` |
| `MCP_API_PREFIX` | `/api/v1` | Tiền tố đường dẫn API |
| `MCP_PUBLIC_URL` | `http://localhost:8080/mcp` | Địa chỉ công khai, chỉ để ghi tài liệu |
| `MCP_ALLOWED_HOSTS` | `localhost:8080,127.0.0.1:8080` | Tên miền client gửi trong `Host`; sai thì **421** |
| `MCP_ALLOWED_ORIGINS` | ba origin của LobeHub | Origin của harness chạy trong trình duyệt; sai thì **403** |
| `MCP_WRITE_TOOLS` | `false` | Bật sáu công cụ ghi (đợt này để tắt) |
| `MCP_MAX_RESULT_CHARS` | `20000` | Trần ký tự một kết quả |
| `MCP_BRIEF_MAX_CHARS` | `8000` | Trần riêng của bản tổng hợp |
| `MCP_CHANNEL_PAGE_DEFAULT` | `50` | Số tin mỗi lần đọc kênh |
| `MCP_CHANNEL_PAGE_MAX` | `200` | Trần số tin mỗi lần |
| `MCP_REQUEST_TIMEOUT_S` | `30` | Chờ backend tối đa bao lâu |

Trên server thật, `deploy/compose.prod.yaml` tự đặt `MCP_ALLOWED_HOSTS` theo `${DOMAIN}`.

## 11. Dừng và xoá

```bash
docker compose down        # dừng, giữ dữ liệu
docker compose down -v     # dừng và xoá luôn volume, mất hết workspace và token
```

Sau `down -v`, chạy lại mục 4 và 5 để có dữ liệu.

## 12. Chạy bộ kiểm thử

```bash
# backend
docker run --rm -v "$PWD/backend:/src:ro" python:3.14-slim sh -c \
  "cp -r /src /tmp/b && cd /tmp/b && pip install -q -e '.[dev]' && pytest -q"

# máy chủ MCP: cần backend đang chạy ở 127.0.0.1:8000
cd mcp_server && python -m venv .venv && ./.venv/bin/pip install -e ".[dev]" && ./.venv/bin/pytest -q
```

Bộ test MCP dựng máy chủ thật trên một cổng trống rồi nói chuyện với nó bằng client MCP thật, nên nó kiểm cả
transport, kiểm tra `Host` và luồng SSE chứ không chỉ gọi thẳng hàm. Nó tự tạo workspace, token và dữ liệu mẫu trên
backend đang chạy, và dùng lại nếu đã có.

## 13. Lên server công khai

Không chạy `docker compose up` trần trên máy có IP công khai: nó mở cổng 3000 và 8000 không HTTPS, không mật khẩu.
Dùng lớp phủ production, có Caddy làm HTTPS và mật khẩu chung:

```bash
cp deploy/env.prod.example deploy/.env.prod
# điền DOMAIN, BASIC_USER, BASIC_HASH
docker compose --env-file deploy/.env.prod -f compose.yaml -f deploy/compose.prod.yaml up -d --build
```

Chi tiết, kể cả tự động hoá qua GitHub Actions, ở [`deploy/README.md`](deploy/README.md).
