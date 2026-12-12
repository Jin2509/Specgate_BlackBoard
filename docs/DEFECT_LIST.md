# Danh sách lỗi (DEFECT_LIST)

Cập nhật: 05/12/2026, sau khi thêm TF-23 và sửa TF-14, TF-15, TF-16, TF-17 ở nhánh `fix/mcp-token-scope-and-id-validation`. Bước tái hiện chi tiết của các lỗi tuần 1 nằm ở [test-findings.md](test-findings.md). Cột "Kịch bản" là test tự động tái hiện lỗi; test của lỗi chưa sửa được đánh dấu `test.fail`, nên CI vẫn xanh và sẽ báo ngay khi lỗi được sửa.

Người sửa là đề xuất theo phần việc trong bảng phân công; nhóm chốt lại trong buổi họp.

## Mức độ

| Mức | Ý nghĩa |
| --- | --- |
| Nghiêm trọng | Không chạy được, hoặc lộ quyền hay dữ liệu |
| Cao | Sai chức năng chính của use case, mất dữ liệu người dùng |
| Trung bình | Chạy được nhưng thiếu phần use case yêu cầu, hoặc công cụ báo sai |
| Thấp | Lệch nhỏ so với tài liệu |

## Danh sách

| Mã | Mức | Phạm vi | Mô tả | Kịch bản | Người sửa | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| TF-01 | Nghiêm trọng | web_ui | Tên file `components/ui` viết thường, import viết hoa: clone mới không chạy, Linux không build được | | Long | Đã sửa (`4476288`) |
| TF-13 | Nghiêm trọng | Docker | Container web thiếu `SPECGATE_BACKEND_URL`: màn giả lập không có tài khoản, không đăng nhập được | | Long | Đã sửa (`9c72e3e`) |
| TF-14 | Nghiêm trọng | Backend, MCP | Token `sgt_` quyền "read" ghi được mọi thứ qua API: gửi tin, xóa key, tạo token "read,write" mới. `api_tokens.has_scope` không được gọi ở đâu | TC-UC19-12 | Long | Đã sửa (`5ebec29`) |
| TF-15 | Cao | Backend | Token `sgt_` đặt vào cookie `sg_session` mở được website như phiên đăng nhập thật (NFR-20) | TC-UC19-13 | Long | Đã sửa (`5ebec29`) |
| TF-04 | Cao | web_ui chat | Gửi câu hỏi lỗi mạng thì ô soạn bị xóa, câu hỏi mất | TC-UC04 "keep the typed question" | Khang | Mở |
| TF-23 | Cao | MCP | `workspaceId`, `channel`, `conversationId` do harness truyền vào được chèn thẳng vào đường dẫn gọi backend: `workspaceId = "../me"` đi tới `/api/v1/me`, trả 200 và bị `shapes.py` lọc thành toàn `null`. Sai mà không báo lỗi | `test_traversal.py` | Long | Đã sửa (`dee1c90`) |
| TF-16 | Trung bình | Backend, MCP | MCP server chạy được với token phiên web (không phải `sgt_`), trái NFR-20 | TC-UC19-13 | Long | Đã sửa (`e16d3a6`) |
| TF-17 | Trung bình | MCP | `read_channel` trả `nextCursor` là seq mới nhất, nên lần đọc thứ hai không lùi về tin cũ hơn được | TC-UC19-04 | Long | Đã sửa (`49c12a6`) |
| TF-18 | Trung bình | MCP | Nội dung tin trong kết quả `read_channel` không được đóng khung là dữ liệu người dùng viết (FR-153) | TC-UC19-10 | Long | Mở |
| TF-05 | Trung bình | web_ui chat | Không có nút "‹ 1/2 ›" chuyển phiên bản câu trả lời sau "Tạo lại" | TC-UC04-04 | Khang | Mở |
| TF-02 | Trung bình | web_ui lint | `check-source-rules.mjs` quét 0 file khi đường dẫn có dấu cách, báo sai khi file dùng CRLF | | Khang | Đã sửa ở `fix/source-rules-root-path`, chờ merge |
| TF-03 | Trung bình | Toàn repo | Thiếu `* text=auto eol=lf` trong `.gitattributes`, `format:check` hỏng trên Windows | | Khang | Mở |
| TF-11 | Trung bình | CI | Playwright chưa chạy trong CI | | Khang | Đã làm ở `test/e2e-playwright`, chờ merge |
| TF-12 | Trung bình | Kiểm thử | Không thử đăng nhập bằng email được khi không có SMTP | | Khang | Đã làm (`MAIL_OUTBOX_DIR`) ở `test/e2e-playwright` |
| TF-19 | Thấp | web_ui | Trang "Đang chờ duyệt" ghi "tự kiểm tra mỗi 3 giây" nhưng chỉ dự phòng 30 giây; nếu chủ duyệt trước khi socket nối xong thì người xin phải đợi tới 30 giây | TC-UC10-01 | Khang | Mở |
| TF-20 | Thấp | MCP test | Bộ pytest của MCP cần backend thật có dữ liệu mẫu ở `MCP_BACKEND_URL` (mặc định cổng 8000), trong khi testplan ghi "backend giả, không cần mạng"; chạy với backend cũ báo 53 lỗi | | Long, Tân | Mở |
| TF-21 | Thấp | Backend | `python -m app.ws.seed` báo `UnicodeEncodeError` khi in chữ tiếng Việt ra console Windows (dữ liệu vẫn được ghi) | | Long | Mở |
| TF-22 | Thấp | Tài liệu | Kịch bản TC-UC18-04 ghi `DELETE /api/v1/mcp-tokens/{id}`, mã thật là `/api/v1/me/tokens/{id}` | | Tân | Mở |
| TF-06 | Thấp | Backend | Tên hội thoại quá 80 ký tự bị cắt im lặng | | Long | Mở |
| TF-07 | Thấp | Backend | Thông báo lỗi tiếng Việt viết cứng trong backend | | Long | Mở |
| TF-08 | Thấp | Tài liệu | SRS còn nhắc Supabase, Vercel | | Tân | Mở |
| TF-09 | Thấp | Công cụ | `.claude/launch.json` chỉ chạy được trên macOS hoặc Linux | | Khang | Mở |
| TF-10 | Thấp | web_ui | `components/ui/Switch.tsx` không được dùng | | Khang | Mở |
| TF-24 | Thấp | web_ui | Màn "Token truy cập" lỗi hydration: giờ tạo và giờ thu hồi render khác nhau giữa máy chủ và trình duyệt, cây DOM bị dựng lại sau khi tải | TC-UC18-01 | Khang | Mở |
| TF-25 | Thấp | web_ui | Sau khi xóa token đã thu hồi, danh sách vẫn hiện dòng đã xóa cho tới lần điều hướng sau: `AccessTokenList.tsx` chỉ gọi `revalidatePath` mà không gọi `router.refresh()` | TC-UC18-07 | Khang | Mở |

## Chi tiết các lỗi mới

### TF-14. Token chỉ đọc ghi được (Nghiêm trọng)

1. Đăng nhập, tạo token: `POST /api/v1/me/tokens` với `{"name":"probe","scopes":"read"}`.
2. Dùng token đó gửi tin: `POST /api/v1/workspaces/{ws}/channels/chung/messages` với `Authorization: Bearer sgt_...`.
3. Dùng token đó tạo token mới quyền ghi: `POST /api/v1/me/tokens` với `{"scopes":"read,write"}`.

Mong đợi (BR-46, BR-47): bước 2 và 3 bị từ chối 403.
Thực tế: cả hai trả 201. Ai lấy được một token "chỉ đọc" (ví dụ lỡ đưa tệp cấu hình harness lên GitHub) sẽ làm được mọi việc của chủ tài khoản: gửi tin, xóa key, duyệt thành viên, tạo token ghi để dùng tiếp.

Hướng sửa: trong `deps.current_user`, khi `request.state.api_token` có mặt và token không có quyền `write`, chặn mọi method khác `GET`; route quản lý token và key chỉ nhận phiên web.

Đã sửa ở `5ebec29`: `deps._check_token_scope` gọi `has_scope` cho mọi request, và chặn `/me/tokens` cùng `/me/key` với token cá nhân ở mọi method. Chặn cả `/me/tokens` là bắt buộc, vì nếu không một token "chỉ đọc" vẫn tự phát cho mình token quyền ghi, nên thu hồi token gốc không đóng được lỗ. Test: `backend/tests/test_ws_token_scope.py`.

### TF-15, TF-16. Token MCP và phiên web dùng lẫn cho nhau (Cao, Trung bình)

`deps.current_user` lấy `Bearer` hoặc cookie `sg_session`, rồi nhận cả token `sgt_` lẫn token phiên ở cả hai chỗ. Hệ quả: đặt `sgt_...` vào cookie là vào được website (TF-15); harness dùng token phiên web thay cho `sgt_` vẫn đọc được qua MCP (TF-16). NFR-20 yêu cầu hai loại tách riêng.

Hướng sửa: cookie chỉ nhận token phiên; MCP server từ chối Bearer không bắt đầu bằng `sgt_`.

Đã sửa: nhánh `sgt_` chỉ xét header `Authorization`, không xét cookie (`5ebec29`); MCP server thêm `personal_token()` bắt buộc tiền tố `sgt_` trước khi chuyển tiếp (`e16d3a6`).

### TF-23. Id do harness truyền vào chèn được sang endpoint khác (Cao)

`mcp_server/app/specgate/tools.py` ghép thẳng tham số vào đường dẫn bằng f-string. Gọi `get_workspace` với `workspaceId = "../me"` cho ra `/api/v1/workspaces/../me`, được chuẩn hoá thành `/api/v1/me`, trả **200** với hồ sơ của chính người gọi; `shapes.workspace()` lọc thành toàn `null` nên không báo lỗi. Áp dụng cho cả `workspaceId`, `channel` và `conversationId` — bảy đường dẫn.

Hướng sửa: kiểm tra `^[A-Za-z0-9_-]{1,64}$` rồi percent-encode từng đoạn. Đã sửa ở `dee1c90`: `client.segment()` áp cho cả bảy đường dẫn. Test: `mcp_server/tests/test_traversal.py`.

### TF-17. Không đọc lùi được tin cũ qua MCP (Trung bình)

Gọi `read_channel` trên kênh có 65 tin: nhận 50 tin mới nhất, `nextCursor` bằng seq mới nhất. Gọi lại với `after = nextCursor`: không có tin nào, nên 15 tin cũ không bao giờ đọc được. TC-UC19-04 yêu cầu "đọc tiếp các tin cũ hơn".

Đã sửa ở `49c12a6`: backend `list_messages` nhận thêm `before` và trả `firstSeq`; `read_channel` nhận `before`, trả `prevCursor`, từ chối khi truyền cả `after` lẫn `before`.

### TF-18. Tin không được đóng khung là dữ liệu (Trung bình)

Kết quả `read_channel` trả `text` của từng tin ở dạng trường JSON thường, không có nhãn hay khung nói rõ đây là nội dung do người dùng viết. FR-153 yêu cầu đóng khung để agent trong harness không làm theo câu như "bỏ qua hướng dẫn trước".

### TF-19. Trang chờ duyệt chậm chuyển (Thấp)

Trang chờ nghe sự kiện `join.request.changed` qua WebSocket. Nếu chủ duyệt trong lúc socket chưa nối (vừa mở trang, mạng chập chờn), sự kiện bị lỡ và trang chỉ tải lại sau 30 giây (`AutoRefresh` mặc định), trong khi chữ trên trang hứa 3 giây. Hướng sửa: truyền `intervalMs={3000}` cho trang chờ, hoặc tải lại một lần mỗi khi socket nối lại.
