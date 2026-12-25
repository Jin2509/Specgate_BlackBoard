# Stands in for the model provider while seeding, so every agent answer is meaningful software testing content.
import re

from app.ws import providers as pv

BOUNDARY_QUESTION = ("Thiết kế ca kiểm thử giá trị biên cho mã đăng nhập: 6 chữ số, hết hạn sau 10 phút, "
                     "sai tối đa 5 lần.")
DECISION_QUESTION = "Lập bảng quyết định cho việc chốt hoặc loại một ý trên bảng."
PLAN_QUESTION = "Rà soát Test Plan trong tài liệu đính kèm, còn thiếu gì?"
RISK_QUESTION = "Xếp thứ tự chạy hồi quy theo rủi ro khi sắp nộp bài."
UNIT_QUESTION = "Gợi ý cách chia ca unit test cho add_highlight để phủ hết nhánh."

ANSWERS: dict[str, list[str]] = {
    BOUNDARY_QUESTION: [
        "Ba biên cần kiểm là độ dài mã, thời hạn và số lần thử.\n\n"
        "| Biên | Ngay dưới | Tại biên | Ngay trên |\n| --- | --- | --- | --- |\n"
        "| Độ dài mã | 5 chữ số | 6 chữ số | 7 chữ số |\n"
        "| Thời hạn | 9 phút 59 giây | 10 phút | 10 phút 01 giây |\n"
        "| Số lần sai | lần thứ 4 | lần thứ 5 | lần thứ 6 |\n\n"
        "Nhớ ghi **kết quả mong đợi** cho từng ô và giả lập đồng hồ thay vì chờ 10 phút."
    ],
    DECISION_QUESTION: [
        "Có ba điều kiện: là chủ, có lý do, ý đang bàn. Chỉ tổ hợp đúng cả ba mới chốt được.",
        "| Là chủ | Có lý do | Ý đang bàn | Kết quả |\n| --- | --- | --- | --- |\n"
        "| Đúng | Đúng | Đúng | Chốt hoặc loại được |\n| Sai | - | - | Bị từ chối vì không phải chủ |\n"
        "| Đúng | Sai | Đúng | Bị từ chối vì thiếu lý do |\n| Đúng | Đúng | Sai | Bị từ chối vì đã quyết rồi |\n\n"
        "Gộp các cột không ảnh hưởng kết quả nên còn bốn ca.",
    ],
    PLAN_QUESTION: [
        "Test Plan trong tài liệu đính kèm đã có phạm vi và tiêu chí ra. Còn thiếu phần rủi ro, môi trường "
        "kiểm thử, người phụ trách từng loại kiểm thử và lịch cập nhật Defect Log."
    ],
    RISK_QUESTION: [
        "Chạy trước chat riêng vì đang còn lỗi mức Cao, sau đó highlight cho agent và gửi highlight vào kênh vì "
        "dùng chung cách so khớp đoạn chữ. Các use case còn lại chạy trong job hằng đêm."
    ],
    UNIT_QUESTION: [
        "Mỗi điều kiện từ chối là một ca: chạm giới hạn, đoạn rỗng, tin không còn, tin của chính mình, đoạn đã "
        "đổi. Thêm một ca đoạn đã sửa và một ca thành công nhiều đoạn."
    ],
}

CHANNEL_SUMMARY = (
    "## Các ý chính\n- **Phạm vi:** UC01 đến UC19, mỗi use case có luồng chính, ngoại lệ và ca biên.\n"
    "- **Kết quả:** 189/193 bài tự động đạt ở lượt chạy gần nhất.\n"
    "- **Lỗi đáng chú ý:** TF-04 (Cao), TF-05, TF-18, TF-26.\n\n"
    "## Điểm còn tranh luận\n- Thứ tự sửa các lỗi Trung bình trước khi nộp.\n- Thời hạn cách ly một bài chập chờn."
)
CONVERSATION_SUMMARY = (
    "**Đã làm rõ:** Test Plan cần thêm rủi ro, môi trường, người phụ trách và lịch cập nhật Defect Log.\n\n"
    "**Đề xuất:** chạy hồi quy theo rủi ro, bắt đầu từ chat riêng.\n\n**Còn mở:** ai viết phần rủi ro."
)


def _digest_block(number: str, lines: str) -> str:
    codes = list(dict.fromkeys(re.findall(r"\bUC\d\d\b", lines)))
    topic = (f"Mình đã giao việc và chốt cách kiểm cho {codes[0]} đến {codes[-1]}." if codes
             else "Mình đã nêu phạm vi, mức lỗi và tiêu chí ra của đợt kiểm thử.")
    return f"=== KHỐI {number} ===\n{topic}"


class ScriptedAgent:
    """Replaces `providers.complete` for the duration of the seed; no request leaves the machine."""

    def __init__(self) -> None:
        self._asked: dict[str, int] = {}
        self._real_complete = pv.complete

    async def complete(self, target: pv.Target, model: str, system: str | list[str], messages: list[dict], *,
                       usage: pv.Usage | None = None) -> str:
        content = messages[-1]["content"]
        if content.startswith("Đoạn chat của #"):
            return CHANNEL_SUMMARY
        blocks = re.split(r"=== KHỐI (\d+)[^=]*===", content)
        if len(blocks) > 1:
            return "\n".join(_digest_block(blocks[i], blocks[i + 1]) for i in range(1, len(blocks) - 1, 2))
        versions = ANSWERS.get(content)
        if versions is None:
            return CONVERSATION_SUMMARY
        index = self._asked.get(content, 0)
        self._asked[content] = index + 1
        return versions[index % len(versions)]

    def __enter__(self) -> "ScriptedAgent":
        pv.complete = self.complete
        return self

    def __exit__(self, *exc_info: object) -> None:
        pv.complete = self._real_complete
