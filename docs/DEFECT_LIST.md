# Danh sách lỗi (DEFECT_LIST)

Cập nhật ngày 20/12/2026 trên nhánh `dev`, commit `f77ef04`. [GitHub Actions](https://github.com/Jin2509/Specgate_BlackBoard/actions/runs/50622824373) và [lượt chạy Chromium trên máy](Kichban_Kiemthu.md#kết-quả-chạy-lại-các-kịch-bản-đã-điều-chỉnh-ngày-20122026) cùng ghi nhận **189 bài đạt, 4 bài không đạt, 0 bài bỏ qua** trong 193 bài. Cả năm bài từng dùng `test.fail()` đã được chấm theo kết quả thực tế.

## Bốn lỗi của bộ 193 bài trên máy và trên CI

| Mã | Kịch bản | Thao tác và kết quả mong đợi | Kết quả ngày 20/12 | Bằng chứng |
| --- | --- | --- | --- | --- |
| `TF-04` | TC-UC04-15 | Trong hội thoại riêng, ngắt yêu cầu ngay sau khi bấm Gửi. Khi báo lỗi, ô soạn phải giữ câu hỏi để gửi lại. | Web báo lỗi nhưng xóa câu hỏi. Mất mạng trước khi gửi vẫn giữ được bản nháp ở TC-UC17-01. | [Bài 48](../web_ui/tests/e2e/lab1-ui-flows/uc04-chat/chat.spec.ts#L184) |
| `TF-05` | TC-UC04-04 | Bấm “Tạo lại”, mở bản đầu rồi quay lại bản mới. Cả hai lần phải hiện đúng nội dung đã chọn. | API lưu hai bản ở bài 43. Bài 44 dừng vì thiếu nút mở bản trước. Chỉ thiếu số thứ tự phiên bản thì chưa đủ kết luận lỗi. | [Bài 43 và 44](../web_ui/tests/e2e/lab1-ui-flows/uc04-chat/chat.spec.ts#L78) |
| `TF-18` | TC-UC19-10 | Đọc tin của Long bằng `read_channel`. Văn bản phải được đánh dấu là dữ liệu người dùng theo FR-153. Kiểm tra bảng trước và sau khi đọc. | Đúng tên người gửi và nội dung, bảng giữ nguyên. Văn bản thiếu nhãn. Chưa có bằng chứng ứng dụng thực hiện lệnh trong tin. | [Bài 192](../web_ui/tests/e2e/lab1-ui-flows/uc19-mcp-read/mcp-remaining.spec.ts#L72) |
| `TF-26` | TC-UC14-05 | Trả lời bằng `/pin` với tin gồm lời Lan và trích dẫn. Xác nhận “Thêm ý tưởng”. Phải chọn được lời Lan, đoạn trích hoặc cả hai. | Chỉ hiện thông báo chọn phần cần ghim. Bài 143 thiếu nút “Ghim cả hai”. Bài 145 gửi lựa chọn qua API thành công. Kiểm tay cũng bị chặn ở bước 3, kể cả lần thử lại ngày 11/12. | [Bài 143 và 145](../web_ui/tests/e2e/lab1-ui-flows/uc14-idea-board/pin-choice.spec.ts#L25) |

Lượt chạy trên máy dùng Windows 11, Chromium, một tiến trình và không thử lại. Số bài theo nhật ký trên máy, có thể khác thứ tự trên CI. Đối chiếu theo mã TC và tên bài. Chạy lại sáu bài liên quan từ thư mục `web_ui` bằng lệnh sau.

```powershell
pnpm test:e2e --grep "@TC-UC04-04|@TC-UC04-15|@TC-UC14-05|@TC-UC19-10"
```

## Tổng hợp theo trạng thái

| Mức | Mở | Cần kiểm lại | Đã sửa | Đã kiểm lại | Chưa tái hiện | Tổng |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nghiêm trọng | 0 | 0 | 0 | 3 | 0 | 3 |
| Cao | 1 | 0 | 0 | 2 | 0 | 3 |
| Trung bình | 9 | 0 | 0 | 4 | 0 | 13 |
| Thấp | 11 | 0 | 0 | 1 | 3 | 15 |
| Tổng | 21 | 0 | 0 | 10 | 3 | 34 |

Có 21 mã đang mở. Bộ 193 bài phát hiện TF-04, TF-05, TF-18 và TF-26. Hai bài Playwright thêm ngày 21/12/2026 cho ca Lab 1 Summary-2 và Summary-9 ghi nhận TF-32 và TF-33. Ca Lab 1 IdeaBoard-17 chạy ngày 25/12/2026 ghi nhận TF-34. Các phép thử bổ sung ngoài bộ này ghi nhận TF-28 và TF-29. Mỗi mã TF được tính một lần. Bảng bao gồm lỗi sản phẩm, công cụ, cấu hình và tài liệu. Một mã có thể liên quan đến nhiều bài kiểm thử. Một bài cũng có thể kiểm tra nhiều lỗi, như TC-UC19-13 kiểm tra TF-15 và TF-16.

- **Mở** gồm các lỗi còn tái hiện hoặc còn thấy nguyên nhân trong mã nguồn, cấu hình hay tài liệu hiện tại.
- **Cần kiểm lại** dành cho các ghi nhận chưa đủ bằng chứng kết luận trên phiên bản hiện tại. Các mã này vẫn cần theo dõi.
- **Đã sửa** nghĩa là đã có commit sửa nhưng chưa có kết quả kiểm lại đúng tình huống trong đợt đối chiếu này.
- **Đã kiểm lại** nghĩa là có bằng chứng xác nhận bản sửa bằng kiểm thử, lượt chạy CI hoặc đối chiếu trực tiếp tài liệu với mã nguồn.
- **Chưa tái hiện** nghĩa là các lần thử lại trên máy đều đạt. Cần đối chiếu với môi trường ghi nhận ban đầu trước khi đóng lỗi.

## Mức độ

| Mức | Ý nghĩa |
| --- | --- |
| Nghiêm trọng | Không chạy được hệ thống hoặc lộ quyền hay dữ liệu |
| Cao | Sai chức năng chính của ca sử dụng hoặc mất dữ liệu người dùng |
| Trung bình | Thiếu thao tác theo yêu cầu hoặc công cụ báo sai |
| Thấp | Sai lệch nhỏ trên giao diện, trong tài liệu hoặc công cụ |

## Danh sách

Giữ người phụ trách TF-01 đến TF-25 theo bảng trước. Theo phần việc trong bảng phân công nhóm, Khang theo dõi TF-26 đến TF-30 thuộc UC01, UC03, UC14 và UC17. Tân phụ trách TF-31 để đồng bộ hướng dẫn kiểm tay với luồng mới. Người phụ trách kiểm tra lại và cập nhật trạng thái theo [kế hoạch quản lý lỗi](testplan.md#144-kế-hoạch-quản-lý-lỗi).

| Mã | Mức | Phạm vi | Mô tả | Kịch bản | Phụ trách | Trạng thái | Căn cứ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TF-01 | Nghiêm trọng | Web | Sai chữ hoa và chữ thường trong tên tệp giao diện từng làm bản Linux không build được. Bản hiện tại đã build thành công trên Ubuntu. | Build Linux | Long | Đã kiểm lại | `4476288`, CI web tại `f77ef04` |
| TF-02 | Trung bình | Lint | Trên Windows, bộ kiểm quy tắc nguồn báo 0 tệp dù có mã nguồn. Bản dev vẫn dùng `URL.pathname` và tách dòng bằng LF. | `pnpm lint` | Khang | Mở | Chưa thấy bản sửa trên `dev` |
| TF-03 | Trung bình | Định dạng | Quy tắc LF trong `.gitattributes` chưa bao phủ tệp TS và TSX. Bản Windows có tệp CRLF. | `pnpm format:check` | Khang | Mở | Windows, 473 tệp |
| TF-04 | Cao | Chat riêng | Yêu cầu gửi bị ngắt. Web báo lỗi nhưng xóa câu hỏi khỏi ô soạn. | TC-UC04-15 | Khang | Mở | Máy và CI |
| TF-05 | Trung bình | Chat riêng | Sau khi tạo lại câu trả lời, người dùng không thể chuyển về bản trước dù API lưu đủ hai bản. | TC-UC04-04 | Khang | Mở | Máy và CI |
| TF-06 | Thấp | Backend | Tạo hoặc đổi tên hội thoại với 81 ký tự. Máy chủ cắt còn 80 ký tự mà không báo. | UC04 4.C | Long | Mở | `routers/conversations.py` |
| TF-07 | Thấp | Backend | Một số thông báo tiếng Việt vẫn nằm trực tiếp trong mã xử lý lỗi, ví dụ khi chốt ý. | Quy tắc ngôn ngữ, mục 2 | Long | Mở | `app/ws/board.py` |
| TF-08 | Thấp | Tài liệu | Mục P03 yêu cầu loại bỏ mọi tham chiếu đến Supabase trong khi OE-3 và SRS vẫn quy định Postgres trên Supabase khi triển khai. | SRS, OE-3 | Tân | Mở | P03, OE-3, hướng dẫn triển khai |
| TF-09 | Thấp | Công cụ | Cấu hình khởi động API dùng `/bin/sh` và `.venv/bin/python`, không phù hợp với môi trường Windows gốc. | `.claude/launch.json` | Khang | Mở | Cấu hình hiện tại |
| TF-10 | Thấp | Web | Chưa tìm thấy nơi sử dụng `components/ui/Switch.tsx` trong mã giao diện. | Rà soát import | Khang | Mở | `web_ui/src` |
| TF-11 | Trung bình | CI | Trước đây CI chưa chạy Playwright. Workflow `e2e.yml` đã chạy trên nhánh dev và báo đúng bốn bài lỗi. | GitHub Actions | Khang | Đã kiểm lại | `2b97e52`, chạy tại `f77ef04` |
| TF-12 | Trung bình | Đăng nhập | Thiếu SMTP từng chặn thử đăng nhập bằng email. Hộp thư thử nghiệm `MAIL_OUTBOX_DIR` đã hoạt động. | TC-UC01-06 | Khang | Đã kiểm lại | `58a599f` |
| TF-13 | Nghiêm trọng | Docker | Web trong Compose đã trỏ tới backend. Danh sách tài khoản giả lập hiển thị và đăng nhập được tới Trang chủ. | Docker Compose | Long | Đã kiểm lại | `9c72e3e`, Docker cục bộ |
| TF-14 | Nghiêm trọng | Backend, MCP | Token chỉ đọc từng ghi được qua API. Các thao tác gửi tin, tạo token và xóa khóa nay đều bị từ chối với mã 403. | TC-UC19-12 | Long | Đã kiểm lại | `5ebec29` |
| TF-15 | Cao | Backend, web | Token MCP từng được chấp nhận thay phiên web. Đã sửa cả kiểm tra ở API và chuyển tiếp phiên tại web. | TC-UC19-13 | Long | Đã kiểm lại | `5ebec29`, `0303fb5` |
| TF-16 | Trung bình | MCP | Máy chủ MCP từng chấp nhận token phiên web. Ca kiểm tra hiện xác nhận bị từ chối. | TC-UC19-13 | Long | Đã kiểm lại | `e16d3a6` |
| TF-17 | Trung bình | MCP | Trước đây không lấy được trang tin cũ. Ca đọc lùi đã lấy được tin cũ và không lặp tin. | TC-UC19-04 | Long | Đã kiểm lại | `49c12a6` |
| TF-18 | Trung bình | MCP | `read_channel` trả đúng người gửi và nội dung, nhưng thiếu nhãn xác định văn bản do người dùng viết theo FR-153. | TC-UC19-10 | Long | Mở | Máy và CI |
| TF-19 | Thấp | Chờ duyệt | Giao diện ghi tự kiểm tra mỗi 3 giây. Nếu lỡ sự kiện, chu kỳ dự phòng của `AutoRefresh` là 30 giây. | TC-UC10-01 | Khang | Mở | `JoinStatusCard.tsx`, `vi.json` |
| TF-20 | Thấp | Kiểm thử MCP | Test Plan đã ghi đúng yêu cầu chạy backend thật có dữ liệu mẫu qua `MCP_BACKEND_URL`. Việc đưa pytest MCP vào CI còn được theo dõi ở R7. | Test Plan, R7 | Long, Tân | Đã kiểm lại | `0f31a3b`, đối chiếu `conftest.py` |
| TF-21 | Thấp | Backend | Khi đầu ra dùng CP1252, lệnh nạp dữ liệu báo lỗi in tiếng Việt sau khi ghi xong. Đầu ra UTF-8 chạy thành công. | `python -m app.ws.seed` | Long | Mở | SQLite riêng, 2 bảng mã |
| TF-22 | Thấp | Kịch bản | Bước 3 kiểm tay vẫn dùng `DELETE /api/v1/mcp-tokens/{id}`. Đường dẫn đúng là `DELETE /api/v1/me/tokens/{id}`. | TC-UC18-04 | Tân | Mở | `token-lifecycle.spec.ts` |
| TF-23 | Cao | MCP | MCP từ chối định danh không hợp lệ thay vì ghép vào đường dẫn backend. Cả 8 bài hồi quy đều đạt. | `test_traversal.py` | Long | Đã kiểm lại | `dee1c90`, pytest 8/8 |
| TF-24 | Thấp | Token | Trang có token đang dùng và đã thu hồi báo lỗi React #418 khi trình duyệt nhận diện là Windows. Chưa xác nhận nguyên nhân do múi giờ. | TC-UC18-01 | Khang | Mở | 9/9 lượt ở 3 múi giờ và thử đối chứng |
| TF-25 | Thấp | Token | Dòng token đã xóa từng còn hiện. Lượt kiểm tra mới xác nhận dòng biến mất trước khi tải lại và token còn hiệu lực vẫn dùng được. | TC-UC18-07 | Khang | Chưa tái hiện | 3 lượt UC18 và 1 lượt Docker |
| TF-26 | Trung bình | Bảng ý tưởng | Sau khi xác nhận `/pin` với tin có lời người gửi và trích dẫn, web yêu cầu chọn phần cần ghim nhưng không hiện nút “Ghim cả hai”. | TC-UC14-05 | Khang | Mở | Kiểm tay, máy và CI |
| TF-27 | Thấp | Đăng nhập | Sau khi tải lại trang đăng nhập, mẹo đầu tiên từng đứng yên sau 6 giây khi giữ nguyên thẻ. | TC-UC01-05 | Khang | Chưa tái hiện | Chromium cục bộ, 3/3 lượt đạt |
| TF-28 | Trung bình | Khóa API | Sau khi xóa khóa, mở hội thoại cũ từ thanh bên hoặc bằng liên kết trực tiếp đều chuyển về màn nhập khóa. API vẫn trả tin cũ. | TC-UC03-03 | Khang | Mở | Bước 10, tái hiện 3/3 lượt |
| TF-29 | Trung bình | Kết nối | Ngắt mạng sớm khi vừa mở kênh có thể làm tab chuyển sang trang lỗi. Sau khi nối lại, người nhận không thấy hai tin đã lỡ. | TC-UC17-02 | Khang | Mở | Tái hiện khi ngắt sớm, xem kiểm tra bổ sung |
| TF-30 | Thấp | Kết nối | Người thử thấy cảnh báo mất mạng trên điện thoại nhưng chưa thấy trên máy tính. Bản nháp vẫn còn. | TC-UC17-01 | Khang | Chưa tái hiện | Chromium cục bộ, 3/3 lượt đạt |
| TF-31 | Thấp | Kịch bản | Một số bước kiểm tay còn yêu cầu cột Đề xuất hoặc chuyển ý sang Đang bàn dù bảng đã chuyển sang ba cột. | TC-UC12-04, TC-UC14-01, TC-UC14-02, TC-UC14-09 | Tân | Mở | Đối chiếu luồng 11 và 4 ca đã chạy |
| TF-32 | Thấp | Bản tổng hợp | Workspace chưa có ý nào vẫn hiện bản tổng hợp rỗng với các mục bằng 0. Chủ và thành viên đều không thấy câu “Chưa có bản tổng hợp cho {tên}” cùng lời nhắc theo vai. | Lab 1 Summary-2 | Khang | Mở | [`brief-empty-state.spec.ts`](../web_ui/tests/e2e/lab1-ui-flows/uc15-summary-and-brief/brief-empty-state.spec.ts), Chromium cục bộ 21/12 |
| TF-33 | Trung bình | Bảng ý tưởng | Chủ gõ `/summarize` thì kênh có bản tóm tắt của agent, nhãn “tóm tắt kênh, chưa ai lọc”. Mục “Tóm tắt kênh” trên Bảng ý tưởng chỉ có dòng hướng dẫn, không hiện bản vừa tạo. | Lab 1 Summary-9 | Khang | Mở | [`channel-summary.spec.ts`](../web_ui/tests/e2e/lab1-ui-flows/uc15-summary-and-brief/channel-summary.spec.ts), `BoardFooter.tsx` chỉ in câu hướng dẫn cố định |
| TF-34 | Trung bình | Bảng ý tưởng | Chủ bấm nút Chốt trên Bảng ý tưởng thì ý sang cột Đã chốt nhưng kênh `#chung` không có tin hệ thống. Chốt bằng lệnh `/decide` thì có. FR-91 yêu cầu kênh có tin về quyết định. | Lab 1 IdeaBoard-17 | Khang | Mở | `update_decision` trong `routers/workspaces.py` không gửi tin vào kênh |

## Kiểm tra bổ sung TF-26 đến TF-31 ngày 20/12/2026

Trên Windows 11 và Chromium, nhóm chạy lại 14 bài có sẵn ở `f77ef04`. Có 13 bài đạt. Bài không đạt là thao tác chọn phần cần ghim của TF-26. Bốn phép thử bổ sung TF-27 đến TF-30 chạy riêng ba lượt với tài khoản thử mới. TF-29 còn được kiểm tra thêm sáu lượt theo thời điểm ngắt mạng. Các lượt này không cộng vào 193 bài trên CI.

| Mã | Cách kiểm tra | Kết quả |
| --- | --- | --- |
| `TF-26` | Thử cả hai bài của TC-UC14-05 sau khi xác nhận `/pin` với tin có trích dẫn. | Thiếu nút “Ghim cả hai” trên giao diện. Bài gửi lựa chọn qua API vẫn đạt. |
| `TF-27` | Tải lại trang đăng nhập, đưa thẻ ra trước và để con trỏ ngoài vùng mẹo. Dùng thời gian thực thay cho đồng hồ giả lập của [TC-UC01-05](../web_ui/tests/e2e/lab1-ui-flows/uc01-sign-in/mascot.spec.ts#L6). | Mẹo thứ hai xuất hiện sau 6,16–6,18 giây ở cả ba lượt. |
| `TF-28` | Tạo hội thoại và đọc tin trước khi xóa khóa. Sau khi xóa, từ Trang chủ bấm nhập khóa, bấm tên hội thoại ở thanh bên rồi thử mở trực tiếp. Đối chiếu bước 10–11 của [TC-UC03-03](Kichban_Kiemthu.md#tc-uc03-03-xóa-key-thì-không-chat-được). | Cả ba lượt đều quay về `/chat/key` ở cả hai cách mở. API đọc được tin đã lưu, yêu cầu gửi mới nhận 409. Lỗi nằm ở việc đọc lại trên web. |
| `TF-29` | Lan và Long mở cùng kênh trên hai trình duyệt Chromium. Mô phỏng mất mạng và ngắt nhận tin qua WebSocket ở phía Long. Lan gửi hai tin trên giao diện. Long nối lại, giữ nguyên trang rồi gửi bản nháp. | Hai lượt nhận đủ tin và gửi được bản nháp. Một lượt chuyển sang trang lỗi của Chromium, không thấy tin sau 15 giây. Xem thử nghiệm theo thời điểm ngắt mạng bên dưới. |
| `TF-30` | Ngắt mạng mô phỏng trước khi gửi ở cả kênh chung và hội thoại riêng. Kiểm tra cảnh báo, trạng thái gửi và nội dung khi kết nối lại. | Ba lượt đều hiện cảnh báo ở cả hai màn hình. Cảnh báo biến mất sau khi có mạng lại và cả hai bản nháp còn nguyên. |
| `TF-31` | Đối chiếu TC-UC12-04 và TC-UC14-01, -02, -09 với luồng 11 và bốn bài tự động tương ứng. | Bốn bài đều đạt theo bảng ba cột. Hướng dẫn kiểm tay vẫn yêu cầu cột Đề xuất hoặc bước chuyển ý đã bỏ. |

[Bài TC-UC03-03 có sẵn](../web_ui/tests/e2e/lab1-ui-flows/uc03-api-key/api-key.spec.ts#L101) xác nhận xóa khóa và chặn gửi, chưa kiểm tra việc đọc lại lịch sử. [Trang hội thoại](../web_ui/src/app/w/%5BworkspaceId%5D/chat/%5BconversationId%5D/page.tsx#L39) chuyển về màn nhập khóa khi thiếu khóa. TF-28 tương ứng với SYS-04 trong Lab 4 và cần kiểm lại cả hai cách mở sau khi sửa.

### TF-29 và thời điểm ngắt kết nối

Hai trình duyệt mở cùng kênh. Sau khi Long nhận xác nhận đăng ký kênh, Playwright ngắt mạng của Long và đóng WebSocket. Lan gửi hai tin qua giao diện. Long kết nối lại mà không tải lại trang. Chỉ thay đổi thời điểm ngắt kết nối giữa hai nhóm thử.

| Thời điểm | Kết quả quan sát |
| --- | --- |
| Ngắt ngay khi nhận xác nhận đăng ký kênh | Cả 3 lượt đều chuyển sang trang lỗi của Chromium. Nhật ký ghi lỗi tải dữ liệu trang khi mất mạng. Không nhận được xác nhận đăng ký lại kênh trong 15 giây. |
| Đợi cả hai trang tải ổn định rồi ngắt | Cả 3 lượt đều đăng ký lại kênh, nhận đúng hai tin theo thứ tự, mỗi tin một lần và gửi được bản nháp mà không tải lại trang. |

Giữ TF-29 mở cho tình huống ngắt sớm. Lần kiểm tay ngày 05/12 chỉ ghi nhận phải tải lại mới thấy tin. Chưa đủ bằng chứng kết luận nguyên nhân của lần đó giống lần thử cục bộ. Khi kiểm lại, đối chiếu cả hai thời điểm với [luồng 14](flow.md) và [TC-UC17-02](Kichban_Kiemthu.md#tc-uc17-02-nhận-bù-tin-của-nhóm-sau-khi-có-mạng-lại).

## Kết quả kiểm tra lại bảy mã ngày 20/12/2026

| Mã | Phạm vi kiểm tra | Kết quả và căn cứ |
| --- | --- | --- |
| `TF-01` | Bản `f77ef04` trên Ubuntu và bản sao mã nguồn sạch trong Docker Linux. | [CI web](https://github.com/Jin2509/Specgate_BlackBoard/actions/runs/50622824401) chạy thành công cả `pnpm build` và bước tạo image Docker. Bản Docker cục bộ cũng build và khởi động được. |
| `TF-13` | Dựng riêng web và backend bằng [Compose](../compose.yaml), giữ cấu hình `SPECGATE_BACKEND_URL=http://backend:8000`. Bật đăng nhập giả lập và nạp tài khoản mẫu vào SQLite tạm. | Cả hai container đều sẵn sàng. Chromium hiển thị tài khoản GitHub mẫu của Lan. Sau khi chọn tài khoản, Trang chủ hiện đúng tên Lan. |
| `TF-23` | Chạy [bộ pytest hồi quy](../mcp_server/tests/test_traversal.py) với máy chủ MCP và backend cục bộ có dữ liệu thử. | Đạt 8/8 bài. Bảy trường hợp định danh sai đều bị từ chối. Bài còn lại xác nhận phản hồi lỗi không chứa token của người gọi. |
| `TF-08` | Đối chiếu [P03](checklist.md), [OE-3](software-requirements-specification.md), [SRS](SRS.md), [hướng dẫn Supabase](supabase-setup.md) và [hướng dẫn triển khai](../deploy/README.md). | P03 còn yêu cầu bỏ mọi nhắc đến Supabase. OE-3 dùng Supabase cho Postgres. Web triển khai qua Docker và Caddy trên VPS. Cần phân biệt dịch vụ cơ sở dữ liệu với nơi chạy web. Chưa xác minh cấu hình cơ sở dữ liệu của VPS đang chạy. |
| `TF-21` | Chạy [lệnh nạp dữ liệu](../backend/app/ws/seed.py) trên Windows với hai tệp SQLite mới, lần lượt đặt `PYTHONIOENCODING` là `cp1252` và `utf-8`. | CP1252 báo `UnicodeEncodeError` và thoát với mã 1. UTF-8 thoát với mã 0. Cả hai cơ sở dữ liệu đều có 3 người dùng và 4 workspace. |
| `TF-24` | Mở rồi tải lại trang có cả token hoạt động và đã thu hồi. Thử ba lần tại mỗi múi giờ Việt Nam, UTC và New York. So sánh thêm hai chuỗi nhận diện trình duyệt ở cùng múi giờ Việt Nam. | React báo lỗi #418 trong 9/9 lượt. Trong 8 lượt đối chứng, lỗi chỉ xuất hiện ở 2 lượt nhận diện Windows có token. Khi danh sách rỗng hoặc trình duyệt nhận diện Linux, cả 6 lượt còn lại đều không gặp lỗi. |
| `TF-25` | Chạy toàn bộ 7 bài UC18 ba lượt, sau đó thử xóa token đã thu hồi trên web Docker cục bộ. | 21/21 bài UC18 đạt. [TC-UC18-07](../web_ui/tests/e2e/lab1-ui-flows/uc18-mcp-tokens/mcp-token-screen.spec.ts#L82) kiểm tra cả token vẫn hoạt động. Trong cả ba lượt và trên Docker, dòng đã xóa đều biến mất trước khi tải lại và không xuất hiện lại. Lỗi cũ từng xảy ra gián đoạn nên chưa đóng. |

Các thử nghiệm bổ sung dùng dữ liệu riêng. Kết quả TF-24 được ghi riêng vì các bài UC18 hiện có kiểm tra chức năng nhưng chưa kiểm tra lỗi React lúc tải trang. [Trang token](../web_ui/src/app/w/%5BworkspaceId%5D/chat/tokens/page.tsx) định dạng thời gian ở máy chủ. [Hướng dẫn cấu hình MCP](../web_ui/src/features/personal/components/McpSetupGuide.tsx) chọn loại shell theo môi trường. Cần đối chiếu văn bản hiển thị ban đầu ở hai phía trước khi kết luận nguyên nhân.

## Lỗi từ unit test ngày 26/12/2026

Bảy lỗi dưới đây do unit test của Lab 2 tìm ra, với kỳ vọng lấy từ SRS, Use Cases và Business Rules trong `Docs_Sua_2612`. Chúng mang mã DFID của kiểm thử đơn vị và đã ghi vào Unit Test Defect Log của Lab 4. Bảng tổng hợp ở đầu tài liệu chỉ đếm mã TF. Ca `ReadChannel` UTCID09 trượt vì TF-18 đã ghi ở trên.

| Mã | Mức | Hàm (ca) | Mô tả | Căn cứ | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| DFID02 | Trung bình | `send` (UTCID10) | Xóa trống nội dung một highlight trong hộp thoại gửi thì hệ thống vẫn gửi bản đã lưu. | UC07.SEND.E2 | Mở |
| DFID03 | Thấp | `update_join_request` (UTCID08) | Tên tạm của người mới trùng tên dài hơn 40 ký tự. | BR-31 | Mở |
| DFID04 | Trung bình | `build_brief` (UTCID05) | Tiến độ của ý không tính việc con của việc làm ý đó. | BR-52 | Mở |
| DFID05 | Thấp | `_create_by_code` (UTCID03) | Mã sai định dạng không được gợi ý xin mã mới. | UC10.CODE.E1 | Mở |
| DFID06 | Thấp | `passage_status` (UTCID10) | Đoạn bắt đầu sau từ viết tắt như "TP." không ghi "trích một phần". | BR-11 | Mở |
| DFID07 | Cao | `create_email_session` (UTCID08) | Tham số `next` dạng `/\evil.example` qua được kiểm tra, trình duyệt chuyển sang website khác. | FR-01 | Mở |
| DFID08 | Thấp | `create_token` (UTCID06) | Tên chỉ gồm khoảng trắng tạo ra token tên trống. | UC18.CREATE.E1 | Mở |

## Đối chiếu các lần kiểm thử

### Kịch bản và báo cáo Lab 4

- SYS-02 trong Lab 4 ứng với TF-26, SYS-03 ứng với TF-27 và SYS-04 ứng với TF-28. Mỗi cặp chỉ tính một lần. Lab 4 ghi 41 lỗi vào hai tệp defect log. Unit Test Defect Log gồm DFID01 đến DFID08, TF-06 và TF-23 vì mỗi lỗi nằm gọn trong một hàm và gọi thẳng hàm là thấy. System Test Defect Log gồm 31 mã TF còn lại. TF-07 và TF-21 ở lại tệp hệ thống vì TF-07 tìm ra khi rà mã, còn TF-21 phụ thuộc bảng mã của môi trường.
- SYS-01 lưu kết quả TC-UC02-04 ngày 11/12 theo tiêu chí cũ. Theo [luồng 2](flow.md), mở đúng workspace dùng gần nhất ở kênh #chung vẫn đạt. Bài 23 đạt theo tiêu chí hiện hành. Khi kiểm tay lại, đối chiếu mã workspace và trạng thái nhóm đang chờ duyệt.
- TC-UC16-14 còn thiếu xác nhận tin hệ thống ở bước 3 và 5. Đây là phần kiểm tay chưa hoàn tất. DFID01 của bảng kiểm thử đơn vị nằm trong Unit Test Defect Log của Lab 4.
- TF-31 liên quan đến các bước trong [kịch bản kiểm tay](Kichban_Kiemthu.md) sau khi [luồng 11](flow.md#11-bảng-ý-tưởng) chuyển sang ba cột. Ý mới vào thẳng Đang bàn. Cần cập nhật bước 11 của TC-UC12-04, bước 6 của TC-UC14-01, thao tác chuyển cột của TC-UC14-02 và điều kiện đầu của TC-UC14-09. Giữ kết quả cũ theo ngày đã thử.

### Công cụ và môi trường

- TF-02 và TF-03 được đối chiếu trên Windows. [Bộ kiểm quy tắc nguồn](../web_ui/scripts/check-source-rules.mjs) báo `0 files clean` dù có tệp cần kiểm. Lệnh `format:check` trên bản làm việc báo 473 tệp. Con số này phản ánh môi trường hiện tại và có thể thay đổi theo cách Git xử lý xuống dòng.
- TF-11 đã có [workflow E2E](../.github/workflows/e2e.yml) từ `2b97e52`. Lượt CI ngày 20/12 chạy đủ 193 bài. Trạng thái thất bại do bốn bài ở đầu tài liệu.
- TF-20 đã được sửa trong [Test Plan](testplan.md). [Cấu hình pytest MCP](../mcp_server/tests/conftest.py) dùng backend có dữ liệu mẫu. Workflow Playwright khởi động MCP để chạy E2E, còn bộ pytest riêng của MCP chưa được đưa vào CI.

### Các bản sửa API và MCP

- TF-14 được sửa tại `5ebec29`. [TC-UC19-12](../web_ui/tests/e2e/lab1-ui-flows/uc19-mcp-read/mcp-read-contract.spec.ts#L134) xác nhận ba yêu cầu ghi với token chỉ đọc đều bị từ chối. Xem thêm [kiểm thử quyền token ở backend](../backend/tests/test_ws_token_scope.py).
- TF-15 được sửa lần đầu tại `5ebec29`, bổ sung cho đường đi qua web tại `0303fb5` ngày 18/12. [TC-UC19-13](../web_ui/tests/e2e/lab1-ui-flows/uc19-mcp-read/mcp-read-contract.spec.ts#L157) kiểm tra API từ chối cookie không hợp lệ và vẫn chấp nhận tiêu đề xác thực hợp lệ. Bằng chứng trình duyệt chuyển về `/login` thuộc bài 183 của bộ 200 bài cũ chạy lại ngày 20/12.
- TF-16 được sửa tại `e16d3a6`. TC-UC19-13 cũng xác nhận MCP từ chối phiên web. TF-17 được sửa tại `49c12a6`. [TC-UC19-04](../web_ui/tests/e2e/lab1-ui-flows/uc19-mcp-read/mcp-read-contract.spec.ts#L61) dùng con trỏ để đọc trang trước và đối chiếu các tin.
- TF-23 được sửa tại `dee1c90`. Bài kiểm tra định danh nằm trong [test_traversal.py](../mcp_server/tests/test_traversal.py), thuộc bộ pytest MCP riêng.

Các bước tái hiện ban đầu nằm trong [ghi nhận tuần 1](test-findings.md) và [bản danh sách trước khi cập nhật](https://github.com/Jin2509/Specgate_BlackBoard/blob/a68ef895d10ca8acce2d71921268d4568fa633f4/docs/DEFECT_LIST.md). Trạng thái ở hai tài liệu này áp dụng cho thời điểm ghi nhận.
