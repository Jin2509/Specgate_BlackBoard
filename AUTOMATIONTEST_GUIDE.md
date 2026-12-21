# Chạy kiểm thử tự động cho web

Hướng dẫn chạy bộ kiểm thử end-to-end (Playwright) của `web_ui`: chạy để xem, chạy để trình chiếu và xuất báo cáo. Mỗi test gắn tag trùng mã ca trong [docs/Kichban_Kiemthu.md](docs/Kichban_Kiemthu.md), ví dụ `@TC-UC01-01`.

## 1. Bộ test tự dựng gì

Mỗi lần chạy, Playwright ([web_ui/playwright.config.ts](web_ui/playwright.config.ts)) tự bật ba dịch vụ riêng, không đụng vào dữ liệu đang dùng:

| Dịch vụ | Địa chỉ | Ghi chú |
| --- | --- | --- |
| Backend | `http://127.0.0.1:8010` | Database SQLite riêng ở `backend/data/e2e/`, bị xóa và tạo lại mỗi lần chạy |
| Máy chủ MCP | `http://127.0.0.1:8090` | Dùng cho UC18–UC19 |
| Web (Next.js) | `http://localhost:3100` | Chạy `next dev` |

Agent chạy ở chế độ giả (`LLM_FAKE=true`), nên không cần API key thật. Mã đăng nhập qua email được ghi ra thư mục `backend/data/e2e/mail-outbox/` thay vì gửi thư. Đăng nhập Google/GitHub dùng màn giả lập. Không cần cấu hình OAuth hay SMTP.

## 2. Chuẩn bị (làm một lần)

Cần có Node.js kèm pnpm, Python 3.11 trở lên và Git.

```bash
# Web và trình duyệt cho Playwright
cd web_ui
pnpm install
pnpm exec playwright install chromium

# Môi trường Python cho backend
cd ../backend
python3 -m venv .venv
./.venv/bin/pip install -e ".[dev]"

# Môi trường Python cho máy chủ MCP
cd ../mcp_server
python3 -m venv .venv
./.venv/bin/pip install -e ".[dev]"
```

Trên Windows, thay `./.venv/bin/pip` bằng `.venv\Scripts\pip`. Script khởi động tự tìm `.venv` trong `backend/` và `mcp_server/`. Nếu không có, script dùng lệnh `python` của máy.

## 3. Trước mỗi lần chạy

- Tắt `next dev` đang chạy trong `web_ui`, vì Next.js không cho hai dev server chạy cùng một thư mục. Nếu vẫn cần giữ dev server, xem [mục 8](#8-khi-vẫn-cần-giữ-next-dev-đang-chạy).
- Kiểm tra các cổng 8010, 8090 và 3100 đang trống:

  ```bash
  lsof -nP -iTCP:8010,8090,3100 -sTCP:LISTEN
  ```

  Không có dòng nào in ra là các cổng đang trống. Nếu một cổng đã có dịch vụ, Playwright sẽ dùng luôn dịch vụ đó thay vì bật bản mới. Kết quả có thể sai nếu dịch vụ đó không phải của bộ test.

Mọi lệnh ở các mục sau chạy trong thư mục `web_ui`.

## 4. Chạy toàn bộ và xuất báo cáo

```bash
pnpm test:e2e
```

Bộ test chạy tuần tự trên Chromium (một worker), nên chạy hết mất khá lâu. Khi chạy xong:

| Kết quả | Vị trí | Dùng để |
| --- | --- | --- |
| Báo cáo HTML | `playwright-report/index.html` | Xem trên trình duyệt: lọc theo tag TC, theo file, theo trạng thái |
| Báo cáo JUnit | `test-results/e2e-junit.xml` | Nộp kèm hoặc đưa vào CI |
| Ảnh chụp, trace | `test-results/` | Chỉ có với test bị lỗi |

Mở báo cáo HTML:

```bash
pnpm exec playwright show-report
```

Với test bị lỗi, mở tab **Trace** để xem lại từng bước: ảnh màn hình, thao tác, request mạng và console.

## 5. Chạy một phần

```bash
# Một ca theo mã TC
pnpm test:e2e --grep "@TC-UC01-01"

# Nhiều ca cùng lúc
pnpm test:e2e --grep "@TC-UC01-01|@TC-UC04-01|@TC-UC12-01"

# Cả một UC theo thư mục
pnpm test:e2e tests/e2e/lab1-ui-flows/uc04-chat

# Liệt kê test mà không chạy
pnpm test:e2e --list
```

## 6. Trình chiếu trên màn hình

### UI Mode (nên dùng khi demo)

```bash
pnpm test:e2e --ui
```

Cửa sổ UI Mode gồm:

- **Bên trái:** cây test theo UC. Ô lọc nhận được tag, ví dụ `@TC-UC12-01`. Bấm ▶ để chạy một test hoặc cả thư mục.
- **Ở giữa:** timeline kèm ảnh chụp từng bước. Bấm vào một bước để xem màn hình web lúc đó, có đánh dấu chỗ được bấm và ô được gõ.
- **Bên dưới:** các tab Actions, Console, Network và Source.

Chạy xong một test, tua lại timeline để giải thích từng bước. Cách này dễ theo dõi hơn nhìn trình duyệt chạy thật.

### Xem trình duyệt tự thao tác

```bash
pnpm test:e2e --headed --grep "@TC-UC01-01"
```

Test chạy rất nhanh. Muốn đi chậm từng bước thì dùng chế độ debug: Playwright Inspector mở ra, mỗi lần bấm **Step over** thì test đi một bước.

```bash
pnpm test:e2e --debug --grep "@TC-UC01-01"
```

### Kịch bản demo gợi ý (khoảng 5 phút)

Chạy toàn bộ một lần **trước** buổi demo để có sẵn báo cáo. Khi demo:

1. Mở `pnpm test:e2e --ui`. Giới thiệu cây test theo UC và tag trùng mã TC trong kịch bản kiểm thử.
2. Chạy `@TC-UC01-01`: đăng nhập bằng tài khoản GitHub có sẵn rồi vào Trang chủ. Tua timeline.
3. Chạy `@TC-UC12-01`: hai thành viên, tin nhắn hiện ngay cho người kia mà không cần tải lại trang.
4. Chạy `@TC-UC04-01`: hỏi agent và câu trả lời hiện dần ra.
5. Mở báo cáo HTML đã chạy sẵn (`pnpm exec playwright show-report`) và cho xem tổng số ca đạt, ca lỗi.

## 7. Các bộ test khác

Báo cáo Playwright chỉ gồm test end-to-end của web. Các bộ còn lại chạy riêng:

```bash
# Unit test của web (Vitest)
cd web_ui && pnpm test

# Backend (pytest)
cd backend && ./.venv/bin/pytest -q

# Máy chủ MCP (pytest): cần backend đang chạy ở 127.0.0.1:8000
cd mcp_server && ./.venv/bin/pytest -q
```

## 8. Khi vẫn cần giữ `next dev` đang chạy

Nếu không muốn tắt dev server, cho bộ test dùng bản build thay vì bản dev:

```bash
cd web_ui
BACKEND_URL=http://127.0.0.1:8010 pnpm build
E2E_WEB_COMMAND="./node_modules/.bin/next start -p 3100" pnpm test:e2e
pnpm build   # build lại không kèm BACKEND_URL để bản build trở về cấu hình thường
```

`BACKEND_URL` được ghi cứng vào lúc build. Vì vậy phải build lại sau khi chạy test xong.

## 9. Lỗi thường gặp

| Hiện tượng | Cách xử lý |
| --- | --- |
| `Executable doesn't exist` khi mở Chromium | Chạy `pnpm exec playwright install chromium` |
| Báo hết thời gian chờ khi khởi động backend hoặc MCP | Kiểm tra đã tạo `.venv` và cài gói ở [mục 2](#2-chuẩn-bị-làm-một-lần) |
| Next.js báo đã có dev server khác đang chạy | Tắt `next dev` trong `web_ui`, hoặc làm theo [mục 8](#8-khi-vẫn-cần-giữ-next-dev-đang-chạy) |
| Kết quả lạ, dữ liệu cũ còn sót lại | Một cổng 8010, 8090 hoặc 3100 đang có dịch vụ khác; tắt dịch vụ đó rồi chạy lại |
| `playwright-report/` chỉ có vài test | Báo cáo bị ghi đè sau mỗi lần chạy; chạy lại toàn bộ bằng `pnpm test:e2e` |
