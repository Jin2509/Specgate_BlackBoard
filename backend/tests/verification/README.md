# Bộ kiểm chứng cho unit test Lab 2

Test đạt hết và phủ gần hết nhánh chỉ cho thấy test có chạy qua mã. Bộ này kiểm hai điều còn lại: test có **bắt được lỗi** không, và kết quả mong đợi có **độc lập với mã** không.

## Unit case nằm ở đâu

Bộ Lab 2 gồm 193 ca cho 25 hàm: 184 ca ở `backend/tests/lab2_unit_cases`, 9 ca ở `mcp_server/tests/lab2_unit_cases`. Mỗi sheet trong workbook ứng với một tệp và một lớp:

| Sheet | Tệp | Tên hàm test |
| --- | --- | --- |
| `run` | `test_run.py` | `test_run_utcidNN_<hành vi>` |
| `_history` | `test_history.py` | `test_history_utcidNN_<hành vi>` |

Tên tệp và tên hàm test lấy đúng tên sheet, bỏ dấu `_` ở đầu. Chạy một ca hoặc một sheet, trong thư mục `backend`:

```bash
.venv/bin/python -m pytest tests/lab2_unit_cases -k run_utcid03
```

```bash
.venv/bin/python -m pytest tests/lab2_unit_cases/test_run.py
```

## Khi nào unit case chạy

Trên GitHub Actions, mỗi lần push lên `dev` có đổi `backend/` hoặc `mcp_server/`, và trước mỗi lần deploy. Unit case còn chạy lại trong lúc build image trên server, và build dừng nếu có ca trượt. Xem [deploy/README.md](../../../deploy/README.md).

## Độ phủ mã

Chạy từ thư mục gốc:

```bash
backend/.venv/bin/python backend/tests/verification/run_coverage.py
```

Số ngày 26/12/2026 cho 25 hàm, chỉ tính unit case Lab 2: câu lệnh 375/389 (96,4%), nhánh 157/172 (91,3%). Mutation testing phát hiện 74,9% lỗi cài vào (không tính 8 ca xfail); bộ 277 ca trước đó đạt 85,2%. Rút ca làm độ phủ giảm ít nhưng khả năng bắt lỗi giảm rõ hơn, nên cần nhìn cả hai số.

## 1. Kiểm thử đột biến

`mutmut` đổi từng chỗ nhỏ trong mã rồi chạy lại unit case. Unit case trượt nghĩa là đã phát hiện đột biến. Unit case vẫn đạt nghĩa là đột biến sống sót, tức test còn yếu ở đó.

Cài một lần, trong `backend` và trong `mcp_server` (macOS hoặc Linux):

```bash
.venv/bin/pip install -e ".[dev]"
```

Chạy cả 25 hàm, từ thư mục gốc của repo:

```bash
backend/.venv/bin/python backend/tests/verification/run_mutation.py
```

Chạy riêng vài sheet và giữ lại bản sao để xem đột biến:

```bash
backend/.venv/bin/python backend/tests/verification/run_mutation.py decide reopen --workdir /tmp/mutation
```

```bash
cd /tmp/mutation/backend && /đường/dẫn/repo/backend/.venv/bin/mutmut show <tên đột biến>
```

Script làm việc trên bản sao trong thư mục tạm, không sửa mã trong repo. Vì `mutmut` bỏ qua hàm có decorator, trong bản sao script bỏ các dòng đăng ký route và đưa công cụ `read_channel` ra ngoài hàm `register`. Unit case gọi thẳng hàm nên hành vi được kiểm không đổi. Mỗi sheet gồm hàm chính và các hàm phụ cùng file mà nó gọi.

Đọc kết quả:

| Cột | Nghĩa |
| --- | --- |
| mutants | số đột biến được tạo |
| detected | unit case trượt hoặc chạy quá giờ |
| survived | unit case vẫn đạt |
| no test | không unit case nào chạy tới hàm chứa đột biến |
| score | detected / mutants |

Với mỗi đột biến sống sót, hoặc thêm ca bắt được nó, hoặc ghi lý do vì sao đổi như vậy không làm khác hành vi. Không cần đạt 100%: nhiều đột biến là tương đương, ví dụ đổi một giá trị mặc định không bao giờ được dùng.

## 2. Ca mù

Điểm đột biến cao vẫn không chứng minh kết quả mong đợi là đúng: nếu kỳ vọng được chép từ mã thì lỗi trong mã vẫn lọt. Vì vậy cần ca do người không đọc mã viết, ghi vào [blind_cases.csv](blind_cases.csv).

1. Người viết ca không viết mã của hàm đó, không mở `backend/app` và không mở test cũ.
2. Nguồn là use case và Business Rules. Phần SRS từ FR-111 và BR-34 được bổ sung sau theo mã web, nên không dùng làm chuẩn độc lập.
3. Commit bảng ca trước, sau đó người khác mới viết pytest và chạy.
4. Khi ca trượt, không sửa kết quả mong đợi cho khớp mã. Chỉ sửa khi tài liệu chứng minh ca viết sai, và có người thứ hai duyệt.

## Khi nộp bài

Ghi số đột biến phát hiện được trên tổng số, cùng commit đã chạy. Con số này nói được unit case mạnh tới đâu, còn "tất cả ca đều đạt" thì không.

## Ca đang chờ sửa lỗi (xfail)

Kỳ vọng của một số ca lấy từ tài liệu yêu cầu và mã chưa làm đúng. Các ca đó có `@pytest.mark.xfail(strict=True)` kèm lý do:

- `pytest tests/lab2_unit_cases` báo chúng là `xfailed`, CI và build image vẫn qua.
- `pytest --runxfail tests/lab2_unit_cases` báo chúng là `FAILED`, khớp với Lab 2.
- Sửa xong lỗi thì ca báo `XPASS` và làm lượt chạy trượt: bỏ dấu `xfail`, đổi `F` thành `P` trong Lab 2.

`run_mutation.py` bỏ qua các ca này.
