# Ghi chú thiết kế máy chủ MCP

Tài liệu này chốt những quyết định đã làm khi dựng máy chủ MCP, để Tân duyệt trước khi phần SRS và testplan bám theo.
Nó không phải tài liệu cài đặt: cài đặt ở [INSTALL.md](../INSTALL.md), chi tiết kỹ thuật ở
[mcp_server/README.md](../mcp_server/README.md).

Trạng thái: mã đã chạy được, bộ test xanh. Chờ duyệt phần quyết định ở mục 4 và mục 9.

Đặc tả gốc là [flow.md](flow.md) mục 15. Tài liệu [mcp-flow.md](mcp-flow.md) là bản phê bình kế hoạch cũ; mục 4.5 và
4.6 nói rõ chỗ nào flow.md mục 15 đã đảo lại phê bình đó, và hệ quả còn lại là gì.

## 1. Phạm vi

Đợt này làm đúng phần đọc của flow.md mục 15:

- 10 công cụ đọc;
- 3 tài liệu đọc sẵn (resource);
- 3 câu hỏi mẫu (prompt);
- xác thực bằng token cá nhân `sgt_`.

Không làm: 6 công cụ ghi (nằm sau cờ, xem mục 4.6), OAuth 2.1 (flow.md mục 15 để sang đợt sau), màn quản lý token
trên web_ui (việc của Tân, xem mục 8).

## 2. Kiến trúc

```
harness ([CC], Antigravity, Cursor, Codex, Copilot)
    │  Authorization: Bearer sgt_…
    ▼
Caddy :443 ── /mcp ──────► mcp :8080        (không basic_auth)
           ── /api/* ─────► backend :8000   (basic_auth)
           ── còn lại ────► web :3000       (basic_auth)
```

Máy chủ MCP là một tiến trình Python riêng, chạy cạnh backend và web. Nó **không** đọc thẳng cơ sở dữ liệu và
**không** giữ bí mật nào. Mỗi lời gọi đi qua đúng những đường API mà website dùng, nên toàn bộ việc kiểm quyền vẫn
nằm một chỗ trong backend.

Đây là lý do chọn dịch vụ riêng thay vì nhét MCP vào backend: một câu hỏi chậm từ harness không làm chậm website,
và máy chủ MCP không có gì để lộ nếu bị chiếm.

Thư mục:

```
mcp_server/
  app/main.py          MCPServer, /health, danh sách host/origin, CORS
  app/config.py        cấu hình từ biến môi trường (tiền tố MCP_)
  app/specgate/
    client.py          gọi backend, chuyển Bearer, đổi lỗi backend thành lỗi công cụ
    shapes.py          gọt dữ liệu cho agent đọc, giữ nhãn người nói, áp trần ký tự
    tools.py           10 công cụ đọc
    resources.py       3 tài liệu đọc sẵn
    prompts.py         3 câu hỏi mẫu
  tests/               58 test, dựng máy chủ thật trên cổng trống
```

Phía backend thêm: bảng `ws_api_tokens`, `app/ws/api_tokens.py`, ba route `/api/v1/me/tokens`, và một nhánh trong
`current_user` để nhận token `sgt_`.

## 3. Một lời gọi đi qua hệ thống

1. Harness gửi `tools/call` kèm `Authorization: Bearer sgt_…`.
2. `client.py` đọc header đó từ request hiện tại và gắn lại nguyên văn khi gọi backend.
3. Backend kiểm tra token, kiểm tra thành viên, rồi trả dữ liệu hoặc từ chối.
4. `shapes.py` gọt bớt trường chỉ phục vụ giao diện, giữ nhãn người nói, cắt nếu quá dài và ghi rõ đã cắt.
5. Kết quả trả cho agent.

Không có bước nào dùng tài khoản chung. Nếu Lan và Long cùng hỏi một workspace, backend thấy hai người khác nhau.

## 4. Quyết định thiết kế

### 4.1. Streamable HTTP, một endpoint `/mcp`

**Bối cảnh.** flow.md mục 15 đòi harness nối từ máy ngoài vào, và LobeHub là client đích.

**Quyết định.** Dùng transport Streamable HTTP của chuẩn MCP, một đường dẫn `/mcp`, không dùng stdio.

**Lý do.** stdio chỉ chạy được với harness trên cùng máy, tức không đáp ứng tiêu chí "người ngoài nhóm nối từ máy
của họ". Một endpoint duy nhất cũng làm Caddy đơn giản: chỉ một `handle`, không cần định tuyến theo phiên.

**Hệ quả.** Máy chủ chạy không trạng thái: mỗi request mang đủ thông tin để phục vụ. Nhờ vậy chạy nhiều bản song
song sau một bộ cân bằng tải cũng được, không cần dính phiên.

### 4.2. Chuyển nguyên token của người hỏi, đọc lại ở mỗi lời gọi

**Bối cảnh.** Có hai cách: máy chủ MCP giữ một tài khoản dịch vụ rồi tự quyết ai được xem gì, hoặc chuyển token
của người hỏi xuống backend.

**Quyết định.** Chuyển nguyên token. Máy chủ MCP không có tài khoản riêng, không cache kết quả, không gắn token
vào phiên.

**Lý do.** Tài khoản dịch vụ sẽ biến mọi người dùng thành cùng một người trong mắt backend, và toàn bộ việc kiểm
quyền thành hình thức. Đọc lại token ở từng lời gọi thay vì lưu lúc bắt tay còn có tác dụng phụ tốt: thu hồi token
có hiệu lực ngay ở lời gọi kế tiếp, không phải chờ phiên đóng.

**Hệ quả.** Token không bao giờ được ghi vào log hay vào câu báo lỗi; bộ test kiểm cả hai. Token cũng không bao giờ
xuất hiện trong kết quả trả cho agent.

### 4.3. `/mcp` nằm ngoài lớp mật khẩu chung của Caddy

**Bối cảnh.** Hiện cả trang được che bằng `basic_auth`. Một harness chỉ gửi được **một** header `Authorization`.

**Quyết định.** `/mcp` và `/.well-known/*` đi vòng qua `basic_auth`; phần còn lại vẫn có.

**Lý do.** Không thể vừa qua mật khẩu chung vừa mang token trong cùng một header. Nếu bắt buộc, harness không nối
được, và đó đúng là triệu chứng flow.md mục 15 cảnh báo.

**Hệ quả.** Đường `/mcp` tự bảo vệ bằng token `sgt_`. Đổi lại, hai lớp kiểm tra phải đúng: danh sách host và danh
sách origin (mục 4.4). Đây là chỗ cần Tân xác nhận, vì nó nới lỏng một lớp bảo vệ đang có trên server thật.

### 4.4. Danh sách host và danh sách origin

**Quyết định.** Máy chủ chỉ nhận request có `Host` nằm trong `MCP_ALLOWED_HOSTS`, và chỉ nhận `Origin` nằm trong
`MCP_ALLOWED_ORIGINS`.

**Lý do.** Đây là hai lớp chống tấn công DNS-rebinding và chống trang web lạ gọi trộm. Không có chúng, một trang
bất kỳ có thể lừa trình duyệt gửi request tới máy chủ.

**Hệ quả, và đây là chỗ dễ mất thời gian nhất.**

- Sai `Host` → **421 Misdirected Request**.
- Sai `Origin` → **403 Forbidden**.
- Cả hai đều hiện ra ở harness như nhau: "không kết nối được".

Trên server thật, Caddy chuyển tiếp tên miền công khai, nên danh sách host phải có **tên miền trần**, không kèm
cổng. Harness chạy trong trình duyệt luôn gửi `Origin`, nên origin của nó phải có trong danh sách; harness chạy
ngoài trình duyệt không gửi, nên không bị chặn.

Ngoài ra transport của SDK trả **405** cho preflight `OPTIONS`, nên máy chủ có thêm một lớp CORS trả lời preflight
cho đúng origin. Không có lớp này, harness chạy trong trình duyệt không nối được dù host và token đều đúng.

### 4.5. Mở `read_channel` và mẫu `summarize_channel` — chỗ flow.md đã đảo lại phê bình cũ

**Đây là quyết định cần Tân duyệt kỹ nhất.**

**Phê bình cũ nói gì.** [mcp-flow.md](mcp-flow.md) mục A1 và A2 lập luận rằng mở "đọc kênh" là bỏ qua cổng
highlight, tức phá luận điểm cốt lõi "con người chọn những gì agent được đọc" của đồ án; và rằng mẫu "tóm tắt kênh"
là `/summarize` nhưng không có luật nào của flow.md đi kèm.

**flow.md mục 15 nói gì.** Bản đặc tả mới đưa `read_channel` và `summarize_channel` vào danh sách chính thức, và
đảo lại lập luận trên bằng một câu nói thẳng:

> Agent trong harness đọc được mọi thứ bạn xem được trên website, kể cả toàn bộ tin trong kênh, không cần highlight.
> Vì agent trong harness đọc được tin của người khác mà không cần highlight, những tin đó sẽ đi tới nhà cung cấp
> của harness bạn dùng. Khi bạn hỏi nó về kênh, bạn đang mang lời của cả nhóm sang đó. Hãy dùng cửa này như khi bạn
> tự mở kênh ra đọc, và cân nhắc trước khi hỏi về những đoạn nhạy cảm.

**Quyết định.** Làm theo flow.md mục 15: mở cả hai.

**Vì sao chấp nhận được.** Phê bình cũ đúng ở chỗ đây không còn là "highlight là cổng duy nhất". Nhưng nó không
còn là lỗ hổng quyền: thành viên vốn đọc được kênh trên website, và MCP không mở thêm dữ liệu nào. Cái thay đổi là
người dùng phải tự biết mình đang mang lời của nhóm sang nhà cung cấp harness. flow.md mục 15 chọn cách nói thẳng
điều đó với người dùng thay vì chặn tính năng.

**Hệ quả phải ghi vào báo cáo.** Luận điểm "highlight là cổng duy nhất" **không còn đúng tuyệt đối** khi có MCP.
Cách phát biểu còn đúng: highlight là cổng duy nhất cho **agent riêng** trong website; cửa MCP là một cửa khác, có
cảnh báo riêng, và không thay thế cửa kia. Nếu báo cáo vẫn viết câu tuyệt đối, người chấm sẽ bắt được mâu thuẫn.

Nếu Tân muốn giữ luận điểm tuyệt đối thì phải cắt `read_channel` khỏi phạm vi, và như vậy phải sửa flow.md mục 15
trước. Đây là chỗ cần quyết, không nên để lửng.

### 4.6. Chỉ đọc; sáu công cụ ghi để sau cờ và đang tắt

**Quyết định.** `MCP_WRITE_TOOLS=false`. Sáu công cụ ghi không được đăng ký, nên harness không thấy chúng trong
danh sách.

**Lý do.** flow.md mục 15 để quyền ghi ở dạng tùy chọn. Bảng phân công cũng ghi rõ đây là việc tùy chọn, chỉ làm
nếu 10 công cụ đọc và việc deploy xong trước 10/12, quá 11/12 thì bỏ và ghi rõ trong báo cáo.

**Hệ quả.** [mcp-flow.md](mcp-flow.md) mục A3 và A4 vẫn còn giá trị cho đợt sau: nếu bật cờ, tin do agent gửi sẽ
hiện dưới tên người dùng, không mang nhãn "[CC] của Lan nói", và như vậy là mất dấu người nói. Bật cờ cần một quyết
định riêng, không chỉ là đổi một biến môi trường.

### 4.7. Trần ký tự

| Thứ | Trần | Ghi chú |
|---|---|---|
| Một kết quả công cụ | 20.000 ký tự | Vượt thì cắt và ghi rõ đã cắt, kèm độ dài gốc |
| Bản tổng hợp qua công cụ | 8.000 ký tự | Kết quả nói rõ `truncated` và `fullLength` |
| Bản tổng hợp qua resource | không cắt | Đây là lý do tồn tại của resource |
| Tin mỗi lần đọc kênh | 50 mặc định, 200 tối đa | Đọc tiếp bằng `nextCursor` |

## 5. Những gì không bao giờ mở

Đúng theo flow.md mục 15, dù có bật cờ ghi: nhập, kiểm tra hay xóa API key; chốt hay loại ý; xóa thành viên hay tự
rời workspace; đổi mã tham gia; sửa đề bài; khóa từng việc hay cả bảng; duyệt yêu cầu tham gia; xóa hội thoại;
theo dõi kênh theo thời gian thực.

Máy chủ MCP không có route nào cho những việc trên, nên không thể mở nhầm bằng cấu hình.

## 6. Giới hạn đã biết

1. **Token không tự hết hạn.** flow.md mục 15 chọn vậy để không hỏng lúc demo. Hệ quả: thu hồi là cách cắt duy
   nhất, và `last_used_at` là dấu vết duy nhất. Danh sách token chỉ hiện 12 ký tự đầu để biết thu hồi cái nào.
2. **Rời workspace là hết quyền đọc ngay**, nhưng những gì harness đã đọc trước đó vẫn nằm trong lịch sử của
   harness trên máy người dùng, ngoài tầm SpecGate.
3. **Agent trong harness không nhận lời dặn của SpecGate.** Máy chủ trả dữ liệu có ghi người nói và lý do loại ý;
   việc agent có nghe theo hay không là tùy harness. Prompt mẫu chỉ là gợi ý.
4. **Tin trong kênh có thể chứa câu lệnh lừa agent.** Giảm rủi ro bằng ba cách: mặc định chỉ đọc, không mở việc phá
   hoại nào, và mỗi tin giữ nguyên người nói để agent biết đó là nội dung cần đọc chứ không phải lệnh.

## 7. Lệch giữa flow.md và backend, phát hiện khi làm

Những chỗ dưới đây chưa sửa, cần chốt trước khi làm công cụ ghi hoặc trước khi Tân viết SRS:

| Chỗ lệch | Hiện trạng backend |
|---|---|
| `set_task_status` phải nhận cả `todo` | Có, `todo`/`doing`/`done` |
| `list_tasks` phải giữ `parentNumber`, `dueAt`, `isOverdue` | Có, đã giữ trong kết quả |
| `create_task` là quyền chủ, không phải thành viên | Có, nhưng `backend/WORKSPACE_API.md` lại ghi thành viên cũng thêm được |
| Không có công cụ "nhận việc" hay "duyệt yêu cầu" | Cố ý, đúng flow.md mục 15 |
| Màn "Token truy cập" đặt cạnh màn nhập key | Chưa có trên web_ui |

## 8. Việc còn lại

| Việc | Ai | Ghi chú |
|---|---|---|
| Màn "Token truy cập" trên web_ui | Tân | Cần ba route `/api/v1/me/tokens` đã có; xem mục 9 |
| Nhóm kịch bản MCP trong `Kichban_Kiemthu.md` | Khang | Hiện file chưa có chữ MCP nào |
| Nhóm yêu cầu MCP trong SRS và testplan | Tân | Hiện cả hai file chưa có chữ MCP nào |
| Deploy lên server thật | Long | Cần `DOMAIN`, bốn biến trong GitHub, và `deploy/.env.prod` |
| Sáu công cụ ghi | Long | Chỉ làm nếu xong trước 10/12 |
| Mục MCP trong báo cáo | Long | Sau khi có kết quả chạy thật |

## 9. Checklist cho Tân duyệt

Đánh dấu từng dòng, hoặc ghi ý kiến ngay dưới dòng đó.

- [ ] **4.1** Streamable HTTP một endpoint `/mcp`, không có stdio.
- [ ] **4.2** Chuyển nguyên token người hỏi xuống backend, không tài khoản dịch vụ.
- [ ] **4.3** `/mcp` nằm ngoài `basic_auth`. *Đây là chỗ nới lỏng một lớp bảo vệ đang có; cần xác nhận.*
- [ ] **4.4** Chỉ nhận host và origin trong danh sách; sai thì 421 hoặc 403.
- [ ] **4.5** Mở `read_channel` và `summarize_channel` theo flow.md mục 15, chấp nhận rằng luận điểm "highlight là
      cổng duy nhất" phải phát biểu lại cho đúng. *Đây là chỗ đụng luận điểm chính của đồ án; cần quyết.*
- [ ] **4.6** Chỉ đọc; sáu công cụ ghi tắt sau cờ.
- [ ] **4.7** Trần 20.000 / 8.000 / 50–200.
- [ ] **5** Danh sách việc không bao giờ mở, đúng flow.md mục 15.
- [ ] **6** Bốn giới hạn đã biết, đặc biệt là token không hết hạn và hệ quả của nó.
- [ ] **7** Năm chỗ lệch giữa flow.md và backend, đặc biệt là `create_task` chủ hay thành viên.

Duyệt xong thì SRS và testplan có thể bám theo mục 4 và mục 5 của tài liệu này mà viết.

## 10. Bằng chứng đã chạy

Không phải kế hoạch suông; những số dưới đây là kết quả chạy thật trên máy dev.

```
backend suite          193 passed
mcp_server suite        58 passed   (máy chủ thật, client MCP thật, token thật)
ruff check + format    sạch
```

Đã chạy qua một socket thật, với token `sgt_` thật: 10 công cụ, 3 resource, 3 prompt; `whoami`, `get_board`,
`get_brief`, `list_tasks`, `read_channel`, `list_highlights`, `list_join_requests` đều trả dữ liệu đúng; token
không lộ ra trong kết quả.

Bộ test chứng minh đúng ba điều flow.md mục 15 đòi: mọi lời gọi mang đúng token của người hỏi (thiếu, sai, đã thu
hồi đều bị từ chối); không kết quả nào chứa token hay key; danh sách công cụ khớp đúng tài liệu.

**Chưa chạy:** nối từ một harness thật, và nối từ máy ngoài qua HTTPS. Hai việc đó cần server có tên miền.
