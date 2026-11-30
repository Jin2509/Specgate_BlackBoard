# SpecGate MCP server

Máy chủ MCP cho SpecGate (flow §15): một harness có agent (LobeHub, Cursor, Codex, Antigravity, Copilot) đọc được
bảng ý tưởng, bản tổng hợp, bảng phân công và tin kênh của nhóm, bằng token của chính người hỏi.

Máy chủ này không đọc thẳng cơ sở dữ liệu và không giữ bí mật nào. Mỗi lời gọi chuyển nguyên `Authorization:
Bearer sgt_...` của người hỏi sang backend, nên mọi kiểm tra quyền vẫn nằm một chỗ.

## Lấy token

Token là thứ duy nhất bạn cần ngoài địa chỉ máy chủ. Token tách riêng khỏi phiên đăng nhập trên trình duyệt:
đăng xuất khỏi website không làm token mất hiệu lực, và thu hồi token không đăng xuất bạn.

```bash
# Trên website: màn "Token truy cập" cạnh màn nhập API key. Hoặc gọi thẳng API:
curl -X POST http://localhost:8000/api/v1/me/tokens \
  -H "Authorization: Bearer <phiên đăng nhập>" \
  -H "Content-Type: application/json" \
  -d '{"name": "[CC] trên laptop", "scopes": "read"}'
```

Kết quả có `token` **đúng một lần**. Máy chủ chỉ giữ mã băm sha256 và 12 ký tự đầu, nên không ai đọc ngược ra
được, kể cả người quản trị. Làm mất thì tạo token mới.

Token **không tự hết hạn**, nên thu hồi là cách duy nhất để cắt nó:

```bash
curl -X DELETE http://localhost:8000/api/v1/me/tokens/<id> -H "Authorization: Bearer <phiên đăng nhập>"
```

Danh sách token chỉ hiện tên, vài ký tự đầu, ngày tạo và lần dùng gần nhất, đủ để biết token nào cần thu hồi khi
lỡ dán vào một tệp cấu hình rồi đưa lên GitHub.

## Chạy máy chủ

Cách thường dùng: chạy cả hệ thống, service `mcp` dựng kèm.

```bash
docker compose up -d --build          # web :3000, backend :8000, mcp :8080 (chỉ trên máy này)
curl http://127.0.0.1:8080/health     # {"status":"ok"}
```

Trên server công khai, Caddy mở `/mcp` ra HTTPS và bỏ lớp mật khẩu chung cho riêng đường đó; xem
`../deploy/README.md`.

Chạy riêng để sửa mã:

```bash
cd mcp_server
python -m venv .venv && ./.venv/bin/pip install -e ".[dev]"
MCP_BACKEND_URL=http://127.0.0.1:8000 uvicorn app.main:app --port 8080
```

## Nối harness

Địa chỉ máy chủ là `https://<tên-miền>/mcp` trên server, hoặc `http://127.0.0.1:8080/mcp` khi chạy trên máy bạn.
Token để trong biến môi trường, đừng dán thẳng vào tệp cấu hình.

**LobeHub** (web hoặc desktop): Settings → MCP / Plugin → thêm máy chủ loại **Streamable HTTP**

- URL: `https://<tên-miền>/mcp`
- Header: `Authorization: Bearer <token>`

**Cursor** (`~/.cursor/mcp.json`)

```json
{ "mcpServers": { "specgate": { "url": "https://<tên-miền>/mcp",
                                "headers": { "Authorization": "Bearer ${env:SPECGATE_TOKEN}" } } } }
```

**Codex** (`~/.codex/config.toml`)

```toml
[mcp_servers.specgate]
url = "https://<tên-miền>/mcp"
bearer_token_env_var = "SPECGATE_TOKEN"
```

**Antigravity** (`~/.gemini/config/mcp_config.json`)

```json
{ "mcpServers": { "specgate": { "serverUrl": "https://<tên-miền>/mcp/",
                                "headers": { "Authorization": "Bearer <token>" },
                                "timeoutSeconds": 300 } } }
```

Sau khi nối, harness chào máy chủ và xin danh sách việc làm được. Thử ngay bằng câu: *"Dùng SpecGate, cho tôi biết
tôi là ai và tôi đang ở những workspace nào."*

## Máy chủ mở những gì

Mười công cụ đọc:

| Công cụ | Trả về |
|---|---|
| `whoami` | Tên bạn, agent riêng và mô hình, 4 ký tự cuối của key (không bao giờ là key) |
| `list_workspaces` | Workspace bạn đang ở, vai, số tin chưa đọc, số lần được nhắc, số yêu cầu chờ duyệt |
| `get_workspace` | Đề bài, thành viên kèm vai và agent, danh sách kênh |
| `get_board` | Bốn cột ý tưởng, mỗi thẻ kèm người đưa lên, lý do chốt hay loại |
| `get_brief` | Bản tổng hợp mới nhất, Markdown, cắt ở 8.000 ký tự và nói rõ đã cắt |
| `list_tasks` | Bảng phân công: người phụ trách, hạn chót, việc quá hạn, bảng có khóa không |
| `read_channel` | Tin trong kênh, mặc định 50, tối đa 200, đọc tiếp bằng `nextCursor` |
| `get_conversation_context` | Đúng khung "Agent đang đọc" của một hội thoại riêng của bạn |
| `list_highlights` | Các đoạn bạn đã highlight, mỗi đoạn kèm người nói |
| `list_join_requests` | Yêu cầu bạn đã gửi; nếu bạn là chủ, thêm các yêu cầu đang chờ bạn duyệt |

Ba tài liệu đọc sẵn cho harness biết gắn ngữ cảnh vào câu hỏi:
`specgate://workspace/{id}/brief`, `.../board`, `.../tasks`.

Ba câu hỏi mẫu: `review_my_tasks`, `summarize_channel`, `draft_board_idea`.

Sáu công cụ ghi (`post_channel_message`, `create_board_item`, `create_task`, `set_task_status`,
`ask_personal_agent`, `send_answer_to_channel`) chỉ hiện khi đặt `MCP_WRITE_TOOLS=true`. Đợt này để tắt.

Những việc không bao giờ làm được qua harness: nhập hay xóa API key, chốt hay loại ý, xóa thành viên, đổi mã tham
gia, sửa đề bài, khóa bảng, duyệt yêu cầu tham gia, xóa hội thoại, theo dõi kênh theo thời gian thực.

## Biến môi trường

Tên biến có tiền tố `MCP_` (xem `.env.example`).

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `MCP_BACKEND_URL` | `http://backend:8000` | Địa chỉ backend trong mạng compose. **Không** phải `SPECGATE_BACKEND_URL` |
| `MCP_API_PREFIX` | `/api/v1` | Tiền tố đường dẫn API |
| `MCP_PUBLIC_URL` | `http://localhost:8080/mcp` | Địa chỉ công khai, chỉ để ghi tài liệu |
| `MCP_ALLOWED_HOSTS` | `localhost:8080,127.0.0.1:8080` | Tên miền client gửi trong `Host`. Sai danh sách này thì mọi yêu cầu nhận **421** |
| `MCP_ALLOWED_ORIGINS` | 3 origin của LobeHub | Origin của harness chạy trong trình duyệt. Trình duyệt luôn gửi `Origin`; không có trong danh sách thì nhận **403** |
| `MCP_WRITE_TOOLS` | `false` | Bật sáu công cụ ghi |
| `MCP_MAX_RESULT_CHARS` | `20000` | Trần ký tự của một kết quả |
| `MCP_BRIEF_MAX_CHARS` | `8000` | Trần riêng của bản tổng hợp |
| `MCP_CHANNEL_PAGE_DEFAULT` / `_MAX` | `50` / `200` | Số tin mỗi lần đọc kênh |
| `MCP_REQUEST_TIMEOUT_S` | `30` | Chờ backend tối đa bao lâu |

## Xử lý sự cố

Ba lỗi dưới đây đều hiện ra ở harness như nhau — "không kết nối được" — nên phải soi từng lớp.

**421 Misdirected Request.** `Host` client gửi không có trong `MCP_ALLOWED_HOSTS`. Trên server, Caddy chuyển
tiếp tên miền công khai, nên danh sách phải có **tên miền trần** (`specgate.example.com`, không kèm cổng). Kiểm
tra nhanh:

```bash
curl -i https://<tên-miền>/mcp -X POST -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"probe","version":"0"}}}'
```

**403 Forbidden.** Harness chạy trong trình duyệt gửi `Origin` mà `MCP_ALLOWED_ORIGINS` không có. Thêm origin đó
vào biến, hoặc dùng harness chạy ngoài trình duyệt (desktop, CLI) — loại đó không gửi `Origin`.

**401 hoặc lời nhắn `UNAUTHENTICATED`.** Thiếu token, token sai, hoặc token đã bị thu hồi. Kiểm tra token còn
sống:

```bash
curl -s http://localhost:8000/api/v1/me -H "Authorization: Bearer sgt_..."
```

**Kết nối đứt giữa chừng, hoặc bị chuyển sang HTTP.** Caddy phải chuyển dữ liệu ngay (`flush_interval -1`) và
phải báo đúng là kết nối gốc dùng HTTPS. Trong `deploy/Caddyfile` cả hai điều này đã đặt sẵn.

**Mật khẩu chung của Caddy.** Harness chỉ gửi được một `Authorization`, nên không thể vừa qua `basic_auth` vừa
mang token. `/mcp` và `/.well-known/*` phải nằm ngoài lớp mật khẩu, đúng như trong `deploy/Caddyfile`.

## Kiểm thử

```bash
cd mcp_server
./.venv/bin/pip install -e ".[dev]"
./.venv/bin/pytest -q          # cần backend đang chạy ở 127.0.0.1:8000
```

Bộ test dựng máy chủ thật trên một cổng trống rồi nói chuyện với nó bằng client MCP thật, nên nó kiểm cả
transport, kiểm tra `Host` và luồng SSE chứ không chỉ gọi thẳng hàm. Nó tự tạo workspace, token và dữ liệu mẫu
trên backend đang chạy, và dùng lại nếu đã có.

Điều bộ test chứng minh, đúng ba điều flow §15 đòi: mọi lời gọi mang đúng token của người hỏi (thiếu, sai và đã
thu hồi đều bị từ chối); không kết quả nào chứa token hay key; danh sách công cụ khớp đúng tài liệu này.
