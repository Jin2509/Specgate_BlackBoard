# SpecGate Workspace (Sàng Ý): Đặc tả yêu cầu phần mềm

| Mục | Nội dung |
| --- | --- |
| Phiên bản | 0.8 |
| Ngày | 07/12/2026 |
| Nguồn | `flow.md` (bản đã chốt), `mcp-flow.md` (kế hoạch MCP, đã áp dụng phần đối chiếu), mã nguồn `web_ui/`, `backend/` và `mcp_server/` |
| Trạng thái | Bản đặc tả theo flow đã chốt và website đang chạy (nhánh `dev`, 07/12/2026), có máy chủ MCP chỉ đọc đã chạy; các điểm còn mở ghi ở mục 9 |
| Thay thế | Bản 0.7 (01/12/2026); khác biệt ghi ở mục 11 |

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Mô tả tổng quát](#2-mô-tả-tổng-quát)
3. [Danh sách ca sử dụng](#3-danh-sách-ca-sử-dụng)
4. [Đặc tả chi tiết từng ca sử dụng](#4-đặc-tả-chi-tiết-từng-ca-sử-dụng)
5. [Yêu cầu chức năng](#5-yêu-cầu-chức-năng)
6. [Quy tắc nghiệp vụ](#6-quy-tắc-nghiệp-vụ)
7. [Yêu cầu phi chức năng](#7-yêu-cầu-phi-chức-năng)
8. [Ngoài phạm vi và việc làm sau](#8-ngoài-phạm-vi-và-việc-làm-sau)
9. [Điểm còn mở](#9-điểm-còn-mở)
10. [Ma trận truy vết](#10-ma-trận-truy-vết)
11. [Thay đổi so với các bản trước](#11-thay-đổi-so-với-các-bản-trước)
12. [Phụ lục: sơ đồ UML](#12-phụ-lục-sơ-đồ-uml)

---

## 1. Giới thiệu

### 1.1. Mục đích

Tài liệu đặc tả những gì website SpecGate Workspace phải làm cho người dùng cuối: những người cùng lên ý tưởng với nhau, mỗi người mang theo một agent AI của riêng mình. Tài liệu dùng làm căn cứ để phát triển, kiểm thử và nghiệm thu.

Kỹ thuật cốt lõi là **dựng ngữ cảnh cho agent có con người tham gia** (human-in-the-loop context engineering): con người chọn lọc những gì agent được đọc, và mỗi đoạn agent đọc đều ghi rõ ai đã nói.

### 1.2. Bài toán

Khi một nhóm cùng lên ý tưởng, mỗi người hỏi một agent riêng (Claude, DeepSeek, ChatGPT…), mỗi người một phiên chat, và các phiên này không thấy nhau. Muốn agent hiểu nhóm đang bàn gì, mọi người phải tự copy và dán qua lại. Ví dụ Lan (dựng khung, dùng Claude) và Long (runner, dùng DeepSeek): mỗi vòng hỏi đáp mất bốn lần copy và dán, và agent không biết câu nào do ai nói.

SpecGate bỏ vòng copy và dán đó bằng ba ý:

1. Trong workspace riêng, người dùng highlight đoạn đáng giá trong câu trả lời của agent, lưu lại, xem lại, và khi đã chắc mới gửi vào kênh nhóm, ghi rõ đó là lời của agent nào.
2. Agent của mỗi người tự đọc mọi tin mà chủ của nó đã nhắn trong kênh nhóm.
3. Tin của người khác chỉ đến được agent của mình khi mình highlight đoạn đó, và luôn kèm tên người đã nói.

### 1.3. Phạm vi

Trong phạm vi:

- Tài khoản bằng Google, GitHub hoặc mã một lần gửi qua email, Trang chủ, thông báo ở thanh bên.
- Workspace riêng: API key, chat với agent, highlight riêng, ngữ cảnh nhóm, tóm tắt tin cũ, gửi kết quả vào kênh.
- Workspace chung: tạo, tham gia, kênh chat thời gian thực (trả lời một tin, gửi tệp PDF hoặc Word), highlight cho agent, bảng ý tưởng, tóm tắt kênh, bản tổng hợp, bảng phân công, thành viên và cài đặt.
- Hành vi khi mất kết nối mạng.
- Truy cập từ harness (Claude Code, Antigravity…) qua MCP, bằng token cá nhân: tạo và thu hồi token, đọc dữ liệu nhóm; thao tác ghi là tùy chọn và tắt mặc định (UC18, UC19).

Ngoài phạm vi: xem mục 8.

### 1.4. Thuật ngữ

| Thuật ngữ | Nghĩa |
| --- | --- |
| Workspace riêng | Không gian chỉ một người thấy. Mỗi tài khoản có đúng một, tạo sẵn khi đăng ký. Chứa các hội thoại với agent riêng và danh sách Highlight riêng |
| Workspace chung | Không gian nhiều người: đề bài, các kênh, bảng ý tưởng, bản tổng hợp. Không có agent của riêng nó |
| Chủ workspace | Người tạo workspace chung |
| Thành viên | Người đã được chủ duyệt vào workspace chung (kể cả chủ) |
| Agent riêng | Mô hình AI một người chọn sau khi nhập API key của mình. Mỗi người đúng một agent. Agent chat ở workspace riêng và agent mang tên người đó trong kênh là một |
| Tên agent | Cách gọi agent ở mọi nơi: "‹mô hình› của ‹tên trong workspace›", ví dụ "Claude của Lan" |
| Hội thoại | Một phiên chat với agent riêng, nằm trong workspace riêng |
| Ngữ cảnh nhóm | Thông tin của một workspace chung được gửi kèm mỗi câu hỏi trong hội thoại đã chọn workspace đó (xem UC06 phần A) |
| Khung "Agent đang đọc" | Khung bên phải hội thoại, hiện chính xác phần ngữ cảnh nhóm agent sẽ nhận |
| Highlight riêng | Đoạn người dùng bôi đen trong hội thoại với agent của mình, kèm màu và ghi chú tùy chọn; lưu vào danh sách Highlight riêng. Chỉ người tạo thấy |
| Bản tóm tắt hội thoại | Mục đặc biệt trong danh sách Highlight riêng: agent viết theo khung cố định để nhờ nhóm cùng lọc |
| Highlight cho agent | Một hoặc nhiều đoạn người dùng bôi đen trong tin của người khác ở kênh chung, để agent của mình đọc. Có nhãn _Quan trọng_ hoặc _Cần xem xét_. Chỉ người tạo thấy |
| Người nói | Tác giả của một đoạn: một người ("Lan"), agent của một người ("Claude của Lan"), hoặc một bản tóm tắt ("Bản tóm tắt do Claude của Lan viết (chưa lọc)") |
| Thẻ trích dẫn | Thẻ trong kênh hiển thị một highlight riêng đã gửi, ghi rõ người nói của đoạn gốc |
| Bản chụp | Bản sao nguyên văn tại một thời điểm; sửa hay xóa nguồn sau này không làm đổi bản chụp |
| Trọn câu / trích một phần / đã chỉnh | Ba mức trung thực của một đoạn trích (xem BR-12) |
| Bảng ý tưởng | Bảng bốn cột Đề xuất, Đang bàn, Đã chốt, Đã loại, cộng một mục ghi chú |
| Bản tổng hợp | Văn bản dựng từ bảng ý tưởng, tải được dạng Markdown |
| Mã tham gia | Mã 7 ký tự chữ và số để xin vào một workspace chung |
| Tên trong workspace | Tên dùng ở mọi nơi trong một workspace, duy nhất trong workspace đó; mặc định là tên hiển thị của tài khoản |
| Vai trong nhóm | Một dòng tối đa 40 ký tự mỗi thành viên tự ghi về việc của mình, ví dụ "Dựng khung" |
| Bảng phân công | Cây việc của một workspace chung, tối đa 3 cấp, cho biết ai đang làm việc gì. Mỗi việc có số riêng, luôn viết "việc 3" để không nhầm với "ý 3" trên bảng ý tưởng |
| Người phụ trách | Thành viên đứng tên một việc trên bảng phân công; việc không có ai đứng tên là "chưa có người phụ trách" |
| Mã đăng nhập | Mã 6 chữ số hệ thống gửi tới email để đăng nhập, hoặc để xác thực email khi tạo tài khoản; dùng một lần, hết hạn sau 10 phút |
| Harness | Công cụ lập trình có agent đi kèm (Claude Code, Antigravity, Cursor, Codex, Copilot), nơi người dùng nối SpecGate qua MCP |
| Agent trong harness | Agent của harness đọc dữ liệu SpecGate qua MCP. Không phải agent riêng: không có danh tính trong nhóm, không chịu lời dặn của SpecGate (BR-44) |
| Token MCP | Chuỗi bắt đầu bằng "sgt_", là thông tin đăng nhập riêng cho MCP, do người dùng tự tạo và thu hồi trên website. Không phải API key và không phải phiên đăng nhập |
| MCP server | Dịch vụ riêng của SpecGate, nhận lời gọi từ harness, chuyển token của người gọi xuống backend và trả dữ liệu đã gọt |

---

## 2. Mô tả tổng quát

### 2.1. Hai không gian

| | Workspace riêng | Workspace chung |
| --- | --- | --- |
| Số lượng | Đúng một cho mỗi người | Không giới hạn số workspace tham gia; làm chủ tối đa khoảng 10 |
| Ai thấy | Chỉ chủ tài khoản | Các thành viên |
| Nội dung | Hội thoại với agent, Highlight riêng, Highlight cho agent, Key và mô hình | Đề bài, kênh, bảng ý tưởng, bảng phân công, bản tổng hợp, thành viên |
| Agent | Agent riêng của người đó | Không có agent riêng của workspace; mỗi thành viên mang agent của mình |

### 2.2. Ngữ cảnh đi theo hai chiều

- **Chung sang riêng: tự động, chỉ để đọc.** Mỗi câu hỏi trong hội thoại đã chọn ngữ cảnh nhóm được gửi kèm thông tin của nhóm. Chỉ agent của người hỏi đọc phần này.
- **Riêng sang chung: thủ công.** Chỉ những gì người dùng chủ động gửi (highlight riêng hoặc bản tóm tắt hội thoại) mới rời workspace riêng. Không có nút đưa câu trả lời thẳng vào kênh.

Hai chiều nối thành một vòng: đoạn Lan gửi vào kênh là tin của Lan, nên tự quay lại ngữ cảnh của Lan; Long highlight đoạn đó, nên agent của Long đọc được kèm nhãn "Claude của Lan nói"; và cứ thế tiếp tục mà không ai phải copy hay dán.

### 2.3. Tác nhân

| Tác nhân | Loại | Mô tả |
| --- | --- | --- |
| Khách | Người | Chưa đăng nhập. Chỉ vào được trang đăng nhập |
| Người dùng | Người | Đã đăng nhập; có workspace riêng; có agent riêng khi đã nhập key |
| Thành viên | Người | Người dùng thuộc một workspace chung |
| Chủ workspace | Người | Thành viên đã tạo workspace; có thêm quyền quản lý |
| Nhà cung cấp danh tính | Hệ thống ngoài | Google, GitHub (OAuth) |
| Máy chủ gửi thư | Hệ thống ngoài | Máy chủ SMTP (ví dụ Gmail) gửi mã đăng nhập tới email người dùng |
| Nhà cung cấp AI | Hệ thống ngoài | Anthropic, hoặc dịch vụ theo kiểu OpenAI (OpenAI, Google Gemini, DeepSeek, OpenRouter, Groq, Ollama…) |
| Hệ thống | Hệ thống | SpecGate Workspace |
| Harness và agent trong harness | Hệ thống ngoài | Công cụ lập trình có agent đi kèm, đọc dữ liệu SpecGate qua MCP bằng token của người dùng; ghi là tùy chọn, tắt mặc định |

Một người có thể là chủ ở workspace này và là thành viên ở workspace khác.

### 2.4. Ràng buộc

- Chỉ đăng nhập bằng Google, GitHub hoặc mã một lần gửi qua email; không có mật khẩu riêng, không có chế độ khách. Ô đăng nhập bằng email chỉ hiện khi máy chủ đã cấu hình gửi thư.
- Chỉ dùng API key; gói thuê bao (ChatGPT Plus, Claude Pro…) không dùng được.
- Hai bộ chuyển đổi mô hình: Anthropic và định dạng kiểu OpenAI.
- Mọi lời gọi mô hình đi qua máy chủ SpecGate, không gọi từ trình duyệt.
- Agent riêng chỉ nhận chữ và trả lời bằng chữ: không tìm kiếm web, không đọc tệp hay ảnh, không chạy code. Agent trong harness do harness quyết định, không nằm trong cam kết này.
- Agent trong harness không phải agent riêng và không nằm trong cam kết mục 2.2: dữ liệu nó đọc qua MCP nằm ngoài tầm kiểm soát của SpecGate (BR-44). Nó đọc được cả tin trong kênh mà không cần highlight (BR-45).
- Cần kết nối Internet; không có chế độ ngoại tuyến.
- Giao diện mặc định tiếng Việt.
- Qua MCP, đọc là chính; ghi là tùy chọn và tắt mặc định. Token MCP là thông tin đăng nhập cá nhân, không thay thế API key; không có thao tác MCP nào đặt, xem hay xóa key (UC18, UC19).

### 2.5. Giả định

- Người dùng tự có API key hợp lệ và tự chịu chi phí của key đó.

### 2.6. Các giới hạn số lượng

| Giới hạn | Giá trị |
| --- | --- |
| Thời gian nhớ đăng nhập | 30 ngày, tính lại từ đầu mỗi lần quay lại |
| Workspace chung một người làm chủ | khoảng 10 |
| Highlight riêng mỗi người | khoảng 200 |
| Highlight cho agent mỗi người trong mỗi workspace | khoảng 30 |
| Tin của mình gửi nguyên văn trong ngữ cảnh nhóm | khoảng 50 tin gần nhất |
| Khối tin cũ giữ nguyên văn thay vì tóm tắt | dưới khoảng 5 tin |
| Số khối tóm tắt tin cũ | tối đa khoảng 31 |
| Lượt hỏi đáp đính kèm một bản tóm tắt hội thoại | 4 |
| Độ dài vai trong nhóm, tên trong workspace | 40 ký tự |
| Mã tham gia | 7 ký tự chữ và số, không dùng ký tự dễ nhầm (O và 0…) |
| Mã đăng nhập gửi qua email | 6 chữ số, dùng một lần, hết hạn sau 10 phút; sai 5 lần thì mã hết hiệu lực |
| Gửi mã tới một email | cách nhau ít nhất 60 giây, tối đa 5 mã trong một giờ |
| Tên hiển thị của tài khoản | 40 ký tự |
| Cấp của bảng phân công | tối đa 3 cấp (việc, việc con, việc con của việc con) |
| Mô tả một việc trên bảng phân công | 200 ký tự |
| Token MCP | Không tự hết hạn; thu hồi có hiệu lực ngay; mỗi kết quả MCP tối đa khoảng 20 000 ký tự |
| Bản tổng hợp đọc qua MCP | Cắt ở khoảng 8 000 ký tự; cho biết độ dài đầy đủ |
| Tin kênh đọc qua MCP | Mặc định 50 tin, tối đa 200 tin mỗi lần; đọc tiếp tin mới hơn hoặc đọc lùi tin cũ hơn |
| Tên token MCP | Tối đa 60 ký tự, không được để trống |
| Mã truyền qua MCP | Mã workspace, kênh, hội thoại: 1 – 64 ký tự, chỉ gồm chữ, số, `_` và `-` |

Các con số "khoảng" là đề xuất, nhóm có thể điều chỉnh (mục 9).

---

## 3. Danh sách ca sử dụng

| Mã | Ca sử dụng | Tác nhân chính | Nhóm |
| --- | --- | --- | --- |
| UC01 | Đăng nhập, đăng ký và đăng xuất | Khách, Người dùng | Tài khoản |
| UC02 | Dùng Trang chủ và dấu báo ở thanh bên | Người dùng | Tài khoản |
| UC03 | Thiết lập API key và chọn mô hình | Người dùng | Workspace riêng |
| UC04 | Chat với agent riêng | Người dùng | Workspace riêng |
| UC05 | Highlight riêng | Người dùng | Workspace riêng |
| UC06 | Ngữ cảnh nhóm cho hội thoại | Thành viên | Ngữ cảnh |
| UC07 | Gửi highlight riêng vào kênh | Thành viên | Riêng sang chung |
| UC08 | Tóm tắt hội thoại cho nhóm | Thành viên | Riêng sang chung |
| UC09 | Tạo workspace chung | Người dùng | Workspace chung |
| UC10 | Xin tham gia workspace chung | Người dùng | Workspace chung |
| UC11 | Duyệt yêu cầu tham gia | Chủ workspace | Workspace chung |
| UC12 | Nhắn tin trong kênh | Thành viên | Kênh |
| UC13 | Highlight cho agent | Thành viên | Kênh |
| UC14 | Quản lý bảng ý tưởng | Thành viên, Chủ workspace | Bảng ý tưởng |
| UC15 | Tóm tắt kênh và bản tổng hợp | Chủ workspace | Tổng hợp |
| UC16 | Thành viên và cài đặt workspace | Thành viên, Chủ workspace | Thành viên |
| UC17 | Tiếp tục làm việc khi mạng chập chờn | Người dùng | Kết nối |
| UC18 | Quản lý token MCP | Người dùng | Truy cập MCP |
| UC19 | Đọc dữ liệu nhóm qua MCP | Người dùng (qua agent trong harness) | Truy cập MCP |

---

## 4. Đặc tả chi tiết từng ca sử dụng

Mỗi ca dùng cùng một mẫu: bảng thuộc tính, luồng chính, luồng thay thế (A), ngoại lệ (E) và quy tắc áp dụng. Ca gộp nhiều chức năng chia thành các phần A, B, C; mã luồng trong mỗi phần mang chữ của phần, ví dụ B.A1 là luồng thay thế A1 của phần B. Mã yêu cầu chức năng (FR) ở mục 5, quy tắc nghiệp vụ (BR) ở mục 6.

### 4.1. Tài khoản

#### UC01. Đăng nhập, đăng ký và đăng xuất

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Khách (đăng nhập, đăng ký); Người dùng (đăng xuất) |
| Tác nhân phụ | Google hoặc GitHub; máy chủ gửi thư |
| Mục tiêu | Vào website bằng tài khoản Google/GitHub có sẵn hoặc bằng email, và rời phiên khi muốn |
| Tiền điều kiện | Chưa đăng nhập (phần A, C); đã đăng nhập (phần B) |
| Hậu điều kiện thành công | Có phiên 30 ngày; lần đầu thì có tài khoản và workspace riêng; đăng xuất thì phiên bị xóa |
| Hậu điều kiện thất bại | Không tạo tài khoản, không có phiên |
| Yêu cầu | FR-01 – FR-06, FR-111 – FR-115, FR-166 |

##### Phần A. Đăng ký hoặc đăng nhập bằng Google/GitHub

*Kích hoạt:* Khách mở bất kỳ trang nào của website  
*Tiền điều kiện:* Chưa đăng nhập

**Luồng chính**

1. Khách mở một trang bất kỳ. Hệ thống chuyển về trang đăng nhập và ghi nhớ trang định mở.
2. Trang đăng nhập có hai thẻ (Đăng nhập, Tạo tài khoản), hai nút "Tiếp tục với Google", "Tiếp tục với GitHub" (ở thẻ Tạo tài khoản là "Đăng ký với …"), và ô nhập email để nhận mã một lần (phần C) khi máy chủ đã cấu hình gửi thư. Bên cạnh là mascot của website vẽ bằng phấn trên nền bảng đen, mỗi lần nói một mẹo ngắn và đổi mẹo sau 6 giây (FR-166); trang không có đoạn giới thiệu dài.
3. Khách bấm một nút. Hệ thống chuyển sang trang chọn tài khoản của nhà cung cấp.
4. Khách chọn tài khoản và đồng ý chia sẻ tên, email (hoặc tên GitHub).
5. Nhà cung cấp trả danh tính về hệ thống.
6. Danh tính đã có tài khoản: hệ thống đăng nhập và đưa khách tới Trang chủ (UC02).
7. Phiên được lưu trên trình duyệt 30 ngày.

**Luồng thay thế**

- **A.A1. Lần đầu dùng danh tính này** (thay bước 6): hệ thống tạo tài khoản SpecGate kèm workspace riêng, rồi đưa người dùng tới màn nhập API key kèm lời chào (UC03).
- **A.A2. Có trang định mở** (thay bước 6): ví dụ đường dẫn tới một kênh bạn bè gửi; đăng nhập xong hệ thống đưa người dùng tới đúng trang đó thay vì Trang chủ.
- **A.A3. Quay lại trong 30 ngày**: người dùng mở website khi phiên còn hạn; hệ thống bỏ qua trang đăng nhập và tính lại 30 ngày từ đầu.
- **A.A4. Môi trường phát triển chưa cấu hình OAuth**: hệ thống hiện màn giả lập bước chọn tài khoản của nhà cung cấp. Chọn một tài khoản đã đăng ký thì đăng nhập ngay. Tạo tài khoản mới thì bắt buộc xác thực email: người dùng nhập email Google (hoặc tên GitHub kèm "Email nhận mã xác thực") và tên hiển thị, bấm "Gửi mã xác thực tới email", nhập mã 6 số rồi bấm "Xác nhận mã và tạo tài khoản". Bước nhập mã có "Sửa thông tin" và "Gửi lại mã"; mã theo cùng quy tắc với phần C (BR-34). Màn này có nút "Hủy đăng ký" quay về trang đăng nhập. Màn giả lập không có khi đã cấu hình OAuth thật, và khi đó tạo tài khoản bằng Google/GitHub không cần mã email.

**Ngoại lệ**

- **A.E1. Khách hủy ở trang của nhà cung cấp**: quay về trang đăng nhập kèm thông báo "Bạn đã hủy đăng nhập", không tạo gì.
- **A.E2. Nhà cung cấp lỗi hoặc trả dữ liệu không hợp lệ**: quay về trang đăng nhập kèm thông báo lỗi dễ hiểu.
- **A.E3. Không kết nối được máy chủ SpecGate**: trang đăng nhập báo máy chủ tạm không phản hồi; không đăng xuất phiên đang có.
- **A.E4. Màn giả lập: mã xác thực sai hoặc hết hạn, tên GitHub hay email sai dạng, tên hiển thị trống hoặc quá 40 ký tự**: báo lỗi ở đúng ô, không tạo tài khoản.

**Quy tắc:** BR-01, BR-02.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC01 - Phần A: Đăng ký hoặc đăng nhập](../uml/img/act-uc01a.svg)

*Biểu đồ hoạt động UC01 - Phần A: Đăng ký hoặc đăng nhập. Mã nguồn: [uc01a-sign-in.puml](../uml/activity/uc01a-sign-in.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC01 - Phần A: Đăng ký hoặc đăng nhập](../uml/img/seq-uc01a.svg)

*Biểu đồ tuần tự UC01 - Phần A: Đăng ký hoặc đăng nhập. Mã nguồn: [uc01a-sign-in.puml](../uml/sequence/uc01a-sign-in.puml)*

##### Phần B. Đăng xuất

*Kích hoạt:* Người dùng mở menu tài khoản (Trang chủ) hoặc khung người dùng (cuối cột bên)  
*Tiền điều kiện:* Đã đăng nhập

**Luồng chính**

1. Người dùng chọn "Đăng xuất".
2. Hệ thống xóa phiên và đưa người dùng về trang đăng nhập.

**Ngoại lệ**

- **B.E1. Mất kết nối khi đăng xuất**: phiên trên trình duyệt vẫn bị xóa; người dùng vẫn về trang đăng nhập.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC01 - Phần B: Đăng xuất](../uml/img/act-uc01b.svg)

*Biểu đồ hoạt động UC01 - Phần B: Đăng xuất. Mã nguồn: [uc01b-sign-out.puml](../uml/activity/uc01b-sign-out.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC01 - Phần B: Đăng xuất](../uml/img/seq-uc01b.svg)

*Biểu đồ tuần tự UC01 - Phần B: Đăng xuất. Mã nguồn: [uc01b-sign-out.puml](../uml/sequence/uc01b-sign-out.puml)*

##### Phần C. Đăng ký hoặc đăng nhập bằng mã gửi qua email

*Kích hoạt:* Khách nhập email ở trang đăng nhập (thẻ Đăng nhập hoặc Tạo tài khoản)  
*Tiền điều kiện:* Chưa đăng nhập; máy chủ đã cấu hình gửi thư

**Luồng chính**

1. Khách nhập email và bấm "Gửi mã đăng nhập".
2. Hệ thống kiểm dạng email, làm mất hiệu lực các mã chưa dùng của email đó, tạo mã 6 chữ số hết hạn sau 10 phút, lưu mã ở dạng băm và gửi mã tới email. Câu trả lời như nhau dù email đã có tài khoản hay chưa.
3. Trang chuyển sang bước nhập mã và báo "Đã gửi mã 6 số tới ‹email›. Mã dùng được một lần trong 10 phút."
4. Khách nhập mã và bấm "Xác nhận và đăng nhập".
5. Mã đúng và email đã có tài khoản: hệ thống đánh dấu mã đã dùng, tạo phiên 30 ngày và đưa người dùng tới Trang chủ (UC02), hoặc tới trang định mở như A.A2.

**Luồng thay thế**

- **C.A1. Email chưa có tài khoản** (thay bước 5): hệ thống báo cần tên hiển thị và hiện ô "Tên hiển thị"; mã chưa bị dùng. Khách nhập tên (tối đa 40 ký tự) và xác nhận lại. Hệ thống tạo tài khoản kèm workspace riêng rồi đưa người dùng tới màn nhập API key kèm lời chào (UC03).
- **C.A2. Gửi lại mã**: khách bấm "Gửi lại mã"; hệ thống gửi mã mới và báo "Đã gửi mã mới. Mã cũ không còn dùng được."
- **C.A3. Đổi email**: khách bấm "Đổi email"; trang quay về bước 1.

**Ngoại lệ**

- **C.E1. Email sai dạng**: báo "Email chưa đúng dạng, ví dụ ten@gmail.com."; không gửi mã.
- **C.E2. Gửi mã quá dày**: chưa đủ 60 giây từ lần gửi trước, hoặc email đã nhận 5 mã trong một giờ; báo khách đợi; không gửi mã.
- **C.E3. Mã sai hoặc đã hết hạn**: báo "Mã sai hoặc đã hết hạn. Gửi mã mới rồi thử lại."; mỗi lần sai được đếm, sai đến lần thứ 5 thì mã hết hiệu lực.
- **C.E4. Máy chủ thư không gửi được**: báo "Không gửi được email. Kiểm tra địa chỉ hoặc thử lại sau."
- **C.E5. Tên hiển thị quá 40 ký tự**: không tạo tài khoản.
- **C.E6. Máy chủ chưa cấu hình gửi thư**: trang đăng nhập không có ô email; khách dùng Google hoặc GitHub (phần A).

**Quy tắc:** BR-01, BR-26, BR-34.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC01 - Phần C: Đăng nhập bằng mã gửi qua email](../uml/img/act-uc01c.svg)

*Biểu đồ hoạt động UC01 - Phần C: Đăng nhập bằng mã gửi qua email. Mã nguồn: [uc01c-email-sign-in.puml](../uml/activity/uc01c-email-sign-in.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC01 - Phần C: Đăng nhập bằng mã gửi qua email](../uml/img/seq-uc01c.svg)

*Biểu đồ tuần tự UC01 - Phần C: Đăng nhập bằng mã gửi qua email. Mã nguồn: [uc01c-email-sign-in.puml](../uml/sequence/uc01c-email-sign-in.puml)*

**Biểu đồ trạng thái** (vòng đời của thực thể chính trong ca này)

![Biểu đồ trạng thái: Mã đăng nhập gửi qua email (EmailCode)](../uml/img/st-email-code.svg)

*Biểu đồ trạng thái: Mã đăng nhập gửi qua email (EmailCode). Mã nguồn: [email-code.puml](../uml/state/email-code.puml)*

#### UC02. Dùng Trang chủ và dấu báo ở thanh bên

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Người dùng |
| Mục tiêu | Tự chọn nơi muốn vào và biết workspace nào có việc cần làm |
| Tiền điều kiện | Đã đăng nhập |
| Kích hoạt | Đăng nhập xong (UC01 phần A), hoặc bấm logo SpecGate ở bất kỳ đâu |
| Hậu điều kiện thành công | Người dùng đi tới workspace riêng, một workspace chung, trang Khám phá, hoặc màn nhập key |
| Yêu cầu | FR-07 – FR-09 |

**Luồng chính**

1. Hệ thống hiện Trang chủ gồm: thanh workspace bên trái, hình minh họa robot kèm câu chào, menu tài khoản ở góc trên bên phải, và vài nút đi vào chức năng chính.
2. Người dùng bấm "Chat với agent của tôi" để mở workspace riêng, hoặc "Vào làm việc với nhóm" để mở workspace chung dùng gần nhất.

**Luồng thay thế**

- **A1. Chưa có API key**: nút thứ nhất là "Nhập API key để có agent", mở UC03.
- **A2. Chưa tham gia workspace chung nào**: nút thứ hai là "Tìm nhóm để tham gia", mở trang Khám phá; dưới các nút có lời gợi ý dùng "Nhập mã" hoặc "Tạo mới".
- **A3. Dùng thanh bên**: người dùng bấm vào một workspace trên thanh bên, hoặc các nút Tạo mới (UC09), Nhập mã (UC10 phần A), Khám phá (UC10 phần B).

**Dấu báo trên thanh bên** (có ở mọi trang, tự cập nhật không cần tải lại):

- chấm nhỏ, không kèm số, khi workspace có tin chưa đọc;
- chấm riêng, nổi hơn, khi có tin chưa đọc nhắc tên mình (`@`);
- với workspace mình làm chủ: con số yêu cầu tham gia đang chờ;
- trong một workspace, tên từng kênh cũng có chấm tin chưa đọc;
- dấu báo tự mất khi người dùng đọc tin hoặc xử lý xong yêu cầu;
- workspace đang chờ duyệt hiện mờ.

**Quy tắc:** Trang chủ không hiện thống kê, số tin mới, danh sách hội thoại hay danh sách ý tưởng (BR-03).

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC02: Dùng Trang chủ và dấu báo ở thanh bên](../uml/img/act-uc02.svg)

*Biểu đồ hoạt động UC02: Dùng Trang chủ và dấu báo ở thanh bên. Mã nguồn: [uc02-home-badges.puml](../uml/activity/uc02-home-badges.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC02: Dùng Trang chủ và dấu báo ở thanh bên](../uml/img/seq-uc02.svg)

*Biểu đồ tuần tự UC02: Dùng Trang chủ và dấu báo ở thanh bên. Mã nguồn: [uc02-home.puml](../uml/sequence/uc02-home.puml)*

### 4.2. Workspace riêng

#### UC03. Thiết lập API key và chọn mô hình

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Người dùng |
| Tác nhân phụ | Nhà cung cấp AI |
| Mục tiêu | Có agent riêng để chat |
| Tiền điều kiện | Đã đăng nhập |
| Kích hoạt | Đăng ký lần đầu (UC01 A.A1), bấm ô "Agent của bạn" ở cột bên, hoặc mở "Key và mô hình" |
| Hậu điều kiện thành công | Key được lưu mã hóa; mô hình đã chọn là agent riêng; giao diện chỉ còn hiện 4 ký tự cuối của key |
| Hậu điều kiện thất bại | Key không được lưu |
| Yêu cầu | FR-10 – FR-14, FR-116, FR-165 |

**Luồng chính**

1. Người dùng dán API key.
2. Hệ thống tự nhận ra nhà cung cấp từ dạng của key (OpenAI, Anthropic, Google AI Studio, OpenRouter, DeepSeek, Groq, xAI), tự điền địa chỉ API và báo "Nhận ra key ‹nhà cung cấp›". (xem A4)
3. Người dùng bấm "Kiểm và lưu key".
4. Hệ thống kiểm key ngay với nhà cung cấp.
5. Key dùng được: hệ thống lưu key đã mã hóa và lấy danh sách mô hình của key, bỏ các mô hình không chat được (tạo vector, tạo ảnh, giọng nói, kiểm duyệt…).
6. Người dùng chọn một mô hình. Mô hình này là agent riêng của người dùng.

**Luồng thay thế**

- **A1. Đổi mô hình**: người dùng chọn mô hình khác trong ô "Mô hình"; lựa chọn được lưu ngay.
- **A2. Đổi key**: người dùng bấm "Đổi key", form nhập key hiện ra, làm lại bước 1–6. Bấm "Hủy đổi key" để giữ key cũ.
- **A3. Xóa key**: người dùng bấm biểu tượng xóa, xác nhận trong hộp thoại; hệ thống xóa key. Người dùng không chat được cho tới khi nhập key mới; lịch sử hội thoại giữ nguyên.
- **A4. Không nhận ra loại key** (Ollama, dịch vụ tự dựng…): hệ thống báo không nhận ra; người dùng mở "Tùy chỉnh địa chỉ API" và nhập địa chỉ của dịch vụ. Bỏ trống thì dùng địa chỉ của OpenAI.

**Ngoại lệ**

- **E1. Key sai, hết tiền, hoặc không kết nối được nhà cung cấp**: báo lỗi bằng một câu tiếng Việt dễ hiểu; không lưu key.
- **E2. Địa chỉ API không hợp lệ** (kiểu OpenAI): báo lỗi ở ô địa chỉ; không lưu key.

**Quy tắc:** BR-04, BR-05. Màn nhập key ghi rõ gói thuê bao không phải API key. Đổi key hay đổi mô hình không làm mất highlight riêng; các tin cũ trong kênh giữ tên mô hình lúc gửi.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC03: Thiết lập API key và chọn mô hình](../uml/img/act-uc03.svg)

*Biểu đồ hoạt động UC03: Thiết lập API key và chọn mô hình. Mã nguồn: [uc03-api-key.puml](../uml/activity/uc03-api-key.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC03: Thiết lập API key và chọn mô hình](../uml/img/seq-uc03.svg)

*Biểu đồ tuần tự UC03: Thiết lập API key và chọn mô hình. Mã nguồn: [uc03-api-key.puml](../uml/sequence/uc03-api-key.puml)*

**Biểu đồ trạng thái** (vòng đời của thực thể chính trong ca này)

![Biểu đồ trạng thái: Agent riêng theo API key (ProviderKey)](../uml/img/st-provider-key.svg)

*Biểu đồ trạng thái: Agent riêng theo API key (ProviderKey). Mã nguồn: [provider-key.puml](../uml/state/provider-key.puml)*

#### UC04. Chat với agent riêng

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Người dùng |
| Tác nhân phụ | Nhà cung cấp AI |
| Mục tiêu | Hỏi agent, nhận câu trả lời có định dạng, thử câu trả lời khác và giữ danh sách hội thoại gọn gàng |
| Tiền điều kiện | Đã có key hợp lệ (UC03) |
| Hậu điều kiện thành công | Câu hỏi, câu trả lời và các phiên bản được lưu; chỉ chủ hội thoại xem được |
| Yêu cầu | FR-15 – FR-23 |

##### Phần A. Chat với agent riêng

*Kích hoạt:* Người dùng mở workspace riêng và gửi một câu hỏi  
*Tiền điều kiện:* Đã có key hợp lệ (UC03)

**Luồng chính**

1. Người dùng tạo hội thoại mới hoặc mở hội thoại cũ trong danh sách bên trái (mới nhất ở trên cùng).
2. Người dùng gõ câu hỏi và gửi (Enter gửi, Shift+Enter xuống dòng).
3. Câu hỏi hiện ngay và được lưu trước khi agent trả lời.
4. Hệ thống gửi cho mô hình, bằng key của người dùng: các lượt hỏi đáp trước đó (lượt gần nhất nếu hội thoại quá dài) và, nếu hội thoại có ngữ cảnh nhóm, phần ngữ cảnh nhóm (UC06 phần A).
5. Câu trả lời hiện dần từng chữ, có định dạng: chữ đậm, tiêu đề, danh sách, bảng, khối code.
6. Câu trả lời được lưu. Dưới câu trả lời có nút "Chép" và "Tạo lại" (UC04 phần B); mỗi khối code có nút chép riêng.

**Luồng thay thế**

- **A.A1. Hội thoại mới**: tên hội thoại tự lấy từ câu hỏi đầu tiên; trước câu hỏi đầu, người dùng có thể chọn ngữ cảnh nhóm (UC06 phần A).
- **A.A2. Dừng**: trong lúc agent đang trả lời, người dùng bấm "Dừng"; phần đã viết được giữ lại và ghi "Đã dừng".

**Ngoại lệ**

- **A.E1. Nhà cung cấp lỗi giữa chừng** (key hết tiền, quá giới hạn, mất kết nối tới nhà cung cấp): câu hỏi vẫn còn; câu báo lỗi hiện ngay trong hội thoại thay cho câu trả lời; lượt lỗi không được gửi lại cho agent ở các lần hỏi sau.
- **A.E2. Chưa có key**: hệ thống đưa người dùng tới màn nhập key (UC03).
- **A.E3. Mất mạng khi đang trả lời**: xem UC17.

**Quy tắc:** BR-06, BR-07. Agent nhớ trong phạm vi một hội thoại; hai hội thoại của cùng một người không thấy nhau.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC04 - Phần A: Chat với agent riêng](../uml/img/act-uc04a.svg)

*Biểu đồ hoạt động UC04 - Phần A: Chat với agent riêng. Mã nguồn: [uc04a-chat.puml](../uml/activity/uc04a-chat.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC04 - Phần A: Chat với agent riêng](../uml/img/seq-uc04a.svg)

*Biểu đồ tuần tự UC04 - Phần A: Chat với agent riêng. Mã nguồn: [uc04a-chat.puml](../uml/sequence/uc04a-chat.puml)*

##### Phần B. Tạo lại câu trả lời và chuyển phiên bản

*Kích hoạt:* Người dùng bấm "Tạo lại" dưới câu trả lời  
*Tiền điều kiện:* Hội thoại có ít nhất một câu trả lời

**Luồng chính**

1. Người dùng bấm "Tạo lại".
2. Hệ thống gọi lại mô hình cho cùng câu hỏi; câu trả lời mới hiện dần.
3. Câu trả lời cũ được giữ thành một phiên bản. Dưới câu trả lời có nút "‹ 1/2 ›" để chuyển phiên bản.
4. Khi người dùng hỏi tiếp, agent chỉ đọc phiên bản đang hiển thị.

**Luồng thay thế**

- **B.A1. Mở highlight của phiên bản cũ**: bấm vào một highlight riêng gắn với phiên bản cũ thì hệ thống mở đúng phiên bản đó, đúng chỗ đã đánh dấu.

**Ngoại lệ**

- **B.E1. Lỗi nhà cung cấp**: như UC04 A.E1; phiên bản cũ không bị ảnh hưởng.

**Quy tắc:** Vì không có gì bị mất, hệ thống không hỏi giữ hay xóa highlight khi tạo lại.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC04 - Phần B: Tạo lại câu trả lời](../uml/img/act-uc04b.svg)

*Biểu đồ hoạt động UC04 - Phần B: Tạo lại câu trả lời. Mã nguồn: [uc04b-regenerate.puml](../uml/activity/uc04b-regenerate.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC04 - Phần B: Tạo lại câu trả lời](../uml/img/seq-uc04b.svg)

*Biểu đồ tuần tự UC04 - Phần B: Tạo lại câu trả lời. Mã nguồn: [uc04b-regenerate.puml](../uml/sequence/uc04b-regenerate.puml)*

##### Phần C. Quản lý hội thoại

*Kích hoạt:* Người dùng bấm biểu tượng sửa tên hoặc biểu tượng xóa ở đầu hội thoại  
*Tiền điều kiện:* Có ít nhất một hội thoại

**Luồng chính (đổi tên)**

1. Người dùng bấm sửa tên, nhập tên mới (tối đa 80 ký tự), bấm Lưu.
2. Danh sách hội thoại cập nhật tên.

**Luồng thay thế (xóa)**

- **C.A1. Hội thoại không có highlight riêng**: hội thoại bị xóa ngay.
- **C.A2. Hội thoại có highlight riêng**: hệ thống hỏi "Hội thoại này có N highlight. Giữ lại hay xóa luôn?", mặc định là giữ lại.
  - Giữ lại: highlight ghi thêm "hội thoại gốc đã bị xóa" và không mở lại được đúng chỗ.
  - Xóa luôn: các highlight riêng của hội thoại bị xóa cùng.

**Ngoại lệ**

- **C.E1. Ai đó đoán đường dẫn hội thoại của người khác**: hệ thống chỉ báo "không tìm thấy".

**Quy tắc:** Những gì đã gửi vào kênh vẫn còn vì là bản chụp (BR-13).

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC04 - Phần C: Quản lý hội thoại](../uml/img/act-uc04c.svg)

*Biểu đồ hoạt động UC04 - Phần C: Quản lý hội thoại. Mã nguồn: [uc04c-manage-conversations.puml](../uml/activity/uc04c-manage-conversations.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC04 - Phần C: Quản lý hội thoại](../uml/img/seq-uc04c.svg)

*Biểu đồ tuần tự UC04 - Phần C: Quản lý hội thoại. Mã nguồn: [uc04c-manage-conversations.puml](../uml/sequence/uc04c-manage-conversations.puml)*

**Biểu đồ trạng thái** (vòng đời của thực thể chính trong ca này)

![Biểu đồ trạng thái: Câu trả lời của agent (Turn)](../uml/img/st-answer-turn.svg)

*Biểu đồ trạng thái: Câu trả lời của agent (Turn). Mã nguồn: [answer-turn.puml](../uml/state/answer-turn.puml)*

#### UC05. Highlight riêng

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Người dùng |
| Mục tiêu | Giữ lại những ý đáng giá trong hội thoại, xem lại, chỉnh và dọn dẹp chúng trước khi quyết định gửi cho nhóm |
| Tiền điều kiện | Có ít nhất một hội thoại có lượt đã lưu (phần A); đã đăng nhập (phần B) |
| Hậu điều kiện thành công | Danh sách Highlight riêng phản ánh đúng thay đổi; các thẻ đã gửi vào kênh không đổi |
| Yêu cầu | FR-24 – FR-30 |

##### Phần A. Tạo highlight riêng

*Kích hoạt:* Người dùng bôi đen một đoạn trong câu trả lời của agent hoặc câu hỏi của chính mình  
*Tiền điều kiện:* Đang mở một hội thoại có ít nhất một lượt đã lưu

**Luồng chính**

1. Người dùng bôi đen một đoạn trong một lượt.
2. Một thanh nhỏ hiện cạnh đoạn đã chọn, có các màu (vàng, xanh lá, xanh dương, hồng, tím).
3. Người dùng chọn màu; nếu muốn, ghi một dòng ghi chú ngắn.
4. Người dùng bấm Lưu.
5. Đoạn được tô màu ngay trong hội thoại và lưu vào danh sách Highlight riêng, kèm: nguyên văn đoạn, người nói ("Claude của Lan" hoặc "Lan"), tên mô hình lúc tạo, hội thoại và lượt gốc, ngữ cảnh nhóm tại lúc agent viết (nếu có).
6. Hệ thống báo "Đã lưu vào Highlight riêng. Chưa có gì được gửi vào nhóm."

**Luồng thay thế**

- **A.A1. Hủy**: người dùng bấm Hủy hoặc bấm ra ngoài; không lưu gì.
- **A.A2. Gửi vào nhóm ngay** (thay bước 4): người dùng bấm "Gửi vào nhóm" trên thanh chọn. Hệ thống tạo một highlight tạm cho đoạn đó và mở ngay hộp thoại gửi của UC07 phần A: chọn workspace, kênh, xem nhãn người nói rồi mới gửi. Gửi xong hoặc đóng hộp thoại thì highlight tạm bị bỏ, không nằm lại trong danh sách (FR-167).

**Ngoại lệ**

- **A.E1. Vùng chọn trải qua hai lượt hoặc nằm trong lượt lỗi, lượt đang viết**: thanh lưu không hiện.
- **A.E2. Đã đủ khoảng 200 highlight riêng**: hệ thống không lưu và nhắc dọn bớt (UC05 phần B).

**Quy tắc:** BR-08, BR-09. Màu do người dùng tự đặt nghĩa, không đi theo khi gửi vào nhóm. Highlight riêng không gửi cho agent nên không tốn tiền key.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC05 - Phần A: Tạo highlight riêng](../uml/img/act-uc05a.svg)

*Biểu đồ hoạt động UC05 - Phần A: Tạo highlight riêng. Mã nguồn: [uc05a-create-private-highlight.puml](../uml/activity/uc05a-create-private-highlight.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC05 - Phần A: Tạo highlight riêng](../uml/img/seq-uc05a.svg)

*Biểu đồ tuần tự UC05 - Phần A: Tạo highlight riêng. Mã nguồn: [uc05a-create-private-highlight.puml](../uml/sequence/uc05a-create-private-highlight.puml)*

##### Phần B. Quản lý danh sách Highlight riêng

*Kích hoạt:* Người dùng mở "Highlight riêng" trong workspace riêng  
*Tiền điều kiện:* Đã đăng nhập

**Luồng chính**

1. Hệ thống hiện mọi highlight riêng theo thời gian, mỗi mục có: màu, người nói, mô hình, hội thoại gốc, thời điểm, ghi chú, các lần đã gửi (workspace, kênh, lúc nào), và nhãn "viết khi đọc ngữ cảnh ‹tên nhóm›" nếu có.
2. Người dùng lọc theo màu, hội thoại, loại (đoạn đã lọc, bản tóm tắt), đã gửi hay chưa, hoặc gõ chữ để tìm.
3. Người dùng bấm vào một highlight để mở lại đúng hội thoại, đúng chỗ đã đánh dấu.

**Luồng thay thế**

- **B.A1. Sửa**: người dùng sửa nội dung, đổi màu, sửa ghi chú rồi lưu. Nếu sửa chữ của agent (không chỉ cắt bớt), hệ thống báo trước rằng thẻ khi gửi sẽ ghi "(‹tên› đã chỉnh)".
- **B.A2. Xóa một mục**: mục bị xóa; thẻ đã gửi vào kênh vẫn còn.
- **B.A3. Dọn dẹp**: người dùng mở "Dọn dẹp", chọn điều kiện (màu, hội thoại, chỉ mục đã gửi vào nhóm) và xác nhận; hệ thống xóa các mục khớp và báo số đã xóa, số còn lại.
- **B.A4. Gửi**: người dùng chọn một hoặc vài mục rồi bấm "Gửi vào nhóm" (UC07 phần A).
- **B.A5. Đính kèm lượt gốc** (chỉ với bản tóm tắt hội thoại): chọn tối đa 4 lượt hỏi đáp gốc (UC08).

**Ngoại lệ**

- **B.E1. Gần đủ giới hạn**: danh sách hiện lời nhắc "Bạn đã dùng N/200 highlight riêng".

**Quy tắc:** BR-09. Highlight riêng chỉ bị xóa khi chính người dùng xóa; hệ thống không bao giờ tự xóa.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC05 - Phần B: Quản lý danh sách Highlight riêng](../uml/img/act-uc05b.svg)

*Biểu đồ hoạt động UC05 - Phần B: Quản lý danh sách Highlight riêng. Mã nguồn: [uc05b-manage-private-highlights.puml](../uml/activity/uc05b-manage-private-highlights.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC05 - Phần B: Quản lý danh sách Highlight riêng](../uml/img/seq-uc05b.svg)

*Biểu đồ tuần tự UC05 - Phần B: Quản lý danh sách Highlight riêng. Mã nguồn: [uc05b-manage-private-highlights.puml](../uml/sequence/uc05b-manage-private-highlights.puml)*

**Biểu đồ trạng thái** (vòng đời của thực thể chính trong ca này)

![Biểu đồ trạng thái: Highlight riêng (PrivateHighlight)](../uml/img/st-private-highlight.svg)

*Biểu đồ trạng thái: Highlight riêng (PrivateHighlight). Mã nguồn: [private-highlight.puml](../uml/state/private-highlight.puml)*

### 4.3. Ngữ cảnh nhóm

#### UC06. Ngữ cảnh nhóm cho hội thoại

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Thành viên |
| Tác nhân phụ | Nhà cung cấp AI (khi tóm tắt tin cũ) |
| Mục tiêu | Agent biết nhóm đang bàn gì khi trả lời, kể cả khi tin của mình đã quá nhiều |
| Tiền điều kiện | Đang mở hội thoại; là thành viên của ít nhất một workspace chung |
| Hậu điều kiện thành công | Mỗi câu hỏi gửi kèm ngữ cảnh mới nhất của workspace đã chọn; khung "Agent đang đọc" hiện đúng phần này |
| Yêu cầu | FR-31 – FR-41 |

##### Phần A. Chọn ngữ cảnh nhóm cho hội thoại

*Kích hoạt:* Người dùng chọn một workspace ở ô "Ngữ cảnh nhóm" (khi tạo hội thoại mới hoặc bất cứ lúc nào sau đó)  
*Tiền điều kiện:* Đang mở hội thoại; là thành viên của ít nhất một workspace chung

**Luồng chính**

1. Người dùng chọn một workspace chung ở ô "Ngữ cảnh nhóm".
2. Hệ thống lưu lựa chọn ngay. Trong danh sách hội thoại, hội thoại này có biểu tượng nhóm.
3. Khung "Agent đang đọc" hiện bên phải hội thoại, gồm đúng những gì agent sẽ nhận:
   - đề bài;
   - thành viên: tên trong workspace, ai là chủ, vai trong nhóm, agent đang dùng;
   - ý đã chốt và ý đã loại, kèm lý do; lời dặn không đề xuất lại ý đã loại;
   - một dòng thời gian chung gồm mọi tin của mình trong các kênh của workspace (kể cả thẻ trích dẫn và bản tóm tắt hội thoại mình đã gửi) và các highlight cho agent của mình; mỗi mục ghi giờ, kênh, người nói, đang trả lời tin của ai (nếu có);
   - với mỗi highlight: người nói, nhãn, ghi chú của mình, và lời nhắc "chưa phải quyết định của nhóm";
4. Ở câu hỏi tiếp theo, hệ thống lấy ngữ cảnh mới nhất và gửi kèm.

**Luồng thay thế**

- **A.A1. Bỏ ngữ cảnh**: chọn "Không gắn"; khung "Agent đang đọc" biến mất và agent chat như bình thường.
- **A.A2. Đổi sang workspace khác**: mỗi hội thoại chỉ lấy ngữ cảnh từ một workspace tại một thời điểm. Các câu trả lời đã có giữ nguyên ngữ cảnh lúc chúng được viết.
- **A.A3. Sửa vai trong nhóm** ngay trong khung (UC16 A.A2).
- **A.A4. Bỏ một highlight** ngay trong khung: highlight bị bỏ khỏi danh sách Highlight cho agent và khỏi ngữ cảnh.
- **A.A5. Tin của mình vượt giới hạn**: khung ghi "N tin cũ của bạn đang không được gửi cho agent", kèm nút "Tóm tắt tin cũ" (UC06 phần B).
- **A.A6. Màn hình hẹp**: khung "Agent đang đọc" thành ngăn kéo, mở bằng nút ở mép phải.

**Ngoại lệ**

- **A.E1. Không còn là thành viên của workspace đã chọn**: hội thoại vẫn còn nhưng agent không nhận thông tin nhóm nữa.

**Quy tắc:** BR-10, BR-11, BR-14. Ngoài các đoạn đã highlight, agent riêng không đọc tin nào khác của người khác; việc ai đó nhắc tên mình cũng không làm tin đó lọt vào. Bản tóm tắt kênh (`/summarize`) không tính là tin của mình, kể cả khi mình là chủ. Agent được dặn nói rõ mình dựa vào ý của ai. Agent trong harness đọc khung này qua MCP (FR-149); khác agent riêng, nó đọc được cả tin trong kênh (BR-45).

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC06 - Phần A: Chọn ngữ cảnh nhóm cho hội thoại](../uml/img/act-uc06a.svg)

*Biểu đồ hoạt động UC06 - Phần A: Chọn ngữ cảnh nhóm cho hội thoại. Mã nguồn: [uc06a-choose-context.puml](../uml/activity/uc06a-choose-context.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC06 - Phần A: Chọn ngữ cảnh nhóm cho hội thoại](../uml/img/seq-uc06a.svg)

*Biểu đồ tuần tự UC06 - Phần A: Chọn ngữ cảnh nhóm cho hội thoại. Mã nguồn: [uc06a-choose-context.puml](../uml/sequence/uc06a-choose-context.puml)*

##### Phần B. Tóm tắt tin cũ của tôi

*Kích hoạt:* Người dùng bấm "Tóm tắt tin cũ" trong khung "Agent đang đọc"  
*Tiền điều kiện:* Hội thoại có ngữ cảnh nhóm; tin của mình vượt khoảng 50 tin

**Luồng chính**

1. Trước khi chạy, hệ thống cho biết sẽ tóm tắt bao nhiêu tin, thành mấy khối, bao nhiêu khối cần gọi agent và bao nhiêu tin được giữ nguyên văn.
2. Người dùng bấm "Tóm tắt tin cũ".
3. Hệ thống chia các tin cũ thành nhiều khối, cắt đúng tại mốc giờ của từng highlight xen giữa.
4. Khối dưới khoảng 5 tin được giữ nguyên văn; các khối còn lại được gửi chung trong **một lần gọi** agent, có đánh dấu ranh giới khối, bằng key của người dùng.
5. Agent trả bản tóm tắt theo đúng từng khối. Mỗi khối ghi khoảng thời gian, ví dụ "Tóm tắt tin của tôi, từ 10/11 tới 12/11", và nằm đúng chỗ trên dòng thời gian.
6. Khung "Agent đang đọc" hiện bản tóm tắt; các câu hỏi sau gửi kèm bản này.

**Luồng thay thế**

- **B.A1. Lại có tin cũ vượt giới hạn**: khung lại báo số tin chưa được tóm tắt; người dùng tự quyết có bấm tiếp hay không.
- **B.A2. Chia sẻ bản tóm tắt**: người dùng bấm "Lưu vào Highlight riêng để chia sẻ", rồi gửi như mọi highlight riêng (UC07 phần A).

**Ngoại lệ**

- **B.E1. Key lỗi khi tóm tắt**: báo lỗi bằng câu dễ hiểu; giữ bản tóm tắt cũ.

**Quy tắc:** Hệ thống không bao giờ tự tóm tắt khi người dùng chưa bấm (vì tốn tiền key). Highlight không bao giờ bị cắt hay bị tóm tắt. Số khối tối đa khoảng 31. Agent không tự đưa bản tóm tắt vào workspace chung.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC06 - Phần B: Tóm tắt tin cũ của tôi](../uml/img/act-uc06b.svg)

*Biểu đồ hoạt động UC06 - Phần B: Tóm tắt tin cũ của tôi. Mã nguồn: [uc06b-digest.puml](../uml/activity/uc06b-digest.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC06 - Phần B: Tóm tắt tin cũ của tôi](../uml/img/seq-uc06b.svg)

*Biểu đồ tuần tự UC06 - Phần B: Tóm tắt tin cũ của tôi. Mã nguồn: [uc06b-digest.puml](../uml/sequence/uc06b-digest.puml)*

### 4.4. Đưa kết quả từ workspace riêng vào kênh

#### UC07. Gửi highlight riêng vào kênh

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Thành viên |
| Mục tiêu | Đưa ý đã lọc từ workspace riêng vào kênh nhóm, ghi rõ người nói, mà không phải copy và dán |
| Tiền điều kiện | Có ít nhất một highlight riêng; là thành viên của ít nhất một workspace chung |
| Hậu điều kiện thành công | Kênh có một tin dưới tên người dùng, mỗi highlight là một thẻ trích dẫn; danh sách Highlight riêng ghi lại lần gửi |
| Yêu cầu | FR-42 – FR-49 |

##### Phần A. Gửi highlight riêng vào kênh từ danh sách

*Kích hoạt:* Trong danh sách Highlight riêng, người dùng chọn một hoặc vài mục rồi bấm "Gửi vào nhóm" (hoặc nút "Gửi" trên một mục)  
*Tiền điều kiện:* Có ít nhất một highlight riêng; là thành viên của ít nhất một workspace chung

**Luồng chính**

1. Hộp thoại gửi mở ra.
2. Người dùng chọn workspace chung và kênh.
3. Người dùng viết thêm lời của mình (tùy chọn).
4. Với mỗi highlight, hộp thoại hiện nội dung sẽ gửi (sửa được) và nhãn người nói sẽ hiện: "Claude của Lan nói", "Claude của Lan nói (trích một phần)", hoặc "Claude của Lan nói (Lan đã chỉnh)" (BR-12).
5. Người dùng bấm Gửi.
6. Kênh hiện một tin dưới tên người dùng, kèm các thẻ trích dẫn ghi người nói của đoạn gốc; thẻ có dấu "…" ở chỗ bị cắt.
7. Hộp thoại báo đã gửi, kèm nút mở kênh.

**Luồng thay thế**

- **A.A1. Đã từng gửi vào đúng kênh này**: hộp thoại nhắc trước; nếu người dùng vẫn gửi, hệ thống yêu cầu xác nhận "Vẫn gửi lại".
- **A.A2. Gửi sang workspace khác với ngữ cảnh lúc agent viết**: hộp thoại cảnh báo "Đoạn này được viết khi agent đang đọc thông tin của nhóm ‹A›, và có thể chứa thông tin của nhóm đó. Bạn vẫn muốn gửi sang nhóm này?"; phải xác nhận mới gửi.

**Ngoại lệ**

- **A.E1. Không còn là thành viên của workspace đích**: báo lỗi, không gửi.
- **A.E2. Nội dung trống**: không cho gửi.

**Quy tắc:** BR-12, BR-13, BR-15. Hội thoại chứa highlight không cần chọn ngữ cảnh nhóm. Thẻ là bản chụp; sửa hay xóa highlight sau đó không đổi thẻ. Tin giữ tên mô hình lúc gửi. Thẻ giữ định dạng Markdown của đoạn gốc (danh sách, bảng, khối code, chữ đậm, link) để người khác dễ đọc; đoạn đã chỉnh chữ hiện dạng chữ thuần (FR-162).

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC07 - Phần A: Gửi highlight riêng từ danh sách](../uml/img/act-uc07a.svg)

*Biểu đồ hoạt động UC07 - Phần A: Gửi highlight riêng từ danh sách. Mã nguồn: [uc07a-send-from-list.puml](../uml/activity/uc07a-send-from-list.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC07 - Phần A: Gửi highlight riêng từ danh sách](../uml/img/seq-uc07a.svg)

*Biểu đồ tuần tự UC07 - Phần A: Gửi highlight riêng từ danh sách. Mã nguồn: [uc07a-send-from-list.puml](../uml/sequence/uc07a-send-from-list.puml)*

##### Phần B. Chèn highlight riêng vào tin bằng `@`

*Kích hoạt:* Người dùng gõ `@` và chọn mục "Highlight của tôi", hoặc bấm nút chèn highlight ở ô soạn  
*Tiền điều kiện:* Đang soạn tin trong một kênh; có ít nhất một highlight riêng

**Luồng chính**

1. Danh sách gợi ý `@` có mục "Highlight của tôi" đứng đầu, bên cạnh tên các thành viên.
2. Người dùng chọn mục đó; bảng chọn highlight hiện trên ô soạn.
3. Người dùng lọc theo màu hoặc gõ chữ để tìm, rồi chọn một highlight. Mục đã gửi vào kênh này có ghi "đã gửi vào kênh này".
4. Highlight được chèn vào tin đang soạn thành thẻ trích dẫn, hiện nhãn người nói.
5. Người dùng viết thêm lời của mình xung quanh và gửi.

**Luồng thay thế**

- **B.A1. Bỏ thẻ** trước khi gửi bằng nút bỏ trên thẻ.
- **B.A2. Chèn nhiều highlight** vào cùng một tin.
- **B.A3. Đã từng gửi vào kênh này**: như UC07 A.A1, ô soạn hỏi "Vẫn gửi".
- **B.A4. Ngữ cảnh khác nhóm**: như UC07 A.A2, ô soạn hỏi xác nhận.

**Quy tắc:** như UC07 phần A.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC07 - Phần B: Chèn highlight riêng bằng @](../uml/img/act-uc07b.svg)

*Biểu đồ hoạt động UC07 - Phần B: Chèn highlight riêng bằng @. Mã nguồn: [uc07b-insert-with-mention.puml](../uml/activity/uc07b-insert-with-mention.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC07 - Phần B: Chèn highlight riêng bằng @](../uml/img/seq-uc07b.svg)

*Biểu đồ tuần tự UC07 - Phần B: Chèn highlight riêng bằng @. Mã nguồn: [uc07b-insert-with-mention.puml](../uml/sequence/uc07b-insert-with-mention.puml)*

#### UC08. Tóm tắt hội thoại cho nhóm

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Thành viên |
| Tác nhân phụ | Nhà cung cấp AI |
| Mục tiêu | Nhờ cả nhóm cùng lọc khi mình chưa phân định được ý nào đáng giữ |
| Tiền điều kiện | Hội thoại có ít nhất một câu trả lời; đã có key |
| Kích hoạt | Người dùng bấm "Tóm tắt cho nhóm" ở đầu hội thoại |
| Hậu điều kiện thành công | Bản tóm tắt được lưu vào danh sách Highlight riêng như một mục "bản tóm tắt", chưa gửi đi |
| Yêu cầu | FR-50 – FR-53 |

**Luồng chính**

1. Agent của người dùng, bằng key của người dùng, viết bản tóm tắt theo khung cố định:
   - vấn đề đang xét;
   - các hướng đã thử và kết quả;
   - những điểm còn chưa chắc;
   - những câu hỏi muốn nhóm trả lời.
2. Mỗi ý trong khung bắt buộc ghi rõ của ai, ví dụ "[Lan] muốn…", "[Claude] đề xuất…".
3. Bản tóm tắt được lưu vào danh sách Highlight riêng, ghi "bản tóm tắt". Hệ thống báo đã lưu, kèm nút mở danh sách.
4. Người dùng xem lại, sửa hoặc xóa bớt (UC05 phần B).
5. Người dùng đính kèm tối đa 4 lượt hỏi đáp gốc (UC05 B.A5) nếu muốn.
6. Người dùng gửi bản tóm tắt như một highlight riêng (UC07).
7. Trong kênh, bản tóm tắt là một thẻ riêng, ghi "Tóm tắt hội thoại của Lan, do Claude của Lan viết, chưa được lọc"; các lượt gốc nằm thu gọn trong thẻ.

**Ngoại lệ**

- **E1. Key lỗi**: báo lỗi dễ hiểu; không lưu gì.

**Quy tắc:** BR-16. Không có cách gửi nguyên văn cả hội thoại. Khi ai đó highlight một đoạn trong phần tóm tắt, người nói là "Bản tóm tắt do Claude của Lan viết (chưa lọc)"; đoạn lấy từ lượt gốc giữ người nói của lượt đó. Cảnh báo gửi sang nhóm khác (UC07 A.A2) áp dụng như với highlight riêng.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC08: Tóm tắt hội thoại cho nhóm](../uml/img/act-uc08.svg)

*Biểu đồ hoạt động UC08: Tóm tắt hội thoại cho nhóm. Mã nguồn: [uc08-conversation-summary.puml](../uml/activity/uc08-conversation-summary.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC08: Tóm tắt hội thoại cho nhóm](../uml/img/seq-uc08.svg)

*Biểu đồ tuần tự UC08: Tóm tắt hội thoại cho nhóm. Mã nguồn: [uc08-conversation-summary.puml](../uml/sequence/uc08-conversation-summary.puml)*

### 4.5. Workspace chung

#### UC09. Tạo workspace chung

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Người dùng |
| Mục tiêu | Có nơi để cả nhóm làm việc trên một đề bài |
| Tiền điều kiện | Đã đăng nhập (không bắt buộc có API key) |
| Kích hoạt | Người dùng bấm "Tạo mới" trên thanh bên |
| Hậu điều kiện thành công | Workspace mới có kênh "chung" và một mã tham gia; người tạo là chủ |
| Yêu cầu | FR-54 – FR-56 |

**Luồng chính**

1. Hộp thoại tạo workspace mở ra.
2. Người dùng nhập tên, đề bài, và chọn chế độ hiển thị: "Ẩn, không ai tìm thấy" hoặc "Ai cũng tìm thấy, vào phải xin".
3. Người dùng bấm "Tạo workspace".
4. Hệ thống tạo workspace kèm kênh "chung" và mã tham gia, rồi mở kênh "chung".

**Ngoại lệ**

- **E1. Thiếu tên hoặc đề bài**: không cho tạo, chỉ rõ phần còn thiếu.
- **E2. Tên trùng một workspace khác do chính người dùng làm chủ**: không cho tạo.
- **E3. Đã làm chủ khoảng 10 workspace**: không cho tạo, báo đã đạt giới hạn.

**Quy tắc:** BR-17. Workspace chung không có agent riêng và không có agent "trọng tài" tự động đọc kênh.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC09: Tạo workspace chung](../uml/img/act-uc09.svg)

*Biểu đồ hoạt động UC09: Tạo workspace chung. Mã nguồn: [uc09-create-workspace.puml](../uml/activity/uc09-create-workspace.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC09: Tạo workspace chung](../uml/img/seq-uc09.svg)

*Biểu đồ tuần tự UC09: Tạo workspace chung. Mã nguồn: [uc09-create-workspace.puml](../uml/sequence/uc09-create-workspace.puml)*

#### UC10. Xin tham gia workspace chung

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Người dùng |
| Mục tiêu | Vào một workspace chung bằng mã được gửi, hoặc tìm và xin vào qua trang Khám phá |
| Tiền điều kiện | Đã đăng nhập; chưa là thành viên workspace đó |
| Hậu điều kiện thành công | Có yêu cầu tham gia đang chờ; người dùng ở trang "Đang chờ duyệt" và được chuyển vào khi chủ duyệt |
| Yêu cầu | FR-57 – FR-64 |

##### Phần A. Xin tham gia bằng mã

*Kích hoạt:* Người dùng bấm "Nhập mã" (biểu tượng chìa khóa) trên thanh bên  
*Tiền điều kiện:* Đã đăng nhập; chưa là thành viên workspace đó

**Luồng chính**

1. Một thành viên mở "Chia sẻ mã tham gia", chép mã 7 ký tự và gửi cho người dùng qua bất kỳ kênh nào ngoài hệ thống.
2. Người dùng mở hộp thoại nhập mã và nhập mã. Chữ thường, dấu cách, dấu gạch nối đều được chấp nhận.
3. Hệ thống tạo yêu cầu tham gia và đưa người dùng tới trang "Đang chờ duyệt".
4. Trên thanh bên, workspace đang chờ hiện mờ.
5. Khi chủ duyệt (UC11), trang chờ tự chuyển người dùng vào workspace, không cần tải lại.

**Luồng thay thế**

- **A.A1. Hủy yêu cầu**: ở trang chờ, người dùng bấm "Hủy yêu cầu".
- **A.A2. Đã có yêu cầu đang chờ cho workspace này**: yêu cầu cũ được cập nhật, không tạo yêu cầu mới.
- **A.A3. Đã là thành viên**: hệ thống mở thẳng workspace đó.

**Ngoại lệ**

- **A.E1. Mã sai, sai định dạng, hoặc chủ đã đổi mã**: báo mã không hợp lệ, gợi ý xin mã mới.
- **A.E2. Bị từ chối**: trang chờ hiện "Yêu cầu bị từ chối", kèm nút về workspace riêng và tìm nhóm khác.

**Quy tắc:** BR-18.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC10 - Phần A: Xin tham gia bằng mã](../uml/img/act-uc10a.svg)

*Biểu đồ hoạt động UC10 - Phần A: Xin tham gia bằng mã. Mã nguồn: [uc10a-join-with-code.puml](../uml/activity/uc10a-join-with-code.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC10 - Phần A: Xin tham gia bằng mã](../uml/img/seq-uc10a.svg)

*Biểu đồ tuần tự UC10 - Phần A: Xin tham gia bằng mã. Mã nguồn: [uc10a-join-with-code.puml](../uml/sequence/uc10a-join-with-code.puml)*

##### Phần B. Xin tham gia qua trang Khám phá

*Kích hoạt:* Người dùng bấm "Khám phá" trên thanh bên, hoặc mở một workspace mình chưa là thành viên  
*Tiền điều kiện:* Đã đăng nhập

**Luồng chính**

1. Trang Khám phá liệt kê các workspace chung để chế độ "ai cũng tìm thấy".
2. Người dùng tìm theo tên hoặc đề bài.
3. Mỗi workspace cho biết: đề bài, chủ, số thành viên, và quan hệ của người dùng (chưa tham gia, đang chờ duyệt, đã là thành viên).
4. Người dùng chọn một workspace, viết lời nhắn cho chủ và bấm "Gửi yêu cầu".
5. Hệ thống tạo yêu cầu và đưa người dùng tới trang "Đang chờ duyệt" (như UC10 phần A bước 3–5).

**Luồng thay thế**

- **B.A1. Mở đường dẫn tới workspace chưa là thành viên**: hệ thống đưa người dùng tới Khám phá và chọn sẵn workspace đó.
- **B.A2. Đang chờ duyệt**: người dùng sửa được lời nhắn của yêu cầu.
- **B.A3. Đã là thành viên**: nút "Mở workspace".

**Ngoại lệ**

- **B.E1. Workspace để chế độ ẩn**: không hiện ở Khám phá; muốn vào phải có mã.

**Quy tắc:** BR-18.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC10 - Phần B: Xin tham gia qua trang Khám phá](../uml/img/act-uc10b.svg)

*Biểu đồ hoạt động UC10 - Phần B: Xin tham gia qua trang Khám phá. Mã nguồn: [uc10b-join-from-explore.puml](../uml/activity/uc10b-join-from-explore.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC10 - Phần B: Xin tham gia qua trang Khám phá](../uml/img/seq-uc10b.svg)

*Biểu đồ tuần tự UC10 - Phần B: Xin tham gia qua trang Khám phá. Mã nguồn: [uc10b-join-from-explore.puml](../uml/sequence/uc10b-join-from-explore.puml)*

#### UC11. Duyệt yêu cầu tham gia

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Chủ workspace |
| Mục tiêu | Quyết định ai được vào nhóm |
| Tiền điều kiện | Là chủ workspace |
| Kích hoạt | Chủ mở "Yêu cầu tham gia" (thanh bên có số yêu cầu đang chờ) |
| Hậu điều kiện thành công | Người được duyệt thành thành viên; yêu cầu đã xử lý vào lịch sử |
| Yêu cầu | FR-65 – FR-68 |

**Luồng chính**

1. Trang "Yêu cầu tham gia" hiện các yêu cầu đang chờ và tự cập nhật khi có yêu cầu mới.
2. Mỗi yêu cầu cho biết: ai xin, xin bằng mã hay qua Khám phá, lời nhắn (nếu có), thời điểm.
3. Chủ bấm "Duyệt" hoặc "Từ chối".
4. Duyệt: người xin trở thành thành viên, được gán một màu ảnh đại diện chưa ai dùng trong workspace.
5. Yêu cầu chuyển vào phần lịch sử đã xử lý, ghi kết quả và người xử lý.

**Luồng thay thế**

- **A1. Tên hiển thị trùng tên một thành viên** (kể cả người đã rời): người mới được tạm đặt tên kèm số (ví dụ "Lan 2") và được yêu cầu chọn biệt danh khi vào workspace (UC16 A.A1).
- **A2. Người đã từng rời xin vào lại**: được lấy lại tên cũ; tin cũ của họ hiện lại như bình thường.

**Ngoại lệ**

- **E1. Yêu cầu đã được xử lý hoặc đã bị hủy**: không xử lý lại; danh sách làm mới hiện đúng trạng thái.
- **E2. Người không phải chủ mở trang**: hệ thống đưa về kênh "chung".

**Quy tắc:** BR-18, BR-25.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC11: Duyệt yêu cầu tham gia](../uml/img/act-uc11.svg)

*Biểu đồ hoạt động UC11: Duyệt yêu cầu tham gia. Mã nguồn: [uc11-approve.puml](../uml/activity/uc11-approve.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC11: Duyệt yêu cầu tham gia](../uml/img/seq-uc11.svg)

*Biểu đồ tuần tự UC11: Duyệt yêu cầu tham gia. Mã nguồn: [uc11-approve.puml](../uml/sequence/uc11-approve.puml)*

**Biểu đồ trạng thái** (vòng đời của thực thể chính trong ca này)

![Biểu đồ trạng thái: Yêu cầu tham gia (JoinRequest)](../uml/img/st-join-request.svg)

*Biểu đồ trạng thái: Yêu cầu tham gia (JoinRequest). Mã nguồn: [join-request.puml](../uml/state/join-request.puml)*

### 4.6. Kênh

#### UC12. Nhắn tin trong kênh

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Thành viên |
| Mục tiêu | Trao đổi với nhóm theo thời gian thực |
| Tiền điều kiện | Là thành viên; đang mở một kênh |
| Kích hoạt | Thành viên soạn và gửi tin |
| Hậu điều kiện thành công | Tin hiện ngay cho mọi người đang mở kênh; tin vào ngữ cảnh agent của người gửi |
| Yêu cầu | FR-69 – FR-76, FR-160, FR-161, FR-163 |

**Luồng chính**

1. Thành viên soạn tin. Gõ `@` thì hệ thống gợi ý tên thành viên và mục "Highlight của tôi" (UC07 phần B); gõ `/` thì gợi ý lệnh. Chọn gợi ý bằng chuột hoặc bàn phím (mũi tên, Enter, Tab, Esc).
2. Thành viên gửi tin.
3. Tin hiện ngay cho mọi người đang mở kênh, không cần tải lại.
4. Nếu tin bắt đầu bằng một lệnh, hệ thống thực hiện lệnh (bảng dưới).

**Các lệnh**

| Lệnh | Tác dụng | Ai dùng được | Ca |
| --- | --- | --- | --- |
| `/idea ‹nội dung›` | Ghi một ý lên cột Đề xuất | Mọi thành viên | UC14 phần A |
| `/note ‹nội dung›` | Thêm ghi chú lên bảng | Mọi thành viên | UC14 phần A |
| `/pin` | Khi đang trả lời một tin: đưa tin đó lên bảng | Mọi thành viên | UC14 phần A |
| `/decide ‹số› chốt\|loại ‹lý do›` | Chốt hoặc loại một ý | Theo BR-21 | UC14 phần C |
| `/task [@tên] ‹mô tả›` | Thêm việc lên bảng phân công; có `@tên` thì giao luôn | Chủ workspace | UC16 phần C |
| `/summarize` | Tóm tắt kênh | Chủ workspace | UC15 phần A |
| `/brief` | Dựng bản tổng hợp | Chủ workspace | UC15 phần B |
| `/help` | Xem danh sách lệnh | Mọi thành viên | UC12 |

**Hiển thị trong kênh**

- Năm loại tin phân biệt được bằng mắt: tin của người; thẻ trích dẫn (ghi người nói); thẻ tóm tắt hội thoại; tin gửi tệp PDF hoặc Word; tin hệ thống.
- Tin trả lời một tin khác có dòng "trả lời ‹người›: ‹đoạn đầu›" ở trên; bấm dòng đó thì kênh cuộn tới tin gốc và làm nổi tin đó một lúc.
- Mỗi thành viên có ảnh đại diện màu riêng, không trùng trong workspace. Thẻ trích dẫn lời agent mang màu và chữ cái đầu của chủ agent.
- Rê chuột vào tên thấy tài khoản gốc (tên GitHub, hoặc email đã che bớt).
- Người đã rời hiện là "‹tên› (đã rời)".
- Cột bên liệt kê agent của từng thành viên và bảng ý tưởng thu gọn.

**Luồng thay thế**

- **A1. Kết nối chập chờn**: kênh tự kết nối lại và hiện bù những tin đã lỡ (UC17).
- **A2. Lệnh của thành viên không có quyền**: hệ thống trả tin rằng đây là quyền của chủ workspace.
- **A3. Trả lời một tin**: thành viên bấm "Trả lời" trên một tin (hiện khi rê chuột). Ô soạn hiện "Đang trả lời ‹người›: ‹đoạn đầu›" kèm nút hủy. Tin gửi đi gắn với tin gốc; gõ `/pin` khi đang trả lời thì tin gốc lên bảng ý tưởng (FR-160, FR-161).
- **A4. Gửi tệp PDF hoặc Word**: thành viên bấm nút đính kèm, chọn tệp; hệ thống đọc chữ trong tệp và đăng một tin ghi tên tệp và số ký tự. Ai trong kênh cũng mở xem được chữ đã đọc, sao chép hoặc tải dạng Markdown (FR-163). Tệp theo cùng giới hạn với BR-40.

**Ngoại lệ**

- **E1. Tin trống**: không gửi.
- **E2. Lệnh sai cú pháp**: hệ thống trả tin hướng dẫn cú pháp đúng.

**Quy tắc:** BR-19, BR-20. Không agent nào tự trả lời trong kênh; nhắc tên người hay agent không làm agent nào lên tiếng. Qua MCP, agent trong harness đọc được tin trong kênh (FR-148, BR-45) và chỉ gửi tin khi bật quyền ghi (FR-156); tin bắt đầu bằng "/" không gửi qua MCP (BR-47).

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC12: Nhắn tin trong kênh](../uml/img/act-uc12.svg)

*Biểu đồ hoạt động UC12: Nhắn tin trong kênh. Mã nguồn: [uc12-channel-command.puml](../uml/activity/uc12-channel-command.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC12: Nhắn tin trong kênh](../uml/img/seq-uc12.svg)

*Biểu đồ tuần tự UC12: Nhắn tin trong kênh. Mã nguồn: [uc12-channel-command.puml](../uml/sequence/uc12-channel-command.puml)*

#### UC13. Highlight cho agent

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Thành viên |
| Mục tiêu | Cho agent của mình đọc những đoạn mình chọn từ tin của người khác, kèm người nói |
| Tiền điều kiện | Là thành viên; đang mở một kênh |
| Kích hoạt | Thành viên bôi đen một hoặc nhiều đoạn trong kênh |
| Hậu điều kiện thành công | Highlight được lưu; có vệt phấn trong kênh (chỉ mình thấy); có trong ngữ cảnh mọi hội thoại chọn workspace này |
| Yêu cầu | FR-77 – FR-84 |

**Luồng chính**

1. Thành viên bôi đen trong tin của người khác, hoặc trong thẻ trích dẫn hay thẻ tóm tắt của người khác. Vùng chọn có thể trải qua nhiều tin liền nhau.
2. Vùng chọn tự bắt theo loại nội dung: trọn từ (đoạn văn, danh sách), trọn dòng (khối code), trọn ô (bảng).
3. Nút "Highlight cho agent của tôi" hiện cạnh vùng chọn. Thành viên bấm nút.
4. Hộp thoại hiện từng đoạn, mỗi đoạn kèm người nói ("Long", "DeepSeek của Long", "Bản tóm tắt do DeepSeek của Long viết (chưa lọc)").
5. Thành viên chỉ được thu hẹp hai đầu hoặc bỏ bớt đoạn; không được sửa chữ. Hộp thoại hiện trước chính xác câu agent sẽ đọc, kèm dấu "…" và ghi chú "trích một phần" nếu cắt giữa câu.
6. Thành viên chọn nhãn _Quan trọng_ hoặc _Cần xem xét_, và ghi "Ghi chú của tôi" nếu muốn (tách riêng khỏi lời người nói).
7. Thành viên bấm "Lưu highlight".
8. Hệ thống báo đã lưu; đoạn có vệt phấn vàng nhạt trong kênh; highlight vào danh sách "Highlight cho agent" (theo từng workspace) và vào ngữ cảnh agent.

**Luồng thay thế**

- **A1. Vùng chọn chỉ gồm tin của chính mình**: không có nút lưu; hệ thống nhắc "Tin của bạn đã tự vào ngữ cảnh agent của bạn".
- **A2. Vùng chọn có lẫn tin của mình**: phần đó bị bỏ ra kèm lời nhắc "đã tự vào ngữ cảnh"; phần còn lại vẫn được lưu.
- **A3. Sửa nhãn hoặc ghi chú** sau này trong danh sách "Highlight cho agent".
- **A4. Bỏ highlight** trong danh sách "Highlight cho agent" hoặc trong khung "Agent đang đọc".

**Ngoại lệ**

- **E1. Thành viên sửa chữ ở giữa đoạn**: hộp thoại báo chỉ được thu hẹp hai đầu; nút lưu bị khóa. Muốn bỏ một vế ở giữa thì bôi đen lại thành hai đoạn riêng.
- **E2. Đã đủ khoảng 30 highlight trong workspace này**: không lưu; hệ thống nhắc tự bỏ bớt trước. Hệ thống không tự xóa highlight cũ.

**Quy tắc:** BR-11, BR-12, BR-22. Mỗi đoạn trong một highlight giữ người nói và tin gốc riêng; agent không gộp lời hai người. Highlight lưu nguyên văn tại lúc chọn; nếu nguồn bị xóa, highlight vẫn còn. Qua MCP, highlight này đọc được trong harness bằng thao tác "Liệt kê highlight" (FR-150), vẫn kèm người nói.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC13: Highlight cho agent](../uml/img/act-uc13.svg)

*Biểu đồ hoạt động UC13: Highlight cho agent. Mã nguồn: [uc13-agent-highlight.puml](../uml/activity/uc13-agent-highlight.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC13: Highlight cho agent](../uml/img/seq-uc13.svg)

*Biểu đồ tuần tự UC13: Highlight cho agent. Mã nguồn: [uc13-agent-highlight.puml](../uml/sequence/uc13-agent-highlight.puml)*

**Biểu đồ trạng thái** (vòng đời của thực thể chính trong ca này)

![Biểu đồ trạng thái: Highlight cho agent (Highlight)](../uml/img/st-agent-highlight.svg)

*Biểu đồ trạng thái: Highlight cho agent (Highlight). Mã nguồn: [agent-highlight.puml](../uml/state/agent-highlight.puml)*

### 4.7. Bảng ý tưởng

#### UC14. Quản lý bảng ý tưởng

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Thành viên (thêm ý, chốt, loại); Chủ workspace (đưa vào bàn) |
| Mục tiêu | Ghi ý, chọn ý để bàn, và ghi lại quyết định của nhóm kèm lý do |
| Tiền điều kiện | Là thành viên |
| Hậu điều kiện thành công | Bảng phản ánh đúng trạng thái từng ý; quyết định ghi người, thời điểm, lý do; kênh có tin hệ thống tương ứng |
| Yêu cầu | FR-85 – FR-92 |

##### Phần A. Đưa ý lên bảng ý tưởng

*Kích hoạt:* Lệnh `/idea`, `/note`, `/pin` trong kênh, hoặc nút "Thêm ý" trên trang Bảng ý tưởng  
*Tiền điều kiện:* Là thành viên

**Luồng chính (`/idea`)**

1. Thành viên gõ `/idea ‹nội dung›` và gửi.
2. Hệ thống thêm thẻ vào cột Đề xuất, ghi số thứ tự, người đưa lên, thời điểm, tin và kênh nguồn.
3. Kênh có tin hệ thống "Đã thêm #‹số› vào cột Đề xuất…", kèm liên kết tới bảng.

**Luồng thay thế**

- **A.A1. `/note ‹nội dung›`**: thêm vào mục ghi chú thay vì cột Đề xuất.
- **A.A2. Nút trên trang Bảng ý tưởng**: chọn loại (ý hoặc ghi chú), nhập nội dung, bấm Thêm.
- **A.A3. `/pin` khi đang trả lời một tin**: hệ thống ghim theo nội dung tin được trả lời:
  - chỉ có lời của người: ghim lời đó;
  - chỉ có một thẻ (trích dẫn hoặc tóm tắt hội thoại): ghim thẻ đó, giữ người nói và nhãn của thẻ;
  - có cả lời người lẫn thẻ: hệ thống hỏi "Ghim lời của ‹tên›", "Ghim đoạn của ‹agent›", hoặc "Ghim cả hai"; ghim cả hai tạo một ý gồm hai phần, mỗi phần ghi người nói riêng;
  - bản tóm tắt kênh: ghim được, thẻ ghi "Bản tóm tắt kênh do ‹agent› viết (chưa lọc)".

**Ngoại lệ**

- **A.E1. Nội dung trống**: không thêm; hướng dẫn cú pháp.
- **A.E2. `/pin` khi không trả lời tin nào**: hệ thống nhắc cần trả lời một tin trước.

**Quy tắc:** BR-20. Ý mới luôn ở cột Đề xuất. Highlight không tự lên bảng.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC14 - Phần A: Đưa ý lên bảng ý tưởng](../uml/img/act-uc14a.svg)

*Biểu đồ hoạt động UC14 - Phần A: Đưa ý lên bảng ý tưởng. Mã nguồn: [uc14a-add-idea.puml](../uml/activity/uc14a-add-idea.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC14 - Phần A: Đưa ý lên bảng ý tưởng](../uml/img/seq-uc14a.svg)

*Biểu đồ tuần tự UC14 - Phần A: Đưa ý lên bảng ý tưởng. Mã nguồn: [uc14a-add-idea.puml](../uml/sequence/uc14a-add-idea.puml)*

##### Phần B. Chuyển ý sang Đang bàn

*Kích hoạt:* Chủ bấm "Đưa vào bàn" trên thẻ  
*Tiền điều kiện:* Là chủ; ý đang ở cột Đề xuất

**Luồng chính**

1. Chủ bấm "Đưa vào bàn" trên một thẻ ở cột Đề xuất.
2. Thẻ chuyển sang cột Đang bàn.

**Ngoại lệ**

- **B.E1. Người không phải chủ**: không có nút; nếu gọi trực tiếp, hệ thống từ chối.
- **B.E2. Ý đã chốt hoặc đã loại**: không chuyển được.

**Quy tắc:** BR-21.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC14 - Phần B: Chuyển ý sang Đang bàn](../uml/img/act-uc14b.svg)

*Biểu đồ hoạt động UC14 - Phần B: Chuyển ý sang Đang bàn. Mã nguồn: [uc14b-discuss.puml](../uml/activity/uc14b-discuss.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC14 - Phần B: Chuyển ý sang Đang bàn](../uml/img/seq-uc14b.svg)

*Biểu đồ tuần tự UC14 - Phần B: Chuyển ý sang Đang bàn. Mã nguồn: [uc14b-discuss.puml](../uml/sequence/uc14b-discuss.puml)*

##### Phần C. Chốt hoặc loại ý

*Kích hoạt:* Bấm "Chốt" hoặc "Loại" trên thẻ, hoặc gõ `/decide #‹số› chốt|loại ‹lý do›` trong kênh  
*Tiền điều kiện:* Ý chưa ở Đã chốt hoặc Đã loại

**Luồng chính**

1. Thành viên bấm "Chốt" hoặc "Loại" trên thẻ.
2. Hộp thoại yêu cầu lý do; hộp thoại hiện lệnh `/decide` tương đương.
3. Thành viên nhập lý do và xác nhận.
4. Thẻ chuyển sang cột tương ứng; kênh có tin hệ thống ghi quyết định.

**Luồng thay thế**

- **C.A1. Dùng lệnh `/decide`** trong kênh với cùng thông tin.

**Ngoại lệ**

- **C.E1. Thiếu lý do**: không cho xác nhận.
- **C.E2. Ý đã chốt hoặc đã loại**: báo không đổi được nữa.
- **C.E3. Số thẻ không tồn tại, hoặc là ghi chú**: báo lỗi.
- **C.E4. Lệnh nằm trong tin không do người gõ** (ví dụ trong thẻ trích dẫn lời agent): không thực hiện.

**Quy tắc:** BR-20, BR-21, BR-23. Cột Đã loại luôn hiển thị, để nhóm và agent nhớ những gì đã bị gạt bỏ và vì sao. Qua MCP, harness đọc được bảng (FR-145); thêm ý hoặc ghi chú chỉ khi bật quyền ghi (FR-156); chốt, loại và chuyển sang Đang bàn không làm được qua MCP (BR-47).

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC14 - Phần C: Chốt hoặc loại ý](../uml/img/act-uc14c.svg)

*Biểu đồ hoạt động UC14 - Phần C: Chốt hoặc loại ý. Mã nguồn: [uc14c-decide.puml](../uml/activity/uc14c-decide.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC14 - Phần C: Chốt hoặc loại ý](../uml/img/seq-uc14c.svg)

*Biểu đồ tuần tự UC14 - Phần C: Chốt hoặc loại ý. Mã nguồn: [uc14c-decide.puml](../uml/sequence/uc14c-decide.puml)*

**Biểu đồ trạng thái** (vòng đời của thực thể chính trong ca này)

![Biểu đồ trạng thái: Ý trên bảng ý tưởng (BoardItem)](../uml/img/st-board-item.svg)

*Biểu đồ trạng thái: Ý trên bảng ý tưởng (BoardItem). Mã nguồn: [board-item.puml](../uml/state/board-item.puml)*

### 4.8. Tổng hợp

#### UC15. Tóm tắt kênh và bản tổng hợp

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Chủ workspace (tạo); Thành viên (xem, tải) |
| Tác nhân phụ | Nhà cung cấp AI (khi tóm tắt kênh) |
| Mục tiêu | Có bản tóm tắt các ý chính của kênh, và văn bản tổng kết các quyết định của nhóm |
| Tiền điều kiện | Là chủ workspace để tạo; tóm tắt kênh cần API key |
| Hậu điều kiện thành công | Bản tóm tắt hiện trong kênh dưới tên agent của chủ; bản tổng hợp mới nhất xem và tải được |
| Yêu cầu | FR-93 – FR-97 |

##### Phần A. Tóm tắt kênh (`/summarize`)

*Kích hoạt:* Chủ gõ `/summarize` trong kênh  
*Tiền điều kiện:* Là chủ; đã có API key

**Luồng chính**

1. Agent của chủ, bằng key của chủ, đọc đúng hai thứ: đề bài và các tin gần đây của chính kênh này.
2. Agent viết bản tóm tắt: các ý chính, ai đề xuất gì, điểm còn tranh luận; mỗi ý ghi rõ của ai ("[Khang] cho rằng…").
3. Bản tóm tắt hiện trong kênh dưới tên agent của chủ.

**Ngoại lệ**

- **A.E1. Người không phải chủ gõ lệnh**: hệ thống trả lời đây là quyền của chủ workspace.
- **A.E2. Chủ chưa có key**: hệ thống nhắc nhập key trước.
- **A.E3. Key lỗi**: tin báo lỗi dễ hiểu trong kênh.

**Quy tắc:** BR-24. Agent không đọc hội thoại riêng, highlight, tin của kênh hay workspace khác. Bản tóm tắt không tự vào ngữ cảnh agent của chủ; ai muốn agent đọc phần nào thì highlight phần đó (người nói "Bản tóm tắt kênh do ‹agent› viết (chưa lọc)").

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC15 - Phần A: Tóm tắt kênh (/summarize)](../uml/img/act-uc15a.svg)

*Biểu đồ hoạt động UC15 - Phần A: Tóm tắt kênh (/summarize). Mã nguồn: [uc15a-summarize.puml](../uml/activity/uc15a-summarize.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC15 - Phần A: Tóm tắt kênh (/summarize)](../uml/img/seq-uc15a.svg)

*Biểu đồ tuần tự UC15 - Phần A: Tóm tắt kênh (/summarize). Mã nguồn: [uc15a-summarize.puml](../uml/sequence/uc15a-summarize.puml)*

##### Phần B. Dựng và tải bản tổng hợp (`/brief`)

*Kích hoạt:* Chủ gõ `/brief` trong kênh, hoặc bấm "Dựng"/"Dựng lại" trên trang Bản tổng hợp  
*Tiền điều kiện:* Là chủ (để dựng)

**Luồng chính**

1. Hệ thống dựng bản tổng hợp từ bảng ý tưởng: đề bài; ý đã chốt kèm lý do và người chốt; ý đã loại kèm lý do; ý còn đang bàn kèm người nêu; ghi chú.
2. Trang Bản tổng hợp ghi thời điểm dựng, người dựng, số thành viên.
3. Mọi thành viên xem bản mới nhất, "Sao chép" hoặc "Tải Markdown".

**Luồng thay thế**

- **B.A1. Chưa có bản tổng hợp**: trang hiện trạng thái rỗng, hướng dẫn chủ bấm Dựng hoặc gõ `/brief`; thành viên thường thấy lời giải thích chủ là người dựng.

**Ngoại lệ**

- **B.E1. Người không phải chủ gõ `/brief`**: hệ thống trả lời đây là quyền của chủ workspace.

**Quy tắc:** BR-24. Qua MCP, harness không chạy được `/summarize` hay `/brief` (BR-47); bản tổng hợp mới nhất đọc được bằng thao tác "Bản tổng hợp" (FR-146).

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC15 - Phần B: Dựng và tải bản tổng hợp (/brief)](../uml/img/act-uc15b.svg)

*Biểu đồ hoạt động UC15 - Phần B: Dựng và tải bản tổng hợp (/brief). Mã nguồn: [uc15b-brief.puml](../uml/activity/uc15b-brief.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC15 - Phần B: Dựng và tải bản tổng hợp (/brief)](../uml/img/seq-uc15b.svg)

*Biểu đồ tuần tự UC15 - Phần B: Dựng và tải bản tổng hợp (/brief). Mã nguồn: [uc15b-brief.puml](../uml/sequence/uc15b-brief.puml)*

### 4.9. Thành viên và cài đặt

#### UC16. Thành viên và cài đặt workspace

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Thành viên (tên, vai, rời nhóm, nhận việc); Chủ workspace (đề bài, mã, kênh, xóa thành viên, giao việc, khóa bảng phân công) |
| Mục tiêu | Giữ danh tính rõ ràng trong nhóm cho cả người lẫn agent, và giữ thông tin workspace đúng |
| Tiền điều kiện | Là thành viên; một số thao tác yêu cầu là chủ |
| Hậu điều kiện thành công | Thay đổi có hiệu lực ngay ở mọi nơi trong workspace và trong ngữ cảnh agent từ câu hỏi tiếp theo |
| Yêu cầu | FR-98 – FR-106, FR-117 – FR-126, FR-159, FR-164 |

##### Phần A. Quản lý tên, vai và tư cách thành viên

*Kích hoạt:* Mở trang "Thành viên và agent", khung "Agent đang đọc", hoặc hộp nhắc đặt biệt danh  
*Tiền điều kiện:* Là thành viên

**Luồng chính (xem danh sách thành viên)**

1. Trang "Thành viên và agent" liệt kê mỗi người: ảnh đại diện màu, tên trong workspace, chủ hay thành viên, vai trong nhóm (hoặc "chưa ghi"), tài khoản gốc, agent đang dùng (mô hình, nhà cung cấp) hoặc "chưa nhập key".
2. Không ai thấy key của người khác.

**Luồng thay thế**

- **A.A1. Đặt biệt danh khi tên trùng**: khi vào workspace với tên tạm (UC11 A1), hệ thống hiện hộp nhắc đặt tên trong workspace; người dùng nhập biệt danh hoặc để sau.
- **A.A2. Sửa vai trong nhóm** (tối đa 40 ký tự) trong khung "Agent đang đọc" của một hội thoại chọn workspace đó.
- **A.A3. Đổi tên trong workspace**: menu "…" ở dòng của mình, chọn "Đổi tên trong workspace", nhập tên mới.
- **A.A4. Rời workspace**: thành viên (không phải chủ) chọn "Rời workspace" trong menu "…" và xác nhận.
- **A.A5. Xóa thành viên**: chủ chọn "Xóa khỏi workspace" ở dòng của một thành viên và xác nhận.

**Ngoại lệ**

- **A.E1. Tên mới trùng tên một thành viên, kể cả người đã rời**: không cho lưu.
- **A.E2. Chủ chọn rời workspace của chính mình**: không có lựa chọn này.

**Quy tắc:** BR-25. Mỗi người chỉ sửa được tên và vai của chính mình. Tên đã dùng được giữ chỗ mãi cho người đó; người đã rời hiện "‹tên› (đã rời)" ở mọi nơi.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC16 - Phần A: Quản lý tên, vai và tư cách thành viên](../uml/img/act-uc16a.svg)

*Biểu đồ hoạt động UC16 - Phần A: Quản lý tên, vai và tư cách thành viên. Mã nguồn: [uc16a-members.puml](../uml/activity/uc16a-members.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC16 - Phần A: Quản lý tên, vai và tư cách thành viên](../uml/img/seq-uc16a.svg)

*Biểu đồ tuần tự UC16 - Phần A: Quản lý tên, vai và tư cách thành viên. Mã nguồn: [uc16a-members.puml](../uml/sequence/uc16a-members.puml)*

##### Phần B. Cấu hình workspace chung

*Kích hoạt:* Mở trang "Thành viên và agent", hoặc nút "Tạo kênh" trên cột bên  
*Tiền điều kiện:* Là chủ

**Luồng chính (sửa đề bài)**

1. Chủ sửa đề bài trong mục "Đề bài" và bấm "Lưu đề bài".
2. Hệ thống báo đã lưu; agent của mọi thành viên đọc đề bài mới từ câu hỏi tiếp theo.

**Luồng thay thế**

- **B.A1. Đổi mã tham gia**: chủ bấm "Đổi mã"; mã cũ hết hiệu lực ngay. Mọi thành viên xem và "Chép mã" được.
- **B.A2. Tạo kênh**: chủ bấm "Tạo kênh", nhập tên (chữ thường không dấu, số, gạch ngang), hệ thống tạo và mở kênh mới.
- **B.A3. Đổi tên và chế độ hiển thị** của workspace.
- **B.A4. Đổi thứ tự kênh**: chủ kéo một kênh trên cột bên và thả vào chỗ mới; thứ tự mới áp dụng cho cả nhóm (FR-164).

**Ngoại lệ**

- **B.E1. Đề bài trống**: không cho lưu.
- **B.E2. Tên kênh không hợp lệ hoặc trùng**: báo lỗi.
- **B.E3. Thành viên không phải chủ**: thấy đề bài ở dạng chỉ đọc; không có nút đổi mã, tạo kênh, và không kéo đổi thứ tự kênh được.

**Quy tắc:** BR-17, BR-18.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC16 - Phần B: Cấu hình workspace chung](../uml/img/act-uc16b.svg)

*Biểu đồ hoạt động UC16 - Phần B: Cấu hình workspace chung. Mã nguồn: [uc16b-settings.puml](../uml/activity/uc16b-settings.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC16 - Phần B: Cấu hình workspace chung](../uml/img/seq-uc16b.svg)

*Biểu đồ tuần tự UC16 - Phần B: Cấu hình workspace chung. Mã nguồn: [uc16b-settings.puml](../uml/sequence/uc16b-settings.puml)*

##### Phần C. Bảng phân công

*Kích hoạt:* Mở trang "Bảng phân công" trên cột bên, hoặc gõ `/task` trong kênh  
*Tiền điều kiện:* Là thành viên workspace chung

**Luồng chính (chủ thêm việc trên trang)**

1. Chủ mở trang "Bảng phân công", gõ mô tả (tối đa 200 ký tự) vào ô ở cuối cây ("Thêm việc lớn, ví dụ: tìm ý tưởng đề tài") và thêm. (xem C.E5)
2. Hệ thống tạo việc ở cấp cao nhất, trạng thái "Cần làm", số việc tăng dần trong workspace. Việc mới luôn bắt đầu ở "Cần làm", kể cả khi đã giao cho ai (xem C.A2).
3. Kênh "chung" hiện tin hệ thống về việc mới: việc gì, thuộc việc nào, ai phụ trách, ai giao.
4. Từ câu hỏi tiếp theo, agent của mọi thành viên đọc các việc chưa xong, kèm người phụ trách, việc cha, hạn chót và việc đã quá hạn (FR-125).

Trang hiện cây việc: mỗi việc là một khung có "việc N", mô tả, người phụ trách (hoặc "Chưa có người phụ trách"), trạng thái và hạn chót nếu có; việc con nằm trong khung của việc cha, việc cha hiện "x/y việc con xong". Đầu trang ghi số việc đang làm, số việc xong và số việc của người đang xem.

**Luồng thay thế**

- **C.A1. Thêm việc con**: chủ bấm nút thêm việc con trên khung của một việc cấp 1 hoặc cấp 2 và gõ ngay trong khung đó. Tin hệ thống ghi việc cha, ví dụ "việc 5 (thuộc việc 1)".
- **C.A2. Giao việc**: chủ chọn người phụ trách là một thành viên bất kỳ, "Tôi (‹tên›)", hoặc "Chưa có người phụ trách", khi thêm việc hoặc sửa sau đó. Tin hệ thống ghi "‹chủ› đã giao việc N cho ‹tên›: …".
- **C.A3. Nhận việc**: thành viên bấm "Nhận việc" ở một việc chưa có người phụ trách và chưa xong; việc đứng tên người đó và chuyển sang "Đang làm". Kênh "chung" có tin hệ thống.
- **C.A4. Bỏ nhận**: người phụ trách bấm "Bỏ nhận" khi không làm được nữa; việc về "Cần làm" và chưa có người phụ trách.
- **C.A5. Chuyển cột**: người phụ trách chuyển việc của mình giữa "Cần làm", "Đang làm" và "Xong", kể cả khi bảng hoặc việc đang khóa. Chủ chuyển việc của bất kỳ ai khi bảng chưa khóa.
- **C.A6. Sửa hoặc giao lại**: chủ sửa mô tả, hoặc đổi người phụ trách (kể cả giao cho chính mình, hoặc để trống).
- **C.A7. Đặt hoặc bỏ hạn chót**: chủ đặt hoặc bỏ hạn chót của một việc (FR-159). Khi hạn đã qua mà việc chưa xong, kênh "chung" có đúng một tin hệ thống.
- **C.A8. Chủ xóa việc**: chủ chọn xóa và xác nhận "Xóa việc N?"; mọi việc con của nó bị xóa theo.
- **C.A9. Lệnh trong kênh**: chủ gõ `/task <mô tả>` để tạo việc cấp cao nhất ở "Cần làm", hoặc `/task @tên <mô tả>` để giao luôn cho người đó.
- **C.A10. Khóa từng việc**: chủ khóa một việc. Khi đó không ai nhận, bỏ nhận, giao lại, sửa, thêm việc con hay xóa việc đó, cho tới khi chủ mở khóa.
- **C.A11. Khóa và mở khóa cả bảng**: chủ bấm "Khóa bảng" hoặc "Mở khóa"; kênh "chung" hiện tin hệ thống. Khi khóa, trang hiện dải "Bảng đang khóa. Người phụ trách vẫn chuyển được việc của mình."
- **C.A12. Thành viên rời hoặc bị xóa** (A.A4, A.A5): các việc chưa xong của người đó thành chưa có người phụ trách, kể cả khi bảng hay việc đang khóa; việc đã xong giữ tên. Kênh "chung" hiện tin liệt kê các việc đó, ví dụ "Long đã rời workspace. Việc 3 và việc 5 hiện chưa có người phụ trách."

**Ngoại lệ**

- **C.E1. Bảng đang khóa**: thêm, sửa, xóa, giao lại, nhận và bỏ nhận đều bị từ chối, kể cả bằng `/task`; hệ thống báo "Bảng phân công đang khóa. Chủ workspace mở khóa thì mới thêm, sửa, giao hay nhận việc được." Chuyển cột của người phụ trách vẫn được (C.A5).
- **C.E2. Thành viên không phải chủ thêm việc hoặc giao việc**: từ chối. Gõ `/task` của thành viên, hệ thống nhắc "Chỉ chủ workspace thêm việc. Để nhận một việc đang chờ, mở Bảng phân công." Trên trang, thành viên không thấy nút thêm, sửa, xóa, khóa hay ô chọn người phụ trách; máy chủ vẫn kiểm quyền.
- **C.E3. Thêm việc con dưới việc cấp 3**: không có nút; máy chủ báo "Bảng phân công chỉ chia tối đa 3 cấp việc."
- **C.E4. Nhận việc đã có người phụ trách hoặc đã xong**: báo "Việc N đã có người phụ trách." hoặc "Việc N đã xong."
- **C.E5. Mô tả trống hoặc quá 200 ký tự**: báo "Mô tả việc đang trống." hoặc "Mô tả việc tối đa 200 ký tự."; không tạo.
- **C.E6. `/task` không kèm mô tả**: hệ thống trả lời cách dùng lệnh.
- **C.E7. Giao cho người không còn là thành viên**: báo "Người này không còn là thành viên của workspace."
- **C.E8. Hạn chót không sau thời điểm hiện tại**: không lưu; báo "Hạn chót phải sau thời điểm hiện tại."
- **C.E9. Xóa việc cha khi còn việc con đang khóa**: không xóa; báo "Việc N còn việc con đang khóa."

**Quy tắc:** BR-20, BR-35 – BR-39. Qua MCP, harness đọc được bảng phân công (FR-147); tạo việc hoặc đổi trạng thái việc qua MCP chỉ khi bật quyền ghi (FR-156); giao việc và khóa bảng không làm được qua MCP (BR-47).

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC16 - Phần C: Bảng phân công](../uml/img/act-uc16c.svg)

*Biểu đồ hoạt động UC16 - Phần C: Bảng phân công. Mã nguồn: [uc16c-task-board.puml](../uml/activity/uc16c-task-board.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC16 - Phần C: Bảng phân công](../uml/img/seq-uc16c.svg)

*Biểu đồ tuần tự UC16 - Phần C: Bảng phân công. Mã nguồn: [uc16c-task-board.puml](../uml/sequence/uc16c-task-board.puml)*

**Biểu đồ trạng thái** (vòng đời của thực thể chính trong ca này)

![Biểu đồ trạng thái: Thành viên workspace (Member)](../uml/img/st-member.svg)

*Biểu đồ trạng thái: Thành viên workspace (Member). Mã nguồn: [member.puml](../uml/state/member.puml)*

![Biểu đồ trạng thái: Việc trên bảng phân công (Task)](../uml/img/st-task.svg)

*Biểu đồ trạng thái: Việc trên bảng phân công (Task). Mã nguồn: [task.puml](../uml/state/task.puml)*

### 4.10. Kết nối

#### UC17. Tiếp tục làm việc khi mạng chập chờn

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Người dùng |
| Mục tiêu | Không mất công sức khi mất mạng |
| Tiền điều kiện | Đang dùng website |
| Kích hoạt | Trình duyệt mất kết nối Internet |
| Hậu điều kiện thành công | Khi có mạng lại, người dùng tiếp tục đúng chỗ, không mất chữ đang soạn hay phần trả lời đã nhận |
| Yêu cầu | FR-107 – FR-110 |

**Luồng chính**

1. Trên cùng màn hình hiện dải "Mất kết nối, đang thử kết nối lại".
2. Nút gửi tạm khóa, để người dùng không tưởng tin đã đi.
3. Chữ đang soạn (câu hỏi cho agent, tin trong kênh) được giữ trên trình duyệt.
4. Khi có mạng lại, website tự kết nối lại; dải báo biến mất; kênh hiện bù những tin đã lỡ.

**Luồng thay thế**

- **A1. Mất mạng khi agent đang trả lời**: phần đã viết được giữ lại trong hội thoại; người dùng bấm "Tạo lại" nếu muốn câu trả lời đầy đủ.
- **A2. Tải lại trang khi đang soạn**: chữ đang soạn hiện lại.

**Quy tắc:** Website không có chế độ ngoại tuyến (mục 2.4).

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC17: Tiếp tục làm việc khi mạng chập chờn](../uml/img/act-uc17.svg)

*Biểu đồ hoạt động UC17: Tiếp tục làm việc khi mạng chập chờn. Mã nguồn: [uc17-connection.puml](../uml/activity/uc17-connection.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC17: Tiếp tục làm việc khi mạng chập chờn](../uml/img/seq-uc17.svg)

*Biểu đồ tuần tự UC17: Tiếp tục làm việc khi mạng chập chờn. Mã nguồn: [uc17-connection.puml](../uml/sequence/uc17-connection.puml)*

**Biểu đồ trạng thái** (vòng đời của thực thể chính trong ca này)

![Biểu đồ trạng thái: Kết nối của trình duyệt](../uml/img/st-connection.svg)

*Biểu đồ trạng thái: Kết nối của trình duyệt. Mã nguồn: [connection.puml](../uml/state/connection.puml)*

---

### 4.11. Truy cập qua MCP

Ca này mở cửa thứ hai cho agent trong harness (Claude Code, Antigravity, Cursor, Codex, Copilot). Mô tả chi tiết và lý do nằm ở [flow.md](flow.md) mục 15. Mọi lời gọi chạy bằng token của người dùng và đi qua backend như khi dùng website. Đợt đầu chỉ đọc; thao tác ghi là tùy chọn, tắt mặc định (FR-156). Ở nhánh `dev` (07/12/2026), máy chủ MCP đã chạy với mười thao tác đọc, ba tài liệu đọc sẵn và ba câu hỏi mẫu; chưa có thao tác ghi nào, và website chỉ tạo token quyền đọc.

#### UC18. Quản lý token MCP

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Người dùng |
| Mục tiêu | Cho harness đăng nhập vào MCP mà không dùng phiên đăng nhập website và không dán mật khẩu |
| Tiền điều kiện | Đã đăng nhập. Không cần API key |
| Kích hoạt | Mở "Token truy cập" ngay dưới "Key và mô hình" ở thanh bên của workspace riêng; bấm "Thu hồi" trên một token |
| Hậu điều kiện thành công | Token mới dùng được ngay từ harness; token đã thu hồi bị từ chối ở lần gọi sau |
| Yêu cầu | FR-133 – FR-138, FR-168, FR-169 |

##### Phần A. Tạo token

**Luồng chính**

1. Người dùng nhập tên gợi nhớ (tối đa 60 ký tự, ví dụ "Claude Code trên laptop") vào ô "Tên token" và bấm "Tạo token". Dưới ô tên có dòng nhắc token chỉ có quyền đọc và không tự hết hạn. (xem A.E1, A.E2)
2. Hệ thống sinh token quyền đọc bắt đầu bằng "sgt_", lưu dạng băm, hiện đúng một lần kèm nút sao chép và lời nhắc không xem lại được. Người dùng bấm "Tôi đã cất token" để đóng khung này.
3. Người dùng đặt token vào biến môi trường của harness. Danh sách hiện token mới với tên, vài ký tự đầu, thời điểm tạo và "chưa dùng"; sau lần gọi đầu tiên dòng này đổi thành lần dùng gần nhất.

**Luồng thay thế**

- **A.A1. Làm mất token**: tạo token mới; token cũ vẫn dùng được cho đến khi thu hồi.
- **A.A2. Xem cách nối harness**: phần "Nối harness" trên cùng màn hiện địa chỉ máy chủ MCP và mẫu cấu hình `.mcp.json` cho Claude Code, mỗi thứ có nút sao chép, kèm lời nhắc để token trong biến môi trường thay vì dán thẳng vào tệp cấu hình (FR-168).

**Ngoại lệ**

- **A.E1. Tên trống**: không tạo; chỉ rõ ô tên.
- **A.E2. Không tạo được vì lỗi mạng hoặc máy chủ**: không hiện token nào; người dùng thử lại.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC18 - Phần A: Tạo token MCP](../uml/img/act-uc18a.svg)

*Biểu đồ hoạt động UC18 - Phần A: Tạo token MCP. Mã nguồn: [uc18a-create-token.puml](../uml/activity/uc18a-create-token.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC18 - Phần A: Tạo token MCP](../uml/img/seq-uc18a.svg)

*Biểu đồ tuần tự UC18 - Phần A: Tạo token MCP. Mã nguồn: [uc18a-create-token.puml](../uml/sequence/uc18a-create-token.puml)*

##### Phần B. Thu hồi token

**Luồng chính**

1. Người dùng bấm "Thu hồi" trên một token và xác nhận trong hộp thoại. (xem B.E1)
2. Token mất hiệu lực ngay. Dòng của nó vẫn ở lại danh sách với nhãn "Đã thu hồi" và thời điểm thu hồi, để người dùng nhớ mình đã cấp những gì. Thu hồi không đăng xuất người dùng khỏi website.

**Ngoại lệ**

- **B.E1. Token không phải của mình, hoặc đã không còn**: báo "không tìm thấy", như thể token không tồn tại.

**Quy tắc:** BR-42, BR-43. Danh sách token không bao giờ chứa token đầy đủ.

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC18 - Phần B: Thu hồi token MCP](../uml/img/act-uc18b.svg)

*Biểu đồ hoạt động UC18 - Phần B: Thu hồi token MCP. Mã nguồn: [uc18b-revoke-token.puml](../uml/activity/uc18b-revoke-token.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC18 - Phần B: Thu hồi token MCP](../uml/img/seq-uc18b.svg)

*Biểu đồ tuần tự UC18 - Phần B: Thu hồi token MCP. Mã nguồn: [uc18b-revoke-token.puml](../uml/sequence/uc18b-revoke-token.puml)*

#### UC19. Đọc dữ liệu nhóm qua MCP

| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân chính | Người dùng (qua agent trong harness) |
| Tác nhân phụ | Harness; MCP server của SpecGate |
| Mục tiêu | Hỏi agent trong harness về workspace của mình mà không rời harness, với quyền đúng như trên website |
| Tiền điều kiện | Có token MCP còn hiệu lực (UC18); là thành viên của workspace đang hỏi, hoặc là chủ hội thoại riêng đang hỏi |
| Kích hoạt | Người dùng hỏi trong harness; harness xin danh sách thao tác khi khởi động |
| Hậu điều kiện thành công | Kết quả trả cho harness đã được gọt và cắt, không chứa token, key hay mật khẩu; khi cờ ghi tắt thì không dữ liệu nào bị ghi |
| Yêu cầu | FR-139 – FR-158, FR-170 – FR-174 |

**Luồng chính**

1. Người dùng hỏi trong harness. Harness chọn thao tác, thường gọi "Danh sách workspace" trước để biết mã workspace. (xem E4)
2. Máy chủ MCP chuyển nguyên token của người dùng xuống backend. (xem E1)
3. Backend kiểm tra thành viên và quyền trên từng dữ liệu. (xem E2, E3)
4. Máy chủ MCP gọt kết quả: bỏ trường giao diện, cắt đoạn quá dài và đánh dấu, đóng khung nội dung do người viết, giữ người nói.
5. Harness trả lời người dùng. (xem E5)

**Luồng thay thế**

- **A1. Biết mình là ai và ở đâu**: "Tôi là ai" (tên, agent riêng đang dùng, 4 ký tự cuối của key), "Danh sách workspace", "Xem một workspace" (đề bài, thành viên kèm vai và agent, danh sách kênh).
- **A2. Đọc bảng và công việc**: "Bảng ý tưởng" (bốn cột hoặc một cột), "Bản tổng hợp" (cắt ở khoảng 8 000 ký tự), "Bảng phân công" (ba cột, hạn chót, việc đã quá hạn, bảng có đang khóa không; lọc theo trạng thái hoặc người phụ trách).
- **A3. Đọc tin trong kênh**: mặc định 50 tin, tối đa 200 tin mỗi lần; con trỏ `nextCursor` đọc tiếp tin mới hơn, `prevCursor` đọc lùi tin cũ hơn; mỗi tin ghi người nói (BR-45, FR-173).
- **A4. Đọc phần riêng**: "Ngữ cảnh một hội thoại" (khung "Agent đang đọc" của hội thoại của mình); "Liệt kê highlight" (highlight cho agent của mình, kèm người nói); "Yêu cầu tham gia" (của mình; chủ thấy thêm yêu cầu đang chờ duyệt, điểm mở 15).
- **A5. Câu hỏi mẫu và tài liệu đọc sẵn**: "Xem lại việc của tôi", "Tóm tắt kênh", "Phác thảo ý tưởng". Nếu harness hỗ trợ, bản tổng hợp (bản đầy đủ, không cắt, FR-174), bảng ý tưởng và bảng phân công gắn được vào ngữ cảnh khi người dùng cho phép.
- **A6. Ghi (tùy chọn, tắt mặc định)**: khi người vận hành bật cờ và token có quyền ghi, harness có thêm: gửi tin vào kênh dưới tên người dùng, thêm ý hoặc ghi chú, tạo việc, đổi trạng thái việc (Cần làm, Đang làm, Xong), hỏi agent riêng (trả một lần khi xong), và gửi câu trả lời đó vào kênh dưới dạng thẻ trích dẫn. Backend kiểm quyền từng thao tác (FR-156, FR-158).

**Ngoại lệ**

- **E1. Token thiếu, sai, hết hiệu lực hoặc đã thu hồi**: harness nhận lỗi chưa đăng nhập, kèm hướng dẫn tạo token mới (UC18). Chuỗi không bắt đầu bằng "sgt_" (ví dụ token phiên website) bị máy chủ MCP từ chối trước khi gọi backend (FR-171).
- **E2. Không phải thành viên workspace đang hỏi**: lỗi "chưa là thành viên", không trả kết quả rỗng.
- **E3. Hỏi hội thoại riêng của người khác**: lỗi "không tìm thấy".
- **E4. Thao tác ghi khi cờ tắt hoặc token không có quyền ghi**: không có công cụ tương ứng; harness chỉ thấy thao tác đọc (BR-46).
- **E5. Backend không phản hồi**: harness nhận lỗi rõ ràng, không nhận dữ liệu cũ mà không báo.
- **E6. Mã truyền vào sai dạng** (ví dụ `../me`): harness nhận lỗi `INVALID_ARGUMENT`, máy chủ MCP không gọi backend (FR-172).
- **E7. Dùng token để ghi hoặc để quản lý token, key**: gọi thẳng API bằng token chỉ đọc để ghi, hoặc bằng bất kỳ token nào tới phần quản lý token và API key, đều bị backend từ chối `TOKEN_SCOPE` (FR-170).

**Quy tắc:** BR-44 – BR-48. Harness đọc tin kênh không cần highlight; đây là ngoại lệ có chủ đích của BR-11 (BR-45).

**Biểu đồ hoạt động**

![Biểu đồ hoạt động UC19: Đọc dữ liệu nhóm qua MCP](../uml/img/act-uc19.svg)

*Biểu đồ hoạt động UC19: Đọc dữ liệu nhóm qua MCP. Mã nguồn: [uc19-mcp-read.puml](../uml/activity/uc19-mcp-read.puml)*

**Biểu đồ tuần tự**

![Biểu đồ tuần tự UC19: Đọc dữ liệu nhóm qua MCP](../uml/img/seq-uc19.svg)

*Biểu đồ tuần tự UC19: Đọc dữ liệu nhóm qua MCP. Mã nguồn: [uc19-mcp-read.puml](../uml/sequence/uc19-mcp-read.puml)*

---

## 5. Yêu cầu chức năng## 5. Yêu cầu chức năng

Mỗi yêu cầu kiểm được bằng ít nhất một ca kiểm thử. Mức: **M** = bắt buộc trong đợt này; **T** = bản tối thiểu trong đợt này; **S** = làm sau.

### 5.1. Tài khoản và Trang chủ (UC01–UC02)

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| FR-01 | Mọi trang trừ trang đăng nhập đều yêu cầu đăng nhập; chưa đăng nhập thì chuyển về trang đăng nhập và quay lại đúng trang định mở sau khi đăng nhập | M |
| FR-02 | Có ba cách đăng ký/đăng nhập: Google và GitHub qua trang chọn tài khoản của nhà cung cấp, và mã một lần gửi qua email (FR-111 – FR-115) | M |
| FR-03 | Lần đầu đăng ký, hệ thống tạo tài khoản và workspace riêng rồi đưa người dùng tới màn nhập key kèm lời chào | M |
| FR-04 | Danh tính đã đăng ký thì đăng nhập luôn và tới Trang chủ; không bao giờ tạo tài khoản trùng | M |
| FR-05 | Người dùng đăng xuất được từ menu tài khoản hoặc khung người dùng | M |
| FR-06 | Phiên được nhớ 30 ngày và tính lại từ đầu mỗi lần quay lại; hủy ở trang nhà cung cấp thì quay về trang đăng nhập, không tạo gì | M |
| FR-07 | Trang chủ chỉ gồm thanh workspace, hình minh họa, câu chào, menu tài khoản và vài nút đi vào chức năng chính; logo ở mọi trang dẫn về Trang chủ | M |
| FR-08 | Thanh bên hiện dấu báo tin chưa đọc, dấu báo được nhắc tên, và số yêu cầu đang chờ (với workspace mình làm chủ); tên kênh có chấm tin chưa đọc | M |
| FR-09 | Dấu báo tự cập nhật không cần tải lại và tự mất khi đã đọc hoặc đã xử lý | M |
| FR-111 | Trang đăng nhập có ô email nhận mã một lần khi máy chủ đã cấu hình gửi thư; chưa cấu hình thì ẩn ô này | M |
| FR-112 | Mã gồm 6 chữ số, dùng một lần, hết hạn sau 10 phút; gửi mã mới làm mã cũ hết hiệu lực; mã lưu ở dạng băm | M |
| FR-113 | Email đã có tài khoản thì đăng nhập; email mới thì hỏi tên hiển thị (tối đa 40 ký tự) rồi tạo tài khoản và workspace riêng | M |
| FR-114 | Gửi mã cách nhau ít nhất 60 giây và tối đa 5 mã mỗi giờ cho một email; sai 5 lần thì mã hết hiệu lực; mã sai và mã hết hạn báo cùng một câu; câu trả lời khi gửi mã không lộ email đã có tài khoản hay chưa | M |
| FR-115 | Trên màn giả lập nhà cung cấp (khi chưa cấu hình OAuth), tạo tài khoản mới bắt buộc xác thực email bằng mã: Google dùng chính email đăng nhập, GitHub nhập thêm email nhận mã | M |
| FR-166 | Trang đăng nhập giữ ít chữ: bên cạnh form là mascot vẽ bằng phấn, cùng nét và màu với nền bảng đen, mỗi lần nói một mẹo ngắn; mẹo đổi sau 6 giây, dừng khi trỏ chuột hoặc focus vào, chọn được mẹo bằng các chấm; nội dung nằm giữa chiều cao màn hình | T |

### 5.2. Workspace riêng (UC03–UC05)

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| FR-10 | Người dùng chọn nhà cung cấp (Anthropic hoặc kiểu OpenAI kèm địa chỉ API) và nhập API key | M |
| FR-11 | Hệ thống kiểm key ngay với nhà cung cấp; hợp lệ thì lưu và hiện danh sách mô hình để chọn | M |
| FR-12 | Key sai, hết tiền, hoặc không kết nối được thì báo bằng câu tiếng Việt dễ hiểu và không lưu key | M |
| FR-13 | Màn nhập key ghi rõ gói thuê bao không phải API key | M |
| FR-14 | Sau khi lưu chỉ hiện 4 ký tự cuối của key; đổi mô hình, đổi key (ẩn sau nút "Đổi key") và xóa key (có xác nhận) ở cùng màn hình | M |
| FR-116 | Ô địa chỉ API kiểu OpenAI gợi ý OpenAI, Google Gemini, OpenRouter, DeepSeek, Groq; danh sách mô hình chỉ giữ mô hình chat được | M |
| FR-165 | Màn nhập key tự nhận ra nhà cung cấp từ dạng key (OpenAI, Anthropic, Google AI Studio, OpenRouter, DeepSeek, Groq, xAI) và tự điền địa chỉ API; không nhận ra thì người dùng nhập địa chỉ ở phần tùy chỉnh, bỏ trống thì dùng OpenAI | M |
| FR-15 | Danh sách hội thoại mới nhất ở trên; tạo, mở hội thoại; tên tự lấy từ câu hỏi đầu | M |
| FR-16 | Mỗi lời gọi gửi kèm các lượt trước đó; hội thoại quá dài thì chỉ gửi các lượt gần nhất | M |
| FR-17 | Câu hỏi lưu trước khi agent trả lời; câu trả lời hiện dần và có định dạng Markdown | M |
| FR-18 | Có nút "Dừng" trong lúc trả lời; phần đã viết được giữ lại | M |
| FR-19 | Có nút "Chép" dưới câu trả lời và nút chép riêng cho từng khối code | M |
| FR-20 | Lỗi nhà cung cấp hiện ngay trong hội thoại thay cho câu trả lời; lượt lỗi không gửi lại cho agent | M |
| FR-21 | "Tạo lại" giữ câu trả lời cũ thành phiên bản, có nút chuyển phiên bản "‹ 1/2 ›" | M |
| FR-22 | Agent chỉ đọc phiên bản đang hiển thị; highlight của phiên bản cũ vẫn gắn đúng phiên bản đó | M |
| FR-23 | Đổi tên hội thoại; xóa hội thoại hỏi giữ hay xóa highlight riêng (mặc định giữ, ghi "hội thoại gốc đã bị xóa") | M |
| FR-24 | Bôi đen trong câu trả lời hoặc câu hỏi của mình thì hiện thanh chọn màu và ghi chú để lưu highlight riêng | M |
| FR-25 | Highlight riêng được tô màu ngay trong hội thoại | M |
| FR-26 | Highlight riêng lưu nguyên văn, người nói, tên mô hình lúc tạo, lượt gốc, và ngữ cảnh nhóm tại lúc agent viết | M |
| FR-27 | Danh sách Highlight riêng xếp theo thời gian, lọc theo màu, hội thoại, loại, đã gửi hay chưa, tìm theo chữ | M |
| FR-28 | Bấm một highlight mở lại đúng hội thoại, đúng chỗ | M |
| FR-29 | Sửa nội dung, màu, ghi chú; xóa từng mục; "Dọn dẹp" xóa nhiều mục theo màu, hội thoại hoặc đã gửi | M |
| FR-30 | Tối đa khoảng 200 highlight riêng mỗi người; gần đủ thì nhắc dọn bớt | M |
| FR-167 | Thanh chọn trong hội thoại có thêm "Gửi vào nhóm": tạo highlight tạm và mở ngay hộp thoại gửi (FR-42 – FR-46); gửi xong hoặc đóng hộp thoại thì highlight tạm bị bỏ | M |

### 5.3. Ngữ cảnh nhóm (UC06)

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| FR-31 | Mỗi hội thoại có ô "Ngữ cảnh nhóm" chọn tối đa một workspace chung mình là thành viên; đổi hoặc bỏ bất cứ lúc nào; hội thoại mới chọn được trước câu hỏi đầu | M |
| FR-32 | Hội thoại có ngữ cảnh nhóm có biểu tượng riêng trong danh sách | M |
| FR-33 | Mỗi câu hỏi gửi kèm: đề bài; thành viên (tên, chủ, vai, agent); ý đã chốt và đã loại kèm lý do và lời dặn không đề xuất lại; tin của mình; highlight cho agent của mình. Không gửi tin nào khác của người khác. Agent trong harness đọc khung này qua MCP (FR-149) | M |
| FR-34 | Ngữ cảnh được lấy mới ở mỗi câu hỏi | M |
| FR-35 | Tin của mình và highlight xếp chung một dòng thời gian, mỗi mục ghi giờ, kênh, người nói và tin đang trả lời | M |
| FR-36 | Khung "Agent đang đọc" hiện đúng nội dung FR-33; sửa được vai trong nhóm và bỏ được highlight ngay trong khung | M |
| FR-37 | Không còn là thành viên thì hội thoại vẫn còn nhưng agent không nhận thông tin nhóm | M |
| FR-38 | Gửi nguyên văn khoảng 50 tin gần nhất của mình; tin cũ hơn tạm không gửi và khung ghi rõ số tin đang bị bỏ | M |
| FR-39 | "Tóm tắt tin cũ" chỉ chạy khi người dùng bấm, sau khi cho biết số tin, số khối và số lần gọi agent | M |
| FR-40 | Tin cũ chia khối tại mốc giờ của từng highlight; khối dưới khoảng 5 tin giữ nguyên văn; mọi khối cần tóm tắt gửi trong một lần gọi; mỗi khối ghi khoảng thời gian | M |
| FR-41 | Bản tóm tắt tin cũ được lưu và gửi kèm thay cho tin cũ; lưu được vào Highlight riêng để chia sẻ; key lỗi thì giữ bản cũ | M |

### 5.4. Đưa kết quả vào kênh (UC07–UC08)

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| FR-42 | Từ danh sách Highlight riêng gửi được một hoặc nhiều mục vào một kênh, chọn workspace, kênh, viết thêm lời, sửa nội dung trước khi gửi | M |
| FR-43 | Hộp thoại hiện trước nhãn người nói theo ba mức: trọn câu, "(trích một phần)", "(‹tên› đã chỉnh)" | M |
| FR-44 | Tin trong kênh hiện dưới tên người gửi, mỗi highlight là một thẻ trích dẫn ghi người nói; thẻ có "…" ở chỗ cắt | M |
| FR-45 | Gửi lại vào đúng kênh đã gửi thì hệ thống nhắc và yêu cầu xác nhận | M |
| FR-46 | Gửi sang workspace khác với ngữ cảnh lúc agent viết thì hiện cảnh báo và yêu cầu xác nhận | M |
| FR-47 | Danh sách Highlight riêng ghi lại từng lần gửi (workspace, kênh, thời điểm) | M |
| FR-48 | Gõ `@` trong ô soạn có mục "Highlight của tôi" đứng đầu gợi ý | M |
| FR-49 | Bảng chọn highlight lọc được theo màu, tìm theo chữ, chèn được nhiều thẻ vào một tin, bỏ được thẻ trước khi gửi | M |
| FR-50 | "Tóm tắt cho nhóm" tạo bản tóm tắt theo khung bốn phần, mỗi ý ghi rõ của ai | T |
| FR-51 | Bản tóm tắt được lưu vào Highlight riêng, không gửi ngay | T |
| FR-52 | Đính kèm được tối đa 4 lượt hỏi đáp gốc vào bản tóm tắt | T |
| FR-53 | Trong kênh, bản tóm tắt là thẻ riêng ghi "Tóm tắt hội thoại của ‹tên›, do ‹agent› viết, chưa được lọc"; lượt gốc thu gọn trong thẻ | T |
| FR-162 | Thẻ trích dẫn trong kênh hiển thị Markdown của đoạn gốc, lấy lại từ lượt hỏi đáp gốc (danh sách, bảng có dòng tiêu đề, khối code kèm ngôn ngữ, chữ đậm, link); đoạn đã chỉnh chữ hoặc thẻ cũ hiện chữ thuần; các lượt gốc trong thẻ tóm tắt hội thoại cũng hiển thị Markdown | M |

### 5.5. Workspace chung và tham gia (UC09–UC11)

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| FR-54 | Tạo workspace với tên, đề bài, chế độ hiển thị; workspace mới có kênh "chung" và mã tham gia; người tạo là chủ | M |
| FR-55 | Tên, đề bài bắt buộc; tên không trùng workspace khác mình làm chủ; làm chủ tối đa khoảng 10 | M |
| FR-56 | Không cần API key để tạo workspace | M |
| FR-57 | Mã tham gia 7 ký tự chữ và số, không dùng ký tự dễ nhầm; mọi thành viên xem và chép được | M |
| FR-58 | Nhập mã chấp nhận chữ thường, dấu cách, gạch nối; mã sai hoặc đã đổi thì báo không hợp lệ | M |
| FR-59 | Nhập mã hợp lệ tạo yêu cầu và mở trang "Đang chờ duyệt"; được duyệt thì trang tự chuyển vào workspace | M |
| FR-60 | Workspace đang chờ duyệt hiện mờ trên thanh bên | M |
| FR-61 | Mỗi người tối đa một yêu cầu đang chờ cho mỗi workspace; người xin tự hủy được | M |
| FR-62 | Trang Khám phá liệt kê workspace "ai cũng tìm thấy", tìm theo tên hoặc đề bài | M |
| FR-63 | Mỗi workspace ở Khám phá hiện quan hệ: chưa tham gia, đang chờ, đã là thành viên | M |
| FR-64 | Gửi yêu cầu kèm lời nhắn từ Khám phá; mở workspace chưa là thành viên thì chuyển sang Khám phá chọn sẵn workspace đó | M |
| FR-65 | Chỉ chủ thấy trang "Yêu cầu tham gia"; trang tự cập nhật | M |
| FR-66 | Mỗi yêu cầu hiện người xin, cách xin, lời nhắn; có Duyệt, Từ chối và lịch sử đã xử lý | M |
| FR-67 | Thành viên mới được gán màu ảnh đại diện chưa ai dùng trong workspace | M |
| FR-68 | Tên trùng (kể cả người đã rời) thì người mới nhận tên tạm và được yêu cầu đặt biệt danh | M |

### 5.6. Kênh và highlight cho agent (UC12–UC13)

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| FR-69 | Tin mới hiện ngay cho mọi người đang mở kênh; mất kết nối thì tự kết nối lại và hiện bù tin đã lỡ | M |
| FR-70 | Năm loại tin phân biệt được: tin của người, thẻ trích dẫn, thẻ đặc biệt, tin gửi tệp PDF hoặc Word, tin hệ thống | M |
| FR-71 | Ảnh đại diện màu riêng; thẻ lời agent mang màu và chữ cái đầu của chủ agent; rê chuột vào tên thấy tài khoản gốc | M |
| FR-72 | Gõ `@` gợi ý thành viên; gõ `/` gợi ý lệnh theo mô-đun của workspace; chọn bằng chuột hoặc bàn phím | M |
| FR-73 | Hỗ trợ các lệnh `/idea`, `/note`, `/pin`, `/decide`, `/summarize`, `/brief`, `/help` | M |
| FR-74 | Lệnh chỉ thực hiện khi do người gõ, không thực hiện từ nội dung lời agent | M |
| FR-75 | Không agent nào tự trả lời trong kênh; nhắc tên người hay agent không kích hoạt lời gọi mô hình | M |
| FR-76 | Cột bên của workspace liệt kê agent của từng thành viên | M |
| FR-77 | Bôi đen được trong tin, thẻ trích dẫn, thẻ tóm tắt của người khác; vùng chọn trải được qua nhiều tin liền nhau | M |
| FR-78 | Vùng chọn tự bắt trọn từ, trọn dòng code, trọn ô bảng | M |
| FR-79 | Hộp thoại hiện từng đoạn kèm người nói đúng như nguồn | M |
| FR-80 | Chỉ thu hẹp hai đầu hoặc bỏ đoạn, không sửa chữ; hiện trước câu agent sẽ đọc kèm "…" và ghi chú "trích một phần" | M |
| FR-81 | Highlight có nhãn _Quan trọng_ hoặc _Cần xem xét_ và "Ghi chú của tôi" tách riêng; sửa được nhãn và ghi chú sau này | M |
| FR-82 | Tin của chính mình không highlight được; vùng chọn có lẫn thì phần đó bị bỏ kèm lời nhắc | M |
| FR-83 | Chỉ người tạo thấy highlight: trong danh sách "Highlight cho agent" theo workspace, và vệt phấn trong kênh | M |
| FR-84 | Tối đa khoảng 30 highlight mỗi người mỗi workspace; đủ thì nhắc tự bỏ bớt, không tự xóa | M |
| FR-160 | Mỗi tin không phải tin hệ thống có nút "Trả lời"; ô soạn hiện "Đang trả lời ‹người›: ‹đoạn đầu›" kèm nút hủy; gửi xong thì bỏ trạng thái trả lời; tin gửi đi hiện dòng "trả lời ‹người›: …" | M |
| FR-161 | Bấm dòng "trả lời …" của một tin thì kênh cuộn tới tin gốc và làm nổi tin đó trong chốc lát | T |
| FR-163 | Thành viên gửi tệp PDF hoặc Word vào kênh; tin ghi tên tệp và số ký tự đọc được; mọi thành viên mở xem chữ đã đọc, sao chép hoặc tải dạng Markdown | M |

### 5.7. Bảng ý tưởng và tổng hợp (UC14–UC15)

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| FR-85 | Bảng có bốn cột Đề xuất, Đang bàn, Đã chốt, Đã loại và một mục ghi chú; trạng thái phân biệt bằng cột và chữ, không bằng màu | M |
| FR-86 | Thêm ý bằng `/idea` hoặc nút trên trang Bảng; thêm ghi chú bằng `/note`; ý mới luôn ở cột Đề xuất | M |
| FR-87 | `/pin` ghim theo nội dung tin được trả lời, hỏi ghim phần nào khi tin có cả lời người lẫn thẻ, giữ người nói từng phần | M |
| FR-88 | Mỗi thẻ ghi số thứ tự, ai đưa lên (người hay agent của ai), thời điểm, tin và kênh nguồn | M |
| FR-89 | Chỉ chủ chuyển ý từ Đề xuất sang Đang bàn | M |
| FR-90 | Chốt hoặc loại bắt buộc lý do, qua nút trên thẻ hoặc `/decide`; hộp thoại hiện lệnh tương đương | M |
| FR-91 | Ghi người quyết định và thời điểm; kênh có tin hệ thống về quyết định | M |
| FR-92 | Ý đã chốt hoặc đã loại không quay lại cột khác; cột Đã loại luôn hiển thị | M |
| FR-93 | `/summarize` chỉ chủ dùng được; agent của chủ chỉ đọc đề bài và tin của chính kênh | M |
| FR-94 | Bản tóm tắt kênh hiện dưới tên agent của chủ, mỗi ý ghi của ai, ghi "chưa ai lọc" | M |
| FR-95 | Chủ chưa có key thì `/summarize` nhắc nhập key; bản tóm tắt không tự vào ngữ cảnh agent của chủ | M |
| FR-96 | `/brief` hoặc nút trên trang Bản tổng hợp (chỉ chủ) dựng bản tổng hợp từ bảng: đã chốt, đã loại kèm lý do, đang bàn, ghi chú | M |
| FR-97 | Mọi thành viên xem bản mới nhất, sao chép, tải dạng Markdown | M |

### 5.8. Thành viên, cài đặt và kết nối (UC16–UC17)

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| FR-98 | Mọi thành viên xem danh sách thành viên: màu, tên, quyền, vai, tài khoản gốc, agent hoặc "chưa nhập key"; không hiện key | M |
| FR-99 | Tên trong workspace duy nhất, kể cả so với người đã rời; mỗi người tự đổi tên của mình | M |
| FR-100 | Vai trong nhóm tối đa 40 ký tự, chỉ chủ của vai sửa được | M |
| FR-101 | Thành viên (không phải chủ) rời được workspace; chủ xóa được thành viên; cả hai có hộp xác nhận | M |
| FR-102 | Người đã rời hiện "‹tên› (đã rời)" ở mọi nơi; vào lại thì lấy lại tên cũ | M |
| FR-103 | Chủ sửa đề bài; thành viên khác thấy đề bài dạng chỉ đọc | M |
| FR-104 | Chủ đổi mã tham gia; mã cũ hết hiệu lực ngay | M |
| FR-105 | Chủ tạo kênh mới với tên hợp lệ, không trùng | M |
| FR-106 | Chủ đổi tên và chế độ hiển thị của workspace | M |
| FR-164 | Chủ kéo thả để đổi thứ tự kênh trên cột bên; thứ tự mới áp dụng cho mọi thành viên; thành viên không đổi được | M |
| FR-117 | Mỗi workspace chung có một bảng phân công; mỗi việc có số riêng ghi "việc N", mô tả tối đa 200 ký tự, người phụ trách hoặc "chưa có người phụ trách", và một trong ba trạng thái Cần làm, Đang làm, Xong | M |
| FR-118 | Việc xếp thành cây tối đa 3 cấp; việc con nằm trong khung việc cha; việc cha hiện số việc con đã xong trên tổng số; mở và thu gọn được; bảng không có mức ưu tiên | M |
| FR-119 | Thành viên không thêm việc; thành viên chỉ nhận việc chưa có người phụ trách (việc chuyển sang Đang làm) và bỏ nhận việc của mình (việc về Cần làm); việc đã xong không nhận hay bỏ nhận được | M |
| FR-120 | Chủ thêm, sửa, giao, giao lại và xóa việc; chủ giao được cho bất kỳ thành viên nào, kể cả chính mình, hoặc để trống; xóa một việc xóa luôn việc con, có hộp xác nhận | M |
| FR-121 | Người phụ trách chuyển việc của mình giữa ba cột; chủ chuyển việc của bất kỳ ai khi bảng chưa khóa; khi khóa từng việc hay khóa cả bảng, người phụ trách vẫn chuyển cột được | M |
| FR-122 | `/task <mô tả>` chỉ chủ dùng được, tạo việc cấp cao nhất ở Cần làm; `/task @tên <mô tả>` giao luôn; thành viên gõ `/task` thì hệ thống nhắc chỉ chủ thêm việc và chỉ đường tới trang Bảng phân công; mỗi việc mới có tin hệ thống ghi việc gì, thuộc việc nào, ai phụ trách, ai giao | M |
| FR-123 | Chủ khóa và mở khóa từng việc hoặc cả bảng. Khóa từng việc chặn nhận, bỏ nhận, giao lại, sửa, thêm việc con và xóa việc đó. Khóa cả bảng chặn thêm, sửa, xóa, giao lại, nhận và bỏ nhận, kể cả bằng `/task`. Mỗi lần khóa hoặc mở có tin hệ thống ở kênh "chung" | M |
| FR-124 | Thành viên rời hoặc bị xóa thì các việc chưa xong của họ thành chưa có người phụ trách, kể cả khi bảng hay việc đang khóa; việc đã xong giữ tên; kênh "chung" có tin liệt kê các việc đó | M |
| FR-125 | Agent của mọi thành viên nhận các việc chưa xong, mỗi việc kèm người phụ trách, việc cha nếu có, hạn chót nếu có và việc đã quá hạn; việc đã xong không gửi | M |
| FR-126 | Khung "Agent đang đọc" hiện mục Bảng phân công đúng như phần agent nhận | M |
| FR-159 | Chủ đặt hoặc bỏ hạn chót của một việc; hạn chót phải sau thời điểm hiện tại; khi hạn đã qua mà việc chưa xong, kênh "chung" có đúng một tin hệ thống; đổi sang hạn mới thì báo lại khi hạn mới qua; trang Bảng phân công đánh dấu việc sắp tới hạn và việc quá hạn | M |
| FR-107 | Mất kết nối thì hiện dải báo và khóa nút gửi | M |
| FR-108 | Chữ đang soạn được giữ trên trình duyệt qua mất mạng và tải lại trang | M |
| FR-109 | Tự kết nối lại khi có mạng; kênh hiện bù tin đã lỡ | M |
| FR-110 | Phần câu trả lời đã nhận được giữ khi mất mạng | M |
| FR-127 | Người dùng đính kèm file PDF hoặc Word (.docx) vào hội thoại riêng, kể cả trước câu hỏi đầu; file sai loại, hỏng, có mật khẩu hoặc không có chữ bị từ chối kèm thông báo ngắn | M |
| FR-128 | Chỉ chữ của file, ở dạng Markdown, được lưu; file gốc không lưu | M |
| FR-129 | Mọi câu hỏi sau đó gửi kèm chữ của các file đính kèm; file dài hơn giới hạn chỉ gửi phần đầu và agent được báo phần bị cắt | M |
| FR-130 | File đính kèm hiện trên ô soạn với tên, dung lượng và phần bị cắt; người dùng bỏ file bất kỳ lúc nào; xóa hội thoại xóa luôn file | M |
| FR-131 | System prompt chia khối theo độ ổn định: chỉ dẫn và trạng thái nhóm, rồi file đính kèm, rồi dòng thời gian; với Anthropic, mỗi khối và cuối hội thoại được đánh dấu cache để phần đầu lặp lại tính giá cache | M |
| FR-132 | Mỗi câu trả lời lưu số token vào, số token đọc từ cache và số token ra do nhà cung cấp báo; số này hiện cạnh câu trả lời | S |

### 5.9. Truy cập qua MCP (UC18–UC19)

| Mã | Yêu cầu | Mức |
| --- | --- | --- |
| FR-133 | Màn "Token truy cập" nằm cạnh "Key và mô hình"; người dùng tạo token bằng một tên gợi nhớ tối đa 60 ký tự | M |
| FR-134 | Token bắt đầu bằng "sgt_" và chỉ hiện đúng một lần sau khi tạo, kèm nút "Sao chép" và lời nhắc không xem lại được | M |
| FR-135 | Danh sách token chỉ hiện tên, vài ký tự đầu, ngày tạo và lần dùng gần nhất ("chưa dùng" nếu chưa gọi lần nào); token đã thu hồi vẫn hiện với nhãn "Đã thu hồi" và thời điểm thu hồi; không bao giờ hiện token đầy đủ | M |
| FR-136 | Thu hồi có hộp xác nhận; token mất hiệu lực ngay và lần gọi sau bị từ chối; token không tự hết hạn | M |
| FR-137 | Thu hồi token không phải của mình hoặc không tồn tại đều báo như nhau: "không tìm thấy" | M |
| FR-138 | Harness nối bằng địa chỉ server và token đặt trong biến môi trường; README có cấu hình mẫu cho Claude Code, Antigravity, Cursor, Copilot và Codex | M |
| FR-139 | Mỗi lời gọi, máy chủ MCP chuyển nguyên token của người gọi xuống backend; không có token dùng chung và không giữ phiên | M |
| FR-140 | Backend quyết quyền ở mọi thao tác, đọc và ghi; máy chủ MCP không tự quyết quyền | M |
| FR-141 | Lỗi đăng nhập (thiếu, sai, hết hiệu lực, đã thu hồi) báo "chưa đăng nhập" kèm hướng dẫn tạo token mới; không phải thành viên báo "chưa là thành viên"; hội thoại của người khác báo "không tìm thấy" | M |
| FR-142 | Thao tác "Tôi là ai" trả tên, agent riêng đang dùng và 4 ký tự cuối của key; chưa có key thì báo để nhắc nhập | M |
| FR-143 | Thao tác "Danh sách workspace" trả các workspace là thành viên, kèm đề bài rút gọn, vai trò, số tin chưa đọc, số lần được nhắc tên và số yêu cầu đang chờ (nếu là chủ) | M |
| FR-144 | Thao tác "Xem một workspace" trả đề bài, thành viên (tên, vai, chủ hay thành viên, agent đang dùng) và danh sách kênh | M |
| FR-145 | Thao tác "Bảng ý tưởng" trả bốn cột hoặc một cột theo yêu cầu; mỗi thẻ ghi số, nội dung, người đưa lên và, với ý đã chốt hoặc đã loại, lý do | M |
| FR-146 | Thao tác "Bản tổng hợp" trả bản mới nhất, cắt ở khoảng 8 000 ký tự, cho biết đã cắt và độ dài đầy đủ | M |
| FR-147 | Thao tác "Bảng phân công" trả các việc ở ba cột, người phụ trách, hạn chót, việc đã quá hạn, và cho biết bảng có đang khóa không; lọc được theo trạng thái hoặc người phụ trách | M |
| FR-148 | Thao tác "Tin trong kênh" trả mặc định 50 tin, tối đa 200 tin mỗi lần, có con trỏ để đọc tiếp; mỗi tin ghi người nói | M |
| FR-149 | Thao tác "Ngữ cảnh một hội thoại" trả đúng khung "Agent đang đọc" của một hội thoại của chính người dùng | M |
| FR-150 | Thao tác "Liệt kê highlight" trả highlight cho agent của chính người dùng, mỗi đoạn kèm người nói; lọc được theo workspace | M |
| FR-151 | Thao tác "Yêu cầu tham gia" trả yêu cầu của mình; chủ workspace thấy thêm yêu cầu đang chờ duyệt (điểm mở 15) | T |
| FR-152 | Kết quả là danh sách thì chia lượt; mỗi kết quả có trần khoảng 20 000 ký tự; kết quả bị cắt có đánh dấu | M |
| FR-153 | Nội dung do người dùng viết (tin, ý, việc, nội dung highlight) khi trả về được đóng khung ghi rõ là dữ liệu, không phải lệnh | M |
| FR-154 | Harness hỗ trợ tài liệu đọc sẵn có thể gắn bản tổng hợp, bảng ý tưởng và bảng phân công vào ngữ cảnh khi người dùng cho phép; harness không hỗ trợ thì dùng thao tác | T |
| FR-155 | Có ba câu hỏi mẫu: "Xem lại việc của tôi" (việc sắp tới hạn, đã quá hạn, hoặc "Đang làm" quá ba ngày), "Tóm tắt kênh" (ghi rõ ai nói gì, lấy highlight làm trọng tâm), "Phác thảo ý tưởng" | T |
| FR-156 | Thao tác ghi là tùy chọn, tắt mặc định: gửi tin vào kênh dưới tên người dùng, thêm ý hoặc ghi chú, tạo việc, đổi trạng thái việc sang Cần làm, Đang làm hoặc Xong, hỏi agent riêng (trả một lần khi xong), gửi câu trả lời đó vào kênh dưới dạng thẻ trích dẫn; chỉ có khi bật cờ cấu hình và token có quyền ghi | S |
| FR-157 | Không có qua MCP, kể cả khi bật ghi, các việc liệt kê ở BR-47 | M |
| FR-158 | Khi bật ghi, mỗi thao tác ghi được backend kiểm quyền như trên website; việc ghi được ghi nhận là do người dùng làm | S |
| FR-168 | Màn "Token truy cập" có phần "Nối harness": địa chỉ máy chủ MCP và mẫu cấu hình `.mcp.json` cho Claude Code, mỗi thứ có nút sao chép, kèm lời nhắc để token trong biến môi trường | M |
| FR-169 | Token tạo trên website chỉ có quyền đọc; ô tạo token ghi rõ điều đó và việc token không tự hết hạn | M |
| FR-170 | Backend từ chối `TOKEN_SCOPE` (403) khi token "sgt_" không có quyền ghi được dùng cho thao tác không phải đọc, và luôn từ chối khi bất kỳ token "sgt_" nào gọi tới phần quản lý token hoặc API key | M |
| FR-171 | Máy chủ MCP chỉ nhận token bắt đầu bằng "sgt_"; thiếu token hoặc token khác dạng (kể cả token phiên website) bị từ chối "chưa đăng nhập" trước khi gọi backend | M |
| FR-172 | Mã workspace, kênh, hội thoại do harness truyền vào phải dài 1 – 64 ký tự và chỉ gồm chữ, số, `_`, `-`; sai dạng thì trả `INVALID_ARGUMENT` và không gọi backend | M |
| FR-173 | Thao tác "Tin trong kênh" trả cả `nextCursor` (đọc tiếp tin mới hơn) và `prevCursor` (đọc lùi tin cũ hơn); truyền cùng lúc hai hướng thì báo lỗi | M |
| FR-174 | Tài liệu đọc sẵn "Bản tổng hợp" trả bản đầy đủ, không cắt ở 8 000 ký tự như thao tác "Bản tổng hợp" | T |

---

## 6. Quy tắc nghiệp vụ

| Mã | Quy tắc |
| --- | --- |
| BR-01 | Tài khoản chỉ tạo bằng Google, GitHub hoặc email đã xác thực bằng mã; mỗi danh tính (một tài khoản Google, một tài khoản GitHub, một địa chỉ email) ứng với đúng một tài khoản SpecGate, ba loại danh tính không tự gộp với nhau |
| BR-02 | Không có chế độ khách; không có đường dẫn cho người chưa là thành viên vào thẳng workspace chung |
| BR-03 | Trang chủ giữ gọn; thông báo nằm ở thanh bên, không nằm ở Trang chủ |
| BR-04 | Mỗi người một key và một agent; agent ở workspace riêng và agent mang tên người đó trong kênh là một |
| BR-05 | Key lưu mã hóa, chỉ hiện 4 ký tự cuối, không ai xem lại được key đầy đủ, kể cả chủ key; không ai thấy key của người khác |
| BR-06 | Mọi lời gọi mô hình chạy bằng key của chủ agent và tính tiền vào key đó |
| BR-07 | Chỉ chủ hội thoại mở được hội thoại; đoán đường dẫn của người khác chỉ nhận "không tìm thấy" |
| BR-08 | Highlight riêng chỉ người tạo thấy, không tự vào kênh hay ngữ cảnh agent; màu không đi theo khi gửi |
| BR-09 | Highlight riêng chỉ bị xóa khi chính người dùng xóa; giữ nguyên khi đổi key, đổi mô hình, tạo lại câu trả lời |
| BR-10 | Mỗi hội thoại lấy ngữ cảnh từ tối đa một workspace tại một thời điểm; ngữ cảnh lấy mới ở mỗi câu hỏi |
| BR-11 | Agent chỉ đọc tin của người khác qua highlight cho agent của chủ nó; việc được nhắc tên không làm tin lọt vào ngữ cảnh |
| BR-12 | Mọi đoạn trích ghi đúng mức trung thực: trọn câu giữ nhãn gốc; cắt giữa câu có "…" và "trích một phần"; xóa hoặc sửa chữ ở giữa ghi "(‹tên› đã chỉnh)" |
| BR-13 | Thẻ trong kênh, highlight và thẻ trên bảng là bản chụp; sửa hay xóa nguồn sau đó không làm đổi bản chụp |
| BR-14 | Bản tóm tắt kênh (`/summarize`) không tính là tin của chủ và không tự vào ngữ cảnh agent của bất kỳ ai |
| BR-15 | Lưu lại, xem lại, rồi mới gửi: mọi thứ vào kênh từ workspace riêng phải đi qua hộp thoại gửi, nơi người dùng xem nội dung và nhãn người nói, từ danh sách Highlight riêng hoặc bằng "Gửi vào nhóm" ngay trên đoạn bôi đen (highlight tạm, không giữ lại); chỉ chủ agent gửi được lời agent của mình; tin giữ tên mô hình lúc gửi |
| BR-16 | Không gửi nguyên văn cả hội thoại riêng vào kênh và không xuất hội thoại riêng ra tệp |
| BR-17 | Workspace chung không có agent của riêng nó và không có agent trọng tài tự động |
| BR-18 | Cả hai đường vào workspace (mã, Khám phá) đều chờ chủ duyệt; đổi mã làm mã cũ hết hiệu lực ngay |
| BR-19 | Không agent nào tự trả lời trong kênh, không agent nào gọi agent khác |
| BR-20 | Lệnh chỉ thực hiện khi do người gõ; agent không thể tự chốt, tự loại hay tự đưa ý lên bảng |
| BR-21 | Chỉ chủ chuyển ý sang Đang bàn. Chốt và loại hiện do mọi thành viên làm được, miễn ghi tên và lý do (điểm mở 9.3) |
| BR-22 | Highlight cho agent: không sửa chữ của người khác; mỗi đoạn giữ người nói và tin gốc riêng; chưa phải quyết định của nhóm; không tự lên bảng |
| BR-23 | Chốt và loại bắt buộc lý do, chỉ con người làm, không quay ngược |
| BR-24 | `/summarize` và `/brief` là quyền của chủ workspace; `/summarize` chỉ đọc đề bài và tin của chính kênh |
| BR-25 | Tên trong workspace duy nhất và được giữ chỗ mãi cho người đã dùng; người đã rời hiện "(đã rời)"; mỗi tin, thẻ, highlight gắn với thành viên chứ không chỉ chuỗi tên |
| BR-26 | Phiên đăng nhập nhớ 30 ngày, tính lại từ đầu mỗi lần quay lại |
| BR-27 | Mã tham gia 7 ký tự chữ in hoa và số, không dùng ký tự dễ nhầm (O, 0, I, L, 1); chữ thường, dấu cách, gạch nối được chuẩn hóa trước khi so |
| BR-28 | Giới hạn: khoảng 200 highlight riêng mỗi người, khoảng 30 highlight cho agent mỗi workspace, làm chủ khoảng 10 workspace; chạm giới hạn thì nhắc tự dọn, không tự xóa |
| BR-29 | Ngữ cảnh gửi nguyên văn khoảng 50 tin gần nhất; tóm tắt tin cũ chia khối tại mốc highlight, khối dưới khoảng 5 tin giữ nguyên văn, một lần gọi agent, tối đa khoảng 31 khối |
| BR-30 | Tên agent là "‹mô hình› của ‹tên trong workspace›"; tin cũ giữ tên mô hình lúc gửi |
| BR-31 | Đoạn lấy từ bản tóm tắt có người nói "Bản tóm tắt (kênh) do ‹agent› viết (chưa lọc)"; đoạn từ lượt gốc đính kèm giữ người nói của lượt đó |
| BR-32 | Vai và tên trong workspace tối đa 40 ký tự, mỗi người chỉ sửa của mình; màu ảnh đại diện không trùng trong workspace |
| BR-33 | Bản tóm tắt hội thoại đính kèm tối đa 4 lượt gốc |
| BR-34 | Mã đăng nhập gửi qua email gồm 6 chữ số, dùng một lần, hết hạn sau 10 phút, lưu ở dạng băm; mã mới làm mã cũ hết hiệu lực; gửi cách nhau ít nhất 60 giây, tối đa 5 mã mỗi giờ cho một email; sai 5 lần thì mã hết hiệu lực |
| BR-35 | Bảng phân công do con người viết và giao; agent không tự tạo, tự nhận hay tự đổi trạng thái việc; `/task` trong lời agent không chạy; số việc tách khỏi số ý và luôn ghi "việc N" |
| BR-36 | Chủ thêm, giao, giao lại, sửa, đặt hạn chót và xóa mọi việc, kể cả việc cho chính mình. Thành viên không thêm việc; chỉ tự nhận việc chưa có người phụ trách và bỏ nhận việc của mình. Chỉ người phụ trách đổi cột việc của mình; chủ đổi cột việc của người khác khi bảng chưa khóa |
| BR-37 | Cây việc tối đa 3 cấp; xóa một việc thì xóa luôn mọi việc con, trừ khi có việc con đang khóa; mô tả mỗi việc tối đa 200 ký tự; hạn chót chỉ chủ đặt và phải sau thời điểm hiện tại |
| BR-38 | Khóa từng việc chặn nhận, bỏ nhận, giao lại, sửa, thêm việc con và xóa việc đó. Khóa cả bảng chặn thêm, sửa, xóa, giao lại, nhận và bỏ nhận, kể cả bằng `/task`. Cả hai mức không chặn người phụ trách đổi cột việc của mình. Khi thành viên rời hoặc bị xóa, hệ thống vẫn gỡ họ khỏi các việc chưa xong và báo ở kênh "chung" |
| BR-39 | Agent của mọi thành viên chỉ nhận các việc chưa xong, mỗi việc kèm người phụ trách, việc cha, hạn chót nếu có và việc đã quá hạn; việc đã xong không gửi |
| BR-40 | Chỉ nhận .pdf và .docx (không nhận .doc, không đọc chữ trong ảnh scan); mỗi file tối đa 10 MB; mỗi hội thoại tối đa 5 file; mỗi file gửi cho agent tối đa 60 000 ký tự |
| BR-41 | Thông báo tối đa hai câu: chuyện gì xảy ra và người dùng làm gì tiếp; phần giải thích cách hệ thống hoạt động không đặt trong thông báo |
| BR-42 | Token MCP là thông tin đăng nhập của đúng người tạo; quyền là quyền của người đó trên website, backend quyết mỗi lần gọi; không có token dùng chung |
| BR-43 | Token hiện đúng một lần, chỉ lưu dạng băm; không tự hết hạn; thu hồi có hiệu lực ngay; mỗi người chỉ thu hồi được token của mình; token tách khỏi phiên đăng nhập trình duyệt |
| BR-44 | Agent trong harness không phải agent riêng: không có tên trong nhóm, không hiện trong cột agent, không nhận các lời dặn SpecGate viết cho agent riêng; máy chủ MCP chỉ cung cấp người nói và lý do loại ý |
| BR-45 | Agent trong harness đọc được mọi thứ người dùng xem được trên website, kể cả toàn bộ tin trong kênh, không cần highlight; đây là ngoại lệ có chủ đích của BR-11 và dữ liệu đó đi tới nhà cung cấp của harness người dùng chọn |
| BR-46 | Đợt đầu chỉ đọc; thao tác ghi chỉ có khi người vận hành bật cờ cấu hình và token có quyền ghi; backend kiểm quyền ghi ở từng thao tác, không chỉ lúc nhận token |
| BR-47 | Không thao tác nào qua MCP, kể cả khi bật ghi, làm được: đặt, xem hay xóa key; chốt, loại, hay chuyển ý sang Đang bàn; xóa thành viên hay tự rời; duyệt yêu cầu; đổi mã; sửa đề bài; khóa bảng hay khóa việc; giao việc; xóa hội thoại; theo dõi kênh theo thời gian thực. Tin gửi qua MCP bắt đầu bằng "/" bị từ chối |
| BR-48 | Kết quả MCP có trần: tin kênh mặc định 50, tối đa 200 mỗi lần, đọc tiếp từ chỗ dừng; bản tổng hợp cắt ở khoảng 8 000 ký tự; mỗi kết quả khoảng 20 000 ký tự; phần bị cắt được đánh dấu; nội dung người viết được đóng khung như dữ liệu |

Chi tiết loại, nguồn và truy vết của từng quy tắc: [business-rules.md](business-rules.md).

---

## 7. Yêu cầu phi chức năng

| Mã | Loại | Yêu cầu |
| --- | --- | --- |
| NFR-01 | Bảo mật | API key mã hóa khi lưu, chỉ ghi không đọc lại; không xuất hiện trong log, phản hồi API hay tab Network của trình duyệt |
| NFR-02 | Bảo mật | Mọi lời gọi mô hình đi qua máy chủ SpecGate |
| NFR-03 | Bảo mật | Đăng nhập dùng OAuth của Google/GitHub với tham số `state` chống giả mạo, hoặc mã email lưu dạng băm HMAC, có giới hạn gửi và giới hạn số lần nhập sai; phiên lưu trong cookie httpOnly; thư chứa mã không bao giờ ghi vào log |
| NFR-04 | Phân quyền | Mỗi thao tác kiểm quyền ở máy chủ (thành viên, chủ workspace, chủ hội thoại, chủ highlight), không dựa vào việc ẩn nút |
| NFR-05 | Riêng tư | Hội thoại, highlight riêng, highlight cho agent chỉ chủ của chúng đọc được, kể cả qua API |
| NFR-06 | Hiệu năng | Tin mới tới các thành viên khác trong dưới 2 giây |
| NFR-07 | Hiệu năng | Câu trả lời bắt đầu hiện ngay khi nhà cung cấp trả chữ đầu tiên |
| NFR-08 | Chi phí | Ngữ cảnh nhóm có giới hạn (mục 2.6); không lời gọi mô hình nào chạy mà người dùng chưa bấm |
| NFR-09 | Dễ dùng | Lỗi nhà cung cấp (key sai, hết tiền, quá giới hạn, mất kết nối) hiện thành câu tiếng Việt dễ hiểu |
| NFR-10 | Dễ dùng | Mỗi màn có trạng thái đang tải, rỗng và lỗi |
| NFR-11 | Dễ dùng | Thao tác xóa và rời đều có hộp xác nhận trong ứng dụng, không dùng hộp thoại mặc định của trình duyệt |
| NFR-12 | Truy cập | Thao tác chính dùng được bằng bàn phím; độ tương phản chữ đạt WCAG AA |
| NFR-13 | Tương thích | Dùng được trên trình duyệt desktop phổ biến bản mới; bố cục co giãn theo độ rộng, cột bên thành ngăn kéo khi màn hình hẹp |
| NFR-14 | Quốc tế hóa | Mọi chữ hiển thị nằm trong tệp ngôn ngữ (tiếng Việt mặc định, có tiếng Anh) |
| NFR-15 | Kết nối | Cần Internet; xử lý mất kết nối theo UC17 |
| NFR-16 | API | API có phiên bản trong đường dẫn (`/api/v1`); lỗi trả về dạng `{ "error": { "code", "message", "details" } }` |
| NFR-17 | Chi phí | Phần prompt ít đổi đứng trước để nhà cung cấp dùng lại prompt cache; số token mỗi câu trả lời được lưu để đo chi phí |
| NFR-18 | Bảo mật | MCP server không giữ token dùng chung, không giữ phiên, không lưu đệm kết quả của người này để trả cho người khác; chạy nhiều bản song song được |
| NFR-19 | Bảo mật | Token, key đầy đủ và mật khẩu không xuất hiện trong log, kết quả trả về hay câu báo lỗi; có kiểm thử xác nhận |
| NFR-20 | Bảo mật | Token MCP tách khỏi cookie phiên website; harness không bao giờ gửi cookie phiên; token trong cơ sở dữ liệu chỉ ở dạng băm |
| NFR-21 | Hiệu năng | Thao tác MCP chạy trong dịch vụ riêng, không làm chậm website; `last_used_at` của token chỉ cập nhật tối đa một lần mỗi 60 giây |
| NFR-22 | Tương thích | Nối được từ ít nhất hai harness khác nhau; danh sách thao tác trong README khớp đúng với mã và có kiểm thử đếm tự động |
| NFR-23 | Triển khai | Trên máy chủ thật, proxy chuyển `/mcp` không qua basic auth và truyền dữ liệu ngay; server nhận đúng tên miền công khai, không chuyển hướng sai giao thức |
| NFR-24 | Triển khai | MCP server có đường `/health` không cần token để kiểm còn sống; chỉ nhận yêu cầu gửi tới tên máy trong danh sách cho phép (sai thì 421); harness chạy trong trình duyệt chỉ gọi được từ các origin đã khai, không kèm cookie |

---

## 8. Ngoài phạm vi và việc làm sau

### 8.1. Không làm

- Quản trị hệ thống và mọi chức năng của quản trị viên.
- Dùng gói thuê bao (Claude Pro, ChatGPT Plus) thay cho API key; tiện ích trình duyệt điều khiển trang của nhà cung cấp.
- Agent tìm kiếm web, đọc tệp hay ảnh, chạy code; tải tệp hay ảnh vào chat.
- Gửi nguyên văn cả hội thoại riêng vào kênh; xuất hội thoại riêng ra tệp.
- Agent của riêng workspace chung, agent trọng tài tự động, agent tự trả lời khi được nhắc tên, agent gọi agent.
- Nhiều key hoặc nhiều agent cho một người.
- Chế độ dùng khi mất mạng.
- Mật khẩu riêng.
- Mức ưu tiên cho việc trên bảng phân công.
- Qua MCP: đặt, xem hay xóa key; chốt hay loại ý; xóa thành viên hay tự rời; duyệt yêu cầu; đổi mã; sửa đề bài; khóa bảng; xóa hội thoại; theo dõi kênh theo thời gian thực (BR-47, FR-157).

### 8.2. Làm sau

- Lệnh `/check` do chủ chủ động gọi: agent của chủ đối chiếu ý mới với bảng ý tưởng và chỉ ra chỗ trùng hoặc mâu thuẫn; không tự chốt, không tự loại, không tự chạy.
- Mời thành viên qua email hoặc GitHub.
- Ghi qua MCP (FR-156, FR-158): tùy chọn, bật bằng cờ cấu hình `MCP_WRITE_TOOLS` khi token có quyền ghi. Cờ đã có và backend đã nhận token quyền ghi, nhưng chưa có thao tác ghi nào được viết và website chưa tạo được token quyền ghi.
- Đăng nhập MCP bằng một nút bấm (OAuth, đăng ký động và tài liệu mô tả client); token vẫn là đường dự phòng (flow.md mục 15).
- Dùng gói thuê bao qua kết nối từ ứng dụng của nhà cung cấp.
- Sửa và xóa tin trong kênh.

---

## 9. Điểm còn mở

Tài liệu ghi phương án đang áp dụng trong ngoặc; nhóm xác nhận hoặc đổi.

1. **Số lượt gần nhất gửi cho agent khi hội thoại quá dài** (theo cấu hình máy chủ).
2. **Giữ `/summarize` hay chỉ dùng `/brief`** (giữ cả hai, UC15 phần A và B).
3. **Ai được chốt và loại ý** (mọi thành viên, ghi tên và lý do, BR-21). Phương án khác: chỉ chủ, cho trách nhiệm rõ ràng như việc chuyển sang Đang bàn.
4. **Khi rời, bị xóa khỏi workspace, hoặc workspace bị xóa**: phần tên đã chốt (BR-25). Hội thoại có ngữ cảnh nhóm vẫn còn nhưng không nhận ngữ cảnh (FR-37); highlight cho agent của người đó trong workspace không còn được dùng. Chưa có chức năng xóa workspace.
5. **Bản tóm tắt hội thoại làm trong đợt này hay để sau** (làm bản tối thiểu, FR-50 – FR-53 mức T).
6. **Các giới hạn số lượng** ở mục 2.6 (200, 30, 10, 50, 5, 4; mã email: 10 phút, 5 lần sai, 60 giây, 5 mã mỗi giờ).
7. **Danh sách màu highlight riêng** (năm màu: vàng, xanh lá, xanh dương, hồng, tím).
8. **Hội thoại mới tự chọn sẵn ngữ cảnh nhóm** (không, người dùng tự chọn).
9. **Tin gốc bị sửa hoặc bị xóa thì highlight xử lý thế nào** (để sau, vì chưa có chức năng sửa và xóa tin).
10. **Giữ cả vai trong nhóm và bảng phân công hay gộp làm một** (giữ cả hai: vai là việc lâu dài người đó tự ghi, việc trên bảng phân công là việc cụ thể trong một giai đoạn).
11. **Giới hạn số việc chưa xong trên bảng phân công** (chưa giới hạn; chỉ giới hạn 3 cấp và 200 ký tự mỗi việc).
12. **Có bật thao tác ghi qua MCP trong đợt này không** (không; cờ tắt mặc định, FR-156, BR-46).
13. **Đường `/mcp` có đi qua basic auth của Caddy không** (không; đã áp dụng trong `deploy/Caddyfile`, `/mcp` và `/.well-known/*` chỉ xác thực bằng token, NFR-23). Nhóm xác nhận để đóng điểm này.
14. **Token MCP có hết hạn không** (không, theo flow.md mục 15; người dùng tự thu hồi, BR-43).
15. **Có mở "Yêu cầu tham gia" qua MCP không** (có, mức T; cắt được nếu thừa, FR-151).
16. **Bảng ý tưởng qua MCP có trả cả cột Đề xuất và Đang bàn không** (có, theo flow.md mục 15; là ngoại lệ có chủ đích so với BR-11).
17. **Đóng khung nội dung người viết (FR-153) bằng cách nào** (hiện nội dung nằm trong trường `text` của kết quả JSON, kèm người nói, nhưng chưa có khung đánh dấu là dữ liệu; lỗi TF-18 trong [DEFECT_LIST.md](DEFECT_LIST.md) còn mở).

---

## 10. Ma trận truy vết

| Ca sử dụng | Yêu cầu chức năng | Quy tắc |
| --- | --- | --- |
| UC01 | FR-01 – FR-06, FR-111 – FR-115, FR-166 | BR-01, BR-02, BR-26, BR-34 |
| UC02 | FR-07 – FR-09 | BR-03 |
| UC03 | FR-10 – FR-14, FR-116, FR-165 | BR-04, BR-05 |
| UC04 | FR-15 – FR-23, FR-127 – FR-132 | BR-06, BR-07, BR-09, BR-13, BR-40 |
| UC05 | FR-24 – FR-30, FR-167 | BR-08, BR-09, BR-12, BR-15 |
| UC06 | FR-31 – FR-41 | BR-06, BR-10, BR-11, BR-14 |
| UC07 | FR-42 – FR-49, FR-162 | BR-12, BR-13, BR-15 |
| UC08 | FR-50 – FR-53 | BR-15, BR-16 |
| UC09 | FR-54 – FR-56 | BR-17 |
| UC10 | FR-57 – FR-64 | BR-18 |
| UC11 | FR-65 – FR-68 | BR-18, BR-25 |
| UC12 | FR-69 – FR-76, FR-160, FR-161, FR-163 | BR-19, BR-20, BR-40 |
| UC13 | FR-77 – FR-84 | BR-11, BR-12, BR-22 |
| UC14 | FR-85 – FR-92 | BR-20, BR-21, BR-23 |
| UC15 | FR-93 – FR-97 | BR-14, BR-24 |
| UC16 | FR-98 – FR-106, FR-117 – FR-126, FR-159, FR-164 | BR-17, BR-18, BR-25, BR-32, BR-35 – BR-39 |
| UC17 | FR-107 – FR-110 | |
| UC18 | FR-133 – FR-138, FR-168, FR-169 | BR-42, BR-43 |
| UC19 | FR-139 – FR-158, FR-170 – FR-174 | BR-44 – BR-48 |

---

## 11. Thay đổi so với các bản trước

### 11.1. Bản 0.8 so với bản 0.7

Bản 0.8 cập nhật UC18, UC19 theo máy chủ MCP và màn "Token truy cập" đã chạy ở nhánh `dev` (07/12/2026). Mã mới tiếp tục ở cuối dãy (FR-168 – FR-174, NFR-24), mã cũ giữ nguyên.

| Phần | Bản 0.7 | Bản 0.8 |
| --- | --- | --- |
| MCP | Mô tả theo flow, chưa có mã | Máy chủ MCP đã chạy: mười thao tác đọc, ba tài liệu đọc sẵn, ba câu hỏi mẫu; chưa có thao tác ghi (mục 4.11, 8.2) |
| Tên token | Tối đa 40 ký tự | Tối đa 60 ký tự, như ô nhập và API (FR-133, mục 2.6) |
| Thu hồi token | Token biến mất khỏi danh sách | Token ở lại danh sách với nhãn "Đã thu hồi" và thời điểm thu hồi (UC18 B, FR-135) |
| Màn token | Chỉ tạo và thu hồi | Thêm phần "Nối harness" với địa chỉ máy chủ và mẫu `.mcp.json`; ghi rõ token chỉ đọc (UC18 A.A2, FR-168, FR-169) |
| Quyền của token | Kiểm ở từng thao tác ghi khi bật ghi | Backend từ chối ghi bằng token chỉ đọc và chặn mọi token khỏi phần quản lý token, key (UC19 E7, FR-170) |
| Token phiên website | Không nói | Máy chủ MCP chỉ nhận token "sgt_" (UC19 E1, FR-171) |
| Mã do harness truyền vào | Không kiểm | Kiểm dạng mã trước khi gọi backend (UC19 E6, FR-172, mục 2.6) |
| Tin trong kênh qua MCP | Chỉ đọc tiếp từ chỗ dừng | Đọc tiếp và đọc lùi (UC19 A3, FR-173) |
| Bản tổng hợp qua tài liệu đọc sẵn | Như thao tác, cắt ở 8 000 ký tự | Bản đầy đủ (FR-174) |
| Triển khai MCP | Basic auth trên `/mcp` là điểm mở | `/mcp` bỏ qua basic auth trong Caddyfile; thêm `/health`, danh sách tên máy và origin (NFR-24, mục 9 điểm 13) |
| Điểm còn mở | 16 điểm | Thêm điểm 17 về cách đóng khung nội dung người viết (FR-153, TF-18) |

### 11.2. Bản 0.7 so với bản 0.6

Bản 0.7 cập nhật theo website đang chạy (nhánh `dev`, 01/12/2026). Mã mới tiếp tục ở cuối dãy, mã cũ giữ nguyên; FR-159 (hạn chót) được thêm vào ma trận truy vết của UC16.

| Phần | Bản 0.6 | Bản 0.7 |
| --- | --- | --- |
| Kênh | Không trả lời được một tin, nên `/pin` không dùng được từ giao diện | Trả lời một tin, bấm dòng trả lời để tới tin gốc (UC12 A3, FR-160, FR-161) |
| Kênh | Bốn loại tin | Năm loại tin, thêm tin gửi tệp PDF hoặc Word (UC12 A4, FR-70, FR-163) |
| Thẻ trích dẫn | Chữ thuần, mất danh sách, bảng, code | Giữ Markdown của đoạn gốc (FR-162) |
| Gửi vào nhóm | Chỉ từ danh sách Highlight riêng | Thêm "Gửi vào nhóm" ngay trên đoạn bôi đen, vẫn qua hộp thoại gửi (UC05 A.A2, FR-167, BR-15) |
| API key | Chọn nhà cung cấp rồi nhập địa chỉ API | Tự nhận ra nhà cung cấp từ dạng key (UC03, FR-165) |
| Kênh trên cột bên | Thứ tự cố định | Chủ kéo đổi thứ tự cho cả nhóm (UC16 B.A4, FR-164) |
| Trang đăng nhập | Đoạn giới thiệu và danh sách tính năng | Mascot với mẹo đổi mỗi 6 giây, ít chữ (UC01, FR-166) |
| Lệnh trong kênh | Bảng lệnh của UC12 thiếu `/task` | Thêm `/task`; cú pháp `/decide ‹số›` theo flow |

### 11.3. Bản 0.6 so với bản 0.5

Bản 0.6 thêm truy cập từ harness qua MCP theo [flow.md](flow.md) mục 15 (01/12/2026). Một bản nháp trước đó đã dựa vào kế hoạch [mcp-flow.md](mcp-flow.md), bỏ đọc tin kênh và bỏ tóm tắt kênh; bản này đã sửa lại theo flow.md. Mã mới tiếp tục ở cuối dãy.

| Phần | Bản 0.5 | Bản 0.6 |
| --- | --- | --- |
| Truy cập từ harness | Không có | Token cá nhân, mười thao tác đọc, thao tác ghi là tùy chọn tắt mặc định (UC18, UC19; FR-133 – FR-158; BR-42 – BR-48; NFR-18 – NFR-23) |
| Đọc tin kênh | Chỉ agent riêng, và chỉ qua highlight | Agent trong harness đọc được tin kênh không cần highlight, là ngoại lệ có chủ đích (BR-45) |
| Lời dặn cho agent | Agent riêng được dặn | Agent trong harness không nhận lời dặn của SpecGate (BR-44) |
| Bảng phân công | Thành viên tạo việc đứng tên mình; chưa có hạn chót; trạng thái Đang làm và Xong | Theo flow mục 13: chủ thêm việc và đặt hạn chót; thành viên nhận và bỏ nhận; trạng thái Cần làm, Đang làm, Xong; khóa từng việc và khóa cả bảng (FR-117 – FR-126, FR-159; BR-36 – BR-39) |
| Điểm còn mở | 11 điểm | Thêm điểm 12 – 16 về MCP |

### 11.4. Bản 0.5 so với bản 0.4

Bản 0.5 ghi lại các thay đổi theo [problem_2211.md](problem_2211.md) (23/11/2026). Mã mới tiếp tục ở cuối dãy.

| Phần | Bản 0.4 | Bản 0.5 |
| --- | --- | --- |
| Chi phí token | Mỗi lượt gửi lại toàn bộ system prompt một khối | Prompt chia khối theo độ ổn định, đánh dấu cache với Anthropic, lưu số token mỗi câu trả lời (FR-131, FR-132, NFR-17) |
| File đính kèm | Không có | Đính kèm PDF và Word vào hội thoại riêng, chỉ lưu chữ dạng Markdown (FR-127 – FR-130, BR-40) |
| Thông báo | Nhiều thông báo dài, giải thích cách hệ thống hoạt động | Thông báo tối đa hai câu (BR-41) |

### 11.5. Bản 0.4 so với bản 0.3

Bản 0.4 cập nhật theo website đang chạy (nhánh `dev`, 21/11/2026). Mã mới được thêm vào cuối dãy (FR-111 trở đi, BR-34 trở đi) để không đổi mã cũ.

| Chủ đề | Bản 0.3 | Bản 0.4 |
| --- | --- | --- |
| Đăng nhập | Chỉ Google, GitHub | Thêm đăng nhập và đăng ký bằng mã một lần gửi qua email (UC01 phần C, FR-111 – FR-114, BR-34) |
| Tạo tài khoản trên màn giả lập | Nhập tên và tạo ngay | Bắt buộc xác thực email bằng mã (UC01 A.A4, FR-115) |
| API key | Kiểu OpenAI: OpenAI, DeepSeek, OpenRouter, Groq, Ollama | Thêm Google Gemini; ô địa chỉ có gợi ý; danh sách mô hình bỏ mô hình không chat được (FR-116) |
| Bảng phân công | Không đặc tả | Thêm UC16 phần C: cây việc 3 cấp, nhận việc, giao việc, `/task`, khóa bảng, gỡ người rời, agent đọc việc chưa xong (FR-117 – FR-126, BR-35 – BR-39) |
| Điểm còn mở | 9 điểm | Thêm điểm 10, 11 về bảng phân công |

### 11.6. Bản 0.3 so với bản 0.2

Bản 0.3 viết lại theo `flow.md` đã chốt. Khi bản 0.2 khác flow, tài liệu theo flow.

| Chủ đề | Bản 0.2 | Bản 0.3 |
| --- | --- | --- |
| Đưa lời agent vào kênh | Nút "Gửi vào kênh" dưới câu trả lời, gửi thẳng | Lưu, xem lại, rồi mới gửi: mọi thứ phải đi qua danh sách Highlight riêng (UC07) |
| Highlight riêng | Không có | Thêm UC05: bôi đen trong hội thoại, chọn màu, ghi chú, danh sách quản lý, dọn dẹp |
| Tóm tắt hội thoại cho nhóm | Làm sau | Thêm UC08 (bản tối thiểu) |
| Tạo lại câu trả lời | Không đặc tả | Thêm vào UC04: phiên bản, agent đọc phiên bản đang hiện |
| Trung thực của đoạn trích | Không đặc tả | Ba mức trọn câu, trích một phần, đã chỉnh (BR-12); vùng chọn bắt theo loại nội dung |
| Highlight cho agent | Một đoạn, sửa được chữ | Nhiều đoạn qua nhiều tin, mỗi đoạn giữ người nói; không sửa chữ; có ghi chú riêng (UC13) |
| Ngữ cảnh nhóm | Tin của mình và highlight tách rời | Một dòng thời gian chung; giới hạn 50 tin; "Tóm tắt tin cũ" theo khối do người dùng bấm (UC06) |
| Trang chủ và dấu báo | Không có | Thêm UC02 |
| Bảng ý tưởng | Mọi thành viên chuyển cột | Chỉ chủ chuyển sang Đang bàn (UC14); `/pin` hỏi ghim phần nào |
| `/summarize` | Agent của chủ đọc kênh | Chỉ đọc đề bài và tin của chính kênh; không tự vào ngữ cảnh của chủ (BR-14) |
| Tên trong workspace | Không đặc tả | Duy nhất, giữ chỗ mãi, "(đã rời)" (BR-25, UC16) |
| Kết nối mạng | Không đặc tả | Thêm UC17 |
| Ca sử dụng | UC01 – UC15 | UC01 – UC17, các chức năng cùng mục tiêu được gộp thành phần A, B, C của một ca |

---

## 12. Phụ lục: sơ đồ UML

Mã nguồn PlantUML nằm trong thư mục [`uml/`](../uml/README.md), ảnh SVG trong `uml/img/`. Trong mục 4, mỗi phần luồng (mỗi ca không chia phần, hoặc mỗi Phần A, B, C của ca có chia phần) có ngay bên dưới một biểu đồ hoạt động và một biểu đồ tuần tự vẽ đúng luồng đó; ca có thực thể mang vòng đời có thêm biểu đồ trạng thái ở cuối ca. Phụ lục này gom lại mục lục và các biểu đồ dùng chung. UC18 và UC19 có biểu đồ, đặt trong mục 4.11 và liệt kê ở mục 12.1. Cách đọc ký hiệu: [diagram-reading-guide.md](diagram-reading-guide.md).

### 12.1. Mục lục sơ đồ

| Loại | Tên biểu đồ | Mã nguồn | Ảnh |
| --- | --- | --- | --- |
| Ca sử dụng | Sơ đồ ca sử dụng tổng quát (SRS 0.4) | [00-overview.puml](../uml/use-case/00-overview.puml) | [SVG](../uml/img/uc-00-overview.svg) |
| Ca sử dụng | Ca sử dụng chi tiết: workspace riêng và đường riêng sang chung | [01-private-workspace.puml](../uml/use-case/01-private-workspace.puml) | [SVG](../uml/img/uc-01-private-workspace.svg) |
| Ca sử dụng | Ca sử dụng chi tiết: workspace chung, kênh và bảng | [02-shared-workspace.puml](../uml/use-case/02-shared-workspace.puml) | [SVG](../uml/img/uc-02-shared-workspace.svg) |
| Hoạt động | Biểu đồ hoạt động UC01 - Phần A: Đăng ký hoặc đăng nhập | [uc01a-sign-in.puml](../uml/activity/uc01a-sign-in.puml) | [SVG](../uml/img/act-uc01a.svg) |
| Hoạt động | Biểu đồ hoạt động UC01 - Phần B: Đăng xuất | [uc01b-sign-out.puml](../uml/activity/uc01b-sign-out.puml) | [SVG](../uml/img/act-uc01b.svg) |
| Hoạt động | Biểu đồ hoạt động UC01 - Phần C: Đăng nhập bằng mã gửi qua email | [uc01c-email-sign-in.puml](../uml/activity/uc01c-email-sign-in.puml) | [SVG](../uml/img/act-uc01c.svg) |
| Hoạt động | Biểu đồ hoạt động UC02: Dùng Trang chủ và dấu báo ở thanh bên | [uc02-home-badges.puml](../uml/activity/uc02-home-badges.puml) | [SVG](../uml/img/act-uc02.svg) |
| Hoạt động | Biểu đồ hoạt động UC03: Thiết lập API key và chọn mô hình | [uc03-api-key.puml](../uml/activity/uc03-api-key.puml) | [SVG](../uml/img/act-uc03.svg) |
| Hoạt động | Biểu đồ hoạt động UC04 - Phần A: Chat với agent riêng | [uc04a-chat.puml](../uml/activity/uc04a-chat.puml) | [SVG](../uml/img/act-uc04a.svg) |
| Hoạt động | Biểu đồ hoạt động UC04 - Phần B: Tạo lại câu trả lời | [uc04b-regenerate.puml](../uml/activity/uc04b-regenerate.puml) | [SVG](../uml/img/act-uc04b.svg) |
| Hoạt động | Biểu đồ hoạt động UC04 - Phần C: Quản lý hội thoại | [uc04c-manage-conversations.puml](../uml/activity/uc04c-manage-conversations.puml) | [SVG](../uml/img/act-uc04c.svg) |
| Hoạt động | Biểu đồ hoạt động UC05 - Phần A: Tạo highlight riêng | [uc05a-create-private-highlight.puml](../uml/activity/uc05a-create-private-highlight.puml) | [SVG](../uml/img/act-uc05a.svg) |
| Hoạt động | Biểu đồ hoạt động UC05 - Phần B: Quản lý danh sách Highlight riêng | [uc05b-manage-private-highlights.puml](../uml/activity/uc05b-manage-private-highlights.puml) | [SVG](../uml/img/act-uc05b.svg) |
| Hoạt động | Biểu đồ hoạt động UC06 - Phần A: Chọn ngữ cảnh nhóm cho hội thoại | [uc06a-choose-context.puml](../uml/activity/uc06a-choose-context.puml) | [SVG](../uml/img/act-uc06a.svg) |
| Hoạt động | Biểu đồ hoạt động UC06 - Phần B: Tóm tắt tin cũ của tôi | [uc06b-digest.puml](../uml/activity/uc06b-digest.puml) | [SVG](../uml/img/act-uc06b.svg) |
| Hoạt động | Biểu đồ hoạt động UC07 - Phần A: Gửi highlight riêng từ danh sách | [uc07a-send-from-list.puml](../uml/activity/uc07a-send-from-list.puml) | [SVG](../uml/img/act-uc07a.svg) |
| Hoạt động | Biểu đồ hoạt động UC07 - Phần B: Chèn highlight riêng bằng @ | [uc07b-insert-with-mention.puml](../uml/activity/uc07b-insert-with-mention.puml) | [SVG](../uml/img/act-uc07b.svg) |
| Hoạt động | Biểu đồ hoạt động UC08: Tóm tắt hội thoại cho nhóm | [uc08-conversation-summary.puml](../uml/activity/uc08-conversation-summary.puml) | [SVG](../uml/img/act-uc08.svg) |
| Hoạt động | Biểu đồ hoạt động UC09: Tạo workspace chung | [uc09-create-workspace.puml](../uml/activity/uc09-create-workspace.puml) | [SVG](../uml/img/act-uc09.svg) |
| Hoạt động | Biểu đồ hoạt động UC10 - Phần A: Xin tham gia bằng mã | [uc10a-join-with-code.puml](../uml/activity/uc10a-join-with-code.puml) | [SVG](../uml/img/act-uc10a.svg) |
| Hoạt động | Biểu đồ hoạt động UC10 - Phần B: Xin tham gia qua trang Khám phá | [uc10b-join-from-explore.puml](../uml/activity/uc10b-join-from-explore.puml) | [SVG](../uml/img/act-uc10b.svg) |
| Hoạt động | Biểu đồ hoạt động UC11: Duyệt yêu cầu tham gia | [uc11-approve.puml](../uml/activity/uc11-approve.puml) | [SVG](../uml/img/act-uc11.svg) |
| Hoạt động | Biểu đồ hoạt động UC12: Nhắn tin trong kênh | [uc12-channel-command.puml](../uml/activity/uc12-channel-command.puml) | [SVG](../uml/img/act-uc12.svg) |
| Hoạt động | Biểu đồ hoạt động UC13: Highlight cho agent | [uc13-agent-highlight.puml](../uml/activity/uc13-agent-highlight.puml) | [SVG](../uml/img/act-uc13.svg) |
| Hoạt động | Biểu đồ hoạt động UC14 - Phần A: Đưa ý lên bảng ý tưởng | [uc14a-add-idea.puml](../uml/activity/uc14a-add-idea.puml) | [SVG](../uml/img/act-uc14a.svg) |
| Hoạt động | Biểu đồ hoạt động UC14 - Phần B: Chuyển ý sang Đang bàn | [uc14b-discuss.puml](../uml/activity/uc14b-discuss.puml) | [SVG](../uml/img/act-uc14b.svg) |
| Hoạt động | Biểu đồ hoạt động UC14 - Phần C: Chốt hoặc loại ý | [uc14c-decide.puml](../uml/activity/uc14c-decide.puml) | [SVG](../uml/img/act-uc14c.svg) |
| Hoạt động | Biểu đồ hoạt động UC15 - Phần A: Tóm tắt kênh (/summarize) | [uc15a-summarize.puml](../uml/activity/uc15a-summarize.puml) | [SVG](../uml/img/act-uc15a.svg) |
| Hoạt động | Biểu đồ hoạt động UC15 - Phần B: Dựng và tải bản tổng hợp (/brief) | [uc15b-brief.puml](../uml/activity/uc15b-brief.puml) | [SVG](../uml/img/act-uc15b.svg) |
| Hoạt động | Biểu đồ hoạt động UC16 - Phần A: Quản lý tên, vai và tư cách thành viên | [uc16a-members.puml](../uml/activity/uc16a-members.puml) | [SVG](../uml/img/act-uc16a.svg) |
| Hoạt động | Biểu đồ hoạt động UC16 - Phần B: Cấu hình workspace chung | [uc16b-settings.puml](../uml/activity/uc16b-settings.puml) | [SVG](../uml/img/act-uc16b.svg) |
| Hoạt động | Biểu đồ hoạt động UC16 - Phần C: Bảng phân công | [uc16c-task-board.puml](../uml/activity/uc16c-task-board.puml) | [SVG](../uml/img/act-uc16c.svg) |
| Hoạt động | Biểu đồ hoạt động UC17: Tiếp tục làm việc khi mạng chập chờn | [uc17-connection.puml](../uml/activity/uc17-connection.puml) | [SVG](../uml/img/act-uc17.svg) |
| Hoạt động | Biểu đồ hoạt động UC18 - Phần A: Tạo token MCP | [uc18a-create-token.puml](../uml/activity/uc18a-create-token.puml) | [SVG](../uml/img/act-uc18a.svg) |
| Hoạt động | Biểu đồ hoạt động UC18 - Phần B: Thu hồi token MCP | [uc18b-revoke-token.puml](../uml/activity/uc18b-revoke-token.puml) | [SVG](../uml/img/act-uc18b.svg) |
| Hoạt động | Biểu đồ hoạt động UC19: Đọc dữ liệu nhóm qua MCP | [uc19-mcp-read.puml](../uml/activity/uc19-mcp-read.puml) | [SVG](../uml/img/act-uc19.svg) |
| Tuần tự | Biểu đồ tuần tự UC01 - Phần A: Đăng ký hoặc đăng nhập | [uc01a-sign-in.puml](../uml/sequence/uc01a-sign-in.puml) | [SVG](../uml/img/seq-uc01a.svg) |
| Tuần tự | Biểu đồ tuần tự UC01 - Phần B: Đăng xuất | [uc01b-sign-out.puml](../uml/sequence/uc01b-sign-out.puml) | [SVG](../uml/img/seq-uc01b.svg) |
| Tuần tự | Biểu đồ tuần tự UC01 - Phần C: Đăng nhập bằng mã gửi qua email | [uc01c-email-sign-in.puml](../uml/sequence/uc01c-email-sign-in.puml) | [SVG](../uml/img/seq-uc01c.svg) |
| Tuần tự | Biểu đồ tuần tự UC02: Dùng Trang chủ và dấu báo ở thanh bên | [uc02-home.puml](../uml/sequence/uc02-home.puml) | [SVG](../uml/img/seq-uc02.svg) |
| Tuần tự | Biểu đồ tuần tự UC03: Thiết lập API key và chọn mô hình | [uc03-api-key.puml](../uml/sequence/uc03-api-key.puml) | [SVG](../uml/img/seq-uc03.svg) |
| Tuần tự | Biểu đồ tuần tự UC04 - Phần A: Chat với agent riêng | [uc04a-chat.puml](../uml/sequence/uc04a-chat.puml) | [SVG](../uml/img/seq-uc04a.svg) |
| Tuần tự | Biểu đồ tuần tự UC04 - Phần B: Tạo lại câu trả lời | [uc04b-regenerate.puml](../uml/sequence/uc04b-regenerate.puml) | [SVG](../uml/img/seq-uc04b.svg) |
| Tuần tự | Biểu đồ tuần tự UC04 - Phần C: Quản lý hội thoại | [uc04c-manage-conversations.puml](../uml/sequence/uc04c-manage-conversations.puml) | [SVG](../uml/img/seq-uc04c.svg) |
| Tuần tự | Biểu đồ tuần tự UC05 - Phần A: Tạo highlight riêng | [uc05a-create-private-highlight.puml](../uml/sequence/uc05a-create-private-highlight.puml) | [SVG](../uml/img/seq-uc05a.svg) |
| Tuần tự | Biểu đồ tuần tự UC05 - Phần B: Quản lý danh sách Highlight riêng | [uc05b-manage-private-highlights.puml](../uml/sequence/uc05b-manage-private-highlights.puml) | [SVG](../uml/img/seq-uc05b.svg) |
| Tuần tự | Biểu đồ tuần tự UC06 - Phần A: Chọn ngữ cảnh nhóm cho hội thoại | [uc06a-choose-context.puml](../uml/sequence/uc06a-choose-context.puml) | [SVG](../uml/img/seq-uc06a.svg) |
| Tuần tự | Biểu đồ tuần tự UC06 - Phần B: Tóm tắt tin cũ của tôi | [uc06b-digest.puml](../uml/sequence/uc06b-digest.puml) | [SVG](../uml/img/seq-uc06b.svg) |
| Tuần tự | Biểu đồ tuần tự UC07 - Phần A: Gửi highlight riêng từ danh sách | [uc07a-send-from-list.puml](../uml/sequence/uc07a-send-from-list.puml) | [SVG](../uml/img/seq-uc07a.svg) |
| Tuần tự | Biểu đồ tuần tự UC07 - Phần B: Chèn highlight riêng bằng @ | [uc07b-insert-with-mention.puml](../uml/sequence/uc07b-insert-with-mention.puml) | [SVG](../uml/img/seq-uc07b.svg) |
| Tuần tự | Biểu đồ tuần tự UC08: Tóm tắt hội thoại cho nhóm | [uc08-conversation-summary.puml](../uml/sequence/uc08-conversation-summary.puml) | [SVG](../uml/img/seq-uc08.svg) |
| Tuần tự | Biểu đồ tuần tự UC09: Tạo workspace chung | [uc09-create-workspace.puml](../uml/sequence/uc09-create-workspace.puml) | [SVG](../uml/img/seq-uc09.svg) |
| Tuần tự | Biểu đồ tuần tự UC10 - Phần A: Xin tham gia bằng mã | [uc10a-join-with-code.puml](../uml/sequence/uc10a-join-with-code.puml) | [SVG](../uml/img/seq-uc10a.svg) |
| Tuần tự | Biểu đồ tuần tự UC10 - Phần B: Xin tham gia qua trang Khám phá | [uc10b-join-from-explore.puml](../uml/sequence/uc10b-join-from-explore.puml) | [SVG](../uml/img/seq-uc10b.svg) |
| Tuần tự | Biểu đồ tuần tự UC11: Duyệt yêu cầu tham gia | [uc11-approve.puml](../uml/sequence/uc11-approve.puml) | [SVG](../uml/img/seq-uc11.svg) |
| Tuần tự | Biểu đồ tuần tự UC12: Nhắn tin trong kênh | [uc12-channel-command.puml](../uml/sequence/uc12-channel-command.puml) | [SVG](../uml/img/seq-uc12.svg) |
| Tuần tự | Biểu đồ tuần tự UC13: Highlight cho agent | [uc13-agent-highlight.puml](../uml/sequence/uc13-agent-highlight.puml) | [SVG](../uml/img/seq-uc13.svg) |
| Tuần tự | Biểu đồ tuần tự UC14 - Phần A: Đưa ý lên bảng ý tưởng | [uc14a-add-idea.puml](../uml/sequence/uc14a-add-idea.puml) | [SVG](../uml/img/seq-uc14a.svg) |
| Tuần tự | Biểu đồ tuần tự UC14 - Phần B: Chuyển ý sang Đang bàn | [uc14b-discuss.puml](../uml/sequence/uc14b-discuss.puml) | [SVG](../uml/img/seq-uc14b.svg) |
| Tuần tự | Biểu đồ tuần tự UC14 - Phần C: Chốt hoặc loại ý | [uc14c-decide.puml](../uml/sequence/uc14c-decide.puml) | [SVG](../uml/img/seq-uc14c.svg) |
| Tuần tự | Biểu đồ tuần tự UC15 - Phần A: Tóm tắt kênh (/summarize) | [uc15a-summarize.puml](../uml/sequence/uc15a-summarize.puml) | [SVG](../uml/img/seq-uc15a.svg) |
| Tuần tự | Biểu đồ tuần tự UC15 - Phần B: Dựng và tải bản tổng hợp (/brief) | [uc15b-brief.puml](../uml/sequence/uc15b-brief.puml) | [SVG](../uml/img/seq-uc15b.svg) |
| Tuần tự | Biểu đồ tuần tự UC16 - Phần A: Quản lý tên, vai và tư cách thành viên | [uc16a-members.puml](../uml/sequence/uc16a-members.puml) | [SVG](../uml/img/seq-uc16a.svg) |
| Tuần tự | Biểu đồ tuần tự UC16 - Phần B: Cấu hình workspace chung | [uc16b-settings.puml](../uml/sequence/uc16b-settings.puml) | [SVG](../uml/img/seq-uc16b.svg) |
| Tuần tự | Biểu đồ tuần tự UC16 - Phần C: Bảng phân công | [uc16c-task-board.puml](../uml/sequence/uc16c-task-board.puml) | [SVG](../uml/img/seq-uc16c.svg) |
| Tuần tự | Biểu đồ tuần tự UC17: Tiếp tục làm việc khi mạng chập chờn | [uc17-connection.puml](../uml/sequence/uc17-connection.puml) | [SVG](../uml/img/seq-uc17.svg) |
| Tuần tự | Biểu đồ tuần tự UC18 - Phần A: Tạo token MCP | [uc18a-create-token.puml](../uml/sequence/uc18a-create-token.puml) | [SVG](../uml/img/seq-uc18a.svg) |
| Tuần tự | Biểu đồ tuần tự UC18 - Phần B: Thu hồi token MCP | [uc18b-revoke-token.puml](../uml/sequence/uc18b-revoke-token.puml) | [SVG](../uml/img/seq-uc18b.svg) |
| Tuần tự | Biểu đồ tuần tự UC19: Đọc dữ liệu nhóm qua MCP | [uc19-mcp-read.puml](../uml/sequence/uc19-mcp-read.puml) | [SVG](../uml/img/seq-uc19.svg) |
| Trạng thái | Biểu đồ trạng thái: Highlight cho agent (Highlight) | [agent-highlight.puml](../uml/state/agent-highlight.puml) | [SVG](../uml/img/st-agent-highlight.svg) |
| Trạng thái | Biểu đồ trạng thái: Câu trả lời của agent (Turn) | [answer-turn.puml](../uml/state/answer-turn.puml) | [SVG](../uml/img/st-answer-turn.svg) |
| Trạng thái | Biểu đồ trạng thái: Ý trên bảng ý tưởng (BoardItem) | [board-item.puml](../uml/state/board-item.puml) | [SVG](../uml/img/st-board-item.svg) |
| Trạng thái | Biểu đồ trạng thái: Kết nối của trình duyệt | [connection.puml](../uml/state/connection.puml) | [SVG](../uml/img/st-connection.svg) |
| Trạng thái | Biểu đồ trạng thái: Mã đăng nhập gửi qua email (EmailCode) | [email-code.puml](../uml/state/email-code.puml) | [SVG](../uml/img/st-email-code.svg) |
| Trạng thái | Biểu đồ trạng thái: Yêu cầu tham gia (JoinRequest) | [join-request.puml](../uml/state/join-request.puml) | [SVG](../uml/img/st-join-request.svg) |
| Trạng thái | Biểu đồ trạng thái: Thành viên workspace (Member) | [member.puml](../uml/state/member.puml) | [SVG](../uml/img/st-member.svg) |
| Trạng thái | Biểu đồ trạng thái: Highlight riêng (PrivateHighlight) | [private-highlight.puml](../uml/state/private-highlight.puml) | [SVG](../uml/img/st-private-highlight.svg) |
| Trạng thái | Biểu đồ trạng thái: Agent riêng theo API key (ProviderKey) | [provider-key.puml](../uml/state/provider-key.puml) | [SVG](../uml/img/st-provider-key.svg) |
| Trạng thái | Biểu đồ trạng thái: Việc trên bảng phân công (Task) | [task.puml](../uml/state/task.puml) | [SVG](../uml/img/st-task.svg) |
| Lớp | SpecGate: kiến trúc thành phần (web_ui → backend → CSDL) | [architecture.puml](../uml/class/architecture.puml) | [SVG](../uml/img/cls-architecture.svg) |
| Lớp | SpecGate: sơ đồ lớp miền dữ liệu (bảng ws_* trong backend) | [domain.puml](../uml/class/domain.puml) | [SVG](../uml/img/cls-domain.svg) |
| RBAC | Bảng RBAC SpecGate (✔ được, ✘ không, ◐ có điều kiện) | [rbac.puml](../uml/rbac/rbac.puml) | [SVG](../uml/img/rbac.svg) |

### 12.2. Sơ đồ ca sử dụng

![Sơ đồ ca sử dụng tổng quát](../uml/img/uc-00-overview.svg)

![Ca sử dụng chi tiết: workspace riêng và đường riêng sang chung](../uml/img/uc-01-private-workspace.svg)

![Ca sử dụng chi tiết: workspace chung, kênh và bảng](../uml/img/uc-02-shared-workspace.svg)

### 12.3. Sơ đồ lớp miền dữ liệu

Mỗi lớp là một bảng `ws_*` trong `backend/app/ws/models.py`. Các trường JSON (`cards`, `segments`, `sends`, `blocks`, `parts`) là bản chụp theo BR-13.

![Sơ đồ lớp miền dữ liệu](../uml/img/cls-domain.svg)

### 12.4. Sơ đồ thành phần

Trình duyệt chỉ gọi `web_ui`; `web_ui` chuyển mọi đường `/api/*` sang backend (NFR-02). Kênh thời gian thực dùng Server-Sent Events, nối lại bằng `?after=<seq>` (UC17). CSDL là SQLite khi phát triển và Postgres (Supabase) khi triển khai, xem [supabase-setup.md](supabase-setup.md).

![Sơ đồ thành phần](../uml/img/cls-architecture.svg)

### 12.5. Sơ đồ phân quyền

Bảng chữ của sơ đồ này nằm trong [uml/README.md](../uml/README.md#bảng-rbac).

![Bảng RBAC](../uml/img/rbac.svg)
