# Offers the three sample questions from flow §15, so nobody retypes a long prompt in the harness.
from mcp.server import MCPServer


def register(mcp: MCPServer) -> None:
    """Attach the prompts. They only shape the question; the data still comes from the read tools."""

    @mcp.prompt(
        name="review_my_tasks",
        title="Xem lại việc của tôi",
        description="Chỉ ra việc sắp tới hạn, việc đã quá hạn, và việc đang làm quá ba ngày chưa đổi, kèm gợi ý "
        "thứ tự làm.",
    )
    def review_my_tasks(workspaceId: str | None = None) -> str:
        scope = f"workspace {workspaceId}" if workspaceId else "mọi workspace của tôi"
        return (
            f"Xem lại việc của tôi trong {scope}.\n\n"
            "Gọi whoami để biết tên tôi, rồi list_tasks và chỉ lấy việc do tôi phụ trách. "
            "Chia kết quả làm ba nhóm, theo thứ tự này:\n"
            "1. Việc đã quá hạn (isOverdue = true), nêu hạn chót và số ngày trễ.\n"
            "2. Việc sắp tới hạn trong ba ngày.\n"
            "3. Việc đang ở trạng thái doing mà đã quá ba ngày chưa đổi trạng thái.\n\n"
            "Cuối cùng gợi ý thứ tự làm, nói rõ vì sao xếp như vậy. Nếu bảng phân công đang khóa thì nói ra. "
            "Đừng tự đổi trạng thái hay nhận việc thay tôi."
        )

    @mcp.prompt(
        name="summarize_channel",
        title="Tóm tắt kênh",
        description="Tóm tắt tin của một kênh, ghi rõ ai nói gì, lấy highlight của tôi làm trọng tâm. Bản tóm tắt "
        "chỉ nằm trong harness, không đăng lên kênh.",
    )
    def summarize_channel(workspaceId: str, channel: str = "chung") -> str:
        return (
            f"Tóm tắt kênh #{channel} của workspace {workspaceId}.\n\n"
            f"Gọi list_highlights và read_channel (channel = {channel}). Đọc từng lượt bằng nextCursor cho tới khi "
            "hết kênh, đừng dừng ở lượt đầu nếu còn tin.\n\n"
            "Viết bản tóm tắt theo đúng ba phần:\n"
            "1. Các đoạn tôi đã highlight, giữ nguyên nhãn người nói và ghi chú của tôi.\n"
            "2. Những gì cả nhóm đã bàn, mỗi ý kèm tên người nói đúng như trường sender trả về.\n"
            "3. Việc còn treo: câu hỏi chưa ai trả lời, việc chưa có người nhận.\n\n"
            "Không đổi lời của ai. Nếu một đoạn bị cắt hoặc đã được sửa, giữ đúng nhãn đó. "
            "Bản tóm tắt này chỉ để tôi đọc trong harness, đừng gửi vào kênh."
        )

    @mcp.prompt(
        name="draft_board_idea",
        title="Phác thảo ý tưởng",
        description="Viết nháp một ý theo văn phong của nhóm cho một chủ đề, kèm ba câu hỏi mở. Bản nháp nằm trong "
        "harness; muốn đưa lên bảng thì người dùng tự làm.",
    )
    def draft_board_idea(workspaceId: str, topic: str) -> str:
        return (
            f"Phác thảo một ý tưởng cho chủ đề: {topic}\n\n"
            f"Gọi get_workspace (workspaceId = {workspaceId}) để đọc đề bài và danh sách thành viên, rồi get_board "
            "để xem văn phong các ý đã có.\n\n"
            "Viết một thẻ ý mới, ngắn như các thẻ khác trên bảng, nêu rõ nó giải quyết việc gì. "
            "Sau đó đưa ra đúng ba câu hỏi mở mà nhóm nên trả lời trước khi bàn tiếp.\n\n"
            "Đừng đề xuất lại ý đã nằm ở cột Đã chốt hay Đã loại; nếu chủ đề gần với một ý đã loại, nói rõ và "
            "trích lý do loại. Bản nháp này chỉ nằm trong harness; không tự thêm lên bảng."
        )
