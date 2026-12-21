# Kết quả test tổng quan repo (tuần 1)

Người test: Khang. Ngày: 26/11/2026. Nhánh gốc: `dev` (commit `f7d0e75`).

Môi trường: Windows 11, Node 24.21, pnpm 11.1.3, Python 3.14, Chromium của Playwright 1.65. Backend chạy với `LLM_FAKE=true` (agent giả), không có SMTP thật.

Cách làm: clone sạch, cài theo README, chạy `lint`, `typecheck`, `format:check`, `test` của web và `pytest` của backend, rồi chạy bộ kịch bản Playwright UC01 đến UC17 (`web_ui/tests/e2e`). Mỗi lỗi bên dưới có bước tái hiện; cột "Kịch bản" chỉ tới test tự động tái hiện được lỗi đó (nếu có).

## Mức độ

| Mức | Ý nghĩa |
| --- | --- |
| Nghiêm trọng | Không chạy hoặc không build được, chặn cả nhóm |
| Cao | Sai chức năng chính trong use case, mất dữ liệu người dùng |
| Trung bình | Chức năng chạy nhưng thiếu phần use case yêu cầu, hoặc công cụ báo sai |
| Thấp | Lệch nhỏ so với tài liệu, ảnh hưởng ít |

## Danh sách lỗi

| Mã | Mức | Phạm vi | Tóm tắt | Trạng thái |
| --- | --- | --- | --- | --- |
| TF-01 | Nghiêm trọng | web_ui, Docker, CI | Tên file trong `src/components/ui/` viết thường, import viết hoa: clone mới không chạy, không build được trên Linux | Đã sửa ở nhánh `fix/ui-component-file-casing`, chờ merge |
| TF-02 | Trung bình | web_ui lint | `check-source-rules.mjs` quét 0 file khi đường dẫn có dấu cách, và báo sai 292 lỗi khi file dùng CRLF | Đã sửa ở nhánh `fix/source-rules-root-path`, chờ merge |
| TF-03 | Trung bình | Toàn repo | Thiếu `* text=auto eol=lf` trong `.gitattributes`: trên Windows `pnpm format:check` báo 303 file sai định dạng | Mở |
| TF-04 | Cao | UC04, UC17 | Gửi câu hỏi lỗi mạng thì ô soạn bị xóa, câu hỏi mất | Mở |
| TF-05 | Trung bình | UC04 | Không có nút chuyển phiên bản câu trả lời "‹ 1/2 ›" sau khi bấm "Tạo lại" | Mở |
| TF-06 | Thấp | UC04 | Tên hội thoại quá 80 ký tự bị cắt im lặng thay vì báo lỗi | Mở |
| TF-07 | Thấp | Backend | Thông báo lỗi tiếng Việt viết cứng trong code backend, trái AGENTS.md mục 2 | Mở |
| TF-08 | Thấp | Tài liệu | SRS và checklist còn nhắc Supabase, Vercel; repo còn thư mục `supabase/` dù kiến trúc thật là FastAPI, SQLite, SSE | Mở, giao Tân |
| TF-09 | Thấp | Công cụ | `.claude/launch.json` cấu hình `api` dùng `/bin/sh` và `.venv/bin`, không chạy được trên Windows | Mở |
| TF-10 | Thấp | web_ui | `src/components/ui/switch.tsx` không được dùng ở đâu | Mở |
| TF-11 | Trung bình | Kiểm thử | Playwright có trong `devDependencies` nhưng chưa có kịch bản và chưa chạy trong CI | Đã làm ở nhánh `test/e2e-playwright`, chờ merge |
| TF-12 | Trung bình | Kiểm thử | Không đăng nhập bằng email được khi chạy local hoặc trong CI vì bắt buộc SMTP thật | Đã thêm hộp thư thử nghiệm `MAIL_OUTBOX_DIR` ở nhánh `test/e2e-playwright` |

## Chi tiết

### TF-01. Tên file component viết thường, import viết hoa (Nghiêm trọng)

Git lưu `button.tsx`, `checkbox.tsx`, `dialog.tsx`, `input.tsx`, `label.tsx`, `switch.tsx`, `textarea.tsx`, `tooltip.tsx`, nhưng 89 chỗ import `@/components/ui/Button`, `@/components/ui/Dialog`... Máy tạo commit (macOS, không phân biệt hoa thường) không thấy lỗi.

Bước tái hiện:
1. Clone repo mới, `cd web_ui && pnpm install`.
2. Chạy `pnpm dev` rồi mở `http://localhost:3000/login`.
3. Hoặc chạy `pnpm typecheck`, hoặc `docker compose up --build`.

Mong đợi: trang đăng nhập mở; typecheck và build Docker qua.
Thực tế: Turbopack báo `Module not found: Can't resolve '@/components/ui/Tooltip'`, trang không mở. `tsc` báo `TS1261 ... differs ... only in casing`. Trên Linux (CI, Docker) build hỏng hẳn, nên việc "Set up Docker" của Long cũng sẽ vướng lỗi này.

Cách sửa: `git mv` tám file sang PascalCase cho khớp import và quy tắc đặt tên trong AGENTS.md mục 3.5.

### TF-02. Kiểm tra quy tắc nguồn không quét file nào (Trung bình)

Bước tái hiện: để repo trong thư mục có dấu cách (ví dụ `SE113 Project`), chạy `pnpm lint`.

Mong đợi: `check-source-rules` quét khoảng 290 file.
Thực tế: in `check-source-rules: 0 files clean`. Lý do: `new URL("..", import.meta.url).pathname` giữ `%20` và dấu `/` đầu trên Windows nên `readdirSync` thất bại im lặng. Sửa đường dẫn xong thì gặp lỗi thứ hai: file checkout bằng CRLF làm regex dòng đầu báo sai 292 lỗi.

Cách sửa: dùng `fileURLToPath`, tách dòng bằng `/\r?\n/`.

### TF-03. Định dạng sai hàng loạt trên Windows (Trung bình)

Bước tái hiện: clone trên Windows với `core.autocrlf=true` (mặc định của Git for Windows), chạy `pnpm format:check`.

Mong đợi: qua.
Thực tế: 303 file báo sai định dạng vì Prettier cần LF. Kéo theo `pnpm check` và hook CI không dùng được trên máy Windows.

Hướng sửa: thêm `* text=auto eol=lf` vào `.gitattributes` rồi `git add --renormalize .`.

### TF-04. Gửi câu hỏi thất bại thì mất câu hỏi (Cao)

Kịch bản: `tests/e2e/lab1-ui-flows/uc04-chat/chat.spec.ts`, "should keep the typed question when it cannot be sent" (đang đánh dấu `test.fail`).

Bước tái hiện:
1. Đăng nhập, có key, mở "Hội thoại mới".
2. Ngắt mạng (DevTools, Offline) đúng lúc bấm gửi, hoặc để backend không trả lời request `/turns`.
3. Gõ câu hỏi, bấm gửi.

Mong đợi (UC04 4.A bước 3, UC17 bước 3): câu hỏi vẫn còn trong ô soạn hoặc trong hội thoại.
Thực tế: toast "Không kết nối được máy chủ" hiện ra, ô soạn trống, câu hỏi mất. Trong `ChatScreen.tsx`, `ask()` xóa ô soạn trước khi gửi, còn nhánh `catch` của `openAnswerStream` gọi `fail(...)` mà không trả lại chữ.

### TF-05. Thiếu nút chuyển phiên bản câu trả lời (Trung bình)

Kịch bản: `chat.spec.ts`, "should let the user switch between answer versions" (đang đánh dấu `test.fail`).

Bước tái hiện: hỏi một câu, bấm "Tạo lại".

Mong đợi (UC04 4.B bước 3): có nút "‹ 1/2 ›" để xem lại câu cũ.
Thực tế: backend trả `versions` và có route `/turns/{id}/show`, nhưng giao diện không hiển thị nút nào; câu trả lời cũ không xem lại được.

### TF-06. Tên hội thoại dài bị cắt im lặng (Thấp)

Bước tái hiện: `PATCH /api/v1/conversations/{id}` với `title` 81 ký tự.

Mong đợi (UC04 4.C bước 1, tối đa 80 ký tự): báo lỗi hoặc giao diện chặn trước.
Thực tế: trả 200 và cắt còn 80 ký tự. Nên ghi rõ hành vi này vào SRS hoặc trả 400.

### TF-07. Thông báo lỗi tiếng Việt viết cứng ở backend (Thấp)

Ví dụ: `ApiError(400, "Nội dung thẻ đang trống.", ...)` trong `backend/app/ws/board.py`, cùng nhiều chỗ khác trong `routers/` và `commands.py`. AGENTS.md mục 2 yêu cầu thông báo lỗi bằng tiếng Anh, còn chữ hiện cho người dùng phải nằm trong `locales/`. Hướng sửa: backend chỉ trả `code`, web dịch `code` qua `locales/vi.json` (đã làm một phần trong `toErrorText`).

### TF-08. Tài liệu lệch kiến trúc (Thấp)

`docs/software-requirements-specification.md` (OE-3) và `docs/checklist.md` còn nói Supabase, Vercel; repo còn `supabase/migrations/` và `docs/supabase-setup.md`. Kiến trúc thật: FastAPI, SQLAlchemy, SQLite hoặc Postgres, SSE. Việc này nằm trong phần duyệt SRS của Tân.

### TF-09. Cấu hình chạy thử chỉ dùng được trên macOS hoặc Linux (Thấp)

`.claude/launch.json` cấu hình `api` gọi `/bin/sh -c "... .venv/bin/python ..."`; trên Windows venv nằm ở `.venv\Scripts`. Ảnh hưởng người dùng Windows khi chạy bằng Claude Code.

### TF-10. Component không dùng (Thấp)

`src/components/ui/switch.tsx` không được import ở đâu. Nên xóa, hoặc dùng cho cài đặt có bật/tắt.

### TF-11. Playwright chưa có kịch bản, chưa chạy trong CI (Trung bình)

`@playwright/test` có trong `web_ui/package.json` nhưng repo chưa có test e2e nào, các workflow chỉ chạy `pnpm check` và `pytest`. Nhánh `test/e2e-playwright` thêm 133 kịch bản UC01 đến UC17 và workflow `.github/workflows/e2e.yml` có lưu báo cáo HTML làm artifact.

### TF-12. Không thử đăng nhập bằng email được khi không có SMTP (Trung bình)

Khi chưa cấu hình SMTP, trang đăng nhập ẩn ô email, và tạo tài khoản mới ở màn giả lập cũng cần mã gửi qua email. Vì vậy không chạy được UC01 phần C ở máy local hay trong CI. Nhánh `test/e2e-playwright` thêm `MAIL_OUTBOX_DIR`: khi `AUTH_DEV_LOGIN=true`, mã được ghi ra file thay vì gửi đi. Trên server công khai `AUTH_DEV_LOGIN=false` nên tùy chọn này tự tắt.

## Kịch bản chưa tự động hóa được

| Use case | Luồng | Lý do |
| --- | --- | --- |
| UC01 1.A | Đăng nhập Google, GitHub thật | Cần OAuth app và server demo (việc "Cấu hình OAuth" tuần 1) |
| UC01 1.C.E4 | Không gửi được email | Đã có unit test backend `test_should_report_send_failure` |
| UC03 3.0.E1 | Mất kết nối tới nhà cung cấp | Agent giả không mô phỏng lỗi mạng; đã có unit test ở `test_ws_providers.py` |
| UC06 6.B.E1, UC15 15.A.E3 | Key lỗi khi tóm tắt | Agent giả không cho lưu key lỗi; cần một key hợp lệ rồi bị thu hồi |
| UC17 | Server khởi động lại giữa chừng | Cần điều khiển tiến trình backend trong lúc test; để lại cho lần chạy trên server |
