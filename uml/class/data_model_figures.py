# Lays out SRS figures 2 and 2a-2d from models.py and the Supabase foreign keys and exports them as PNG.
import subprocess
import sys
from pathlib import Path

from data_model_canvas import Canvas

KEY = (
    "Mũi tên chỉ từ bảng giữ khóa tới bảng được tham chiếu; hình thoi đen nằm ở phía bảng cha.",
    "Nét liền: khóa ngoại trong CSDL. Nét đứt: tham chiếu không có ràng buộc.",
)


def draw_identity() -> Canvas:
    c = Canvas(1420, 760, "Mô hình dữ liệu: Danh tính và truy cập")
    user = c.entity("User", 640, 60, "ws_users",
                    ("id: str", "display_name: str[40]", "last_workspace_id: str?", "created_at: datetime"), width=220)
    code = c.entity("EmailCode", 20, 300, "ws_email_codes",
                    ("id: int", "email: str[254]", "code_hash: str[64] (HMAC-SHA256)", "attempt_count: int",
                     "created_at, expires_at: datetime", "consumed_at: datetime?"), width=280)
    account = c.entity("OAuthAccount", 450, 300, "ws_oauth_accounts",
                       ("id: int", "provider: email | google | github", "subject: str", "login: str", "user_id: str"),
                       "unique(provider, subject)", width=280)
    token = c.entity("ApiToken", 830, 300, "ws_api_tokens",
                     ("id: str", "user_id: str", "name: str[60]", "token_hash: str[64] (SHA-256, unique)",
                      "prefix: str[12]", "scopes: read | read,write", "created_at: datetime", "last_used_at: datetime?",
                      "expires_at, revoked_at: datetime?"), width=320)
    workspace = c.entity("Workspace", 1250, 300, "ws_workspaces", width=140)

    c.link([account.top(570), (570, 150), user.left(150)], label="user_id", mults=("1..*", "1"))
    c.link([token.top(990), (990, 150), user.right(150)], label="user_id (token MCP)", mults=("0..*", "1"))
    c.link([workspace.top(1320), (1320, 100), user.right(100)], label="owner_id (workspace riêng)", segment=1,
           mults=("1", "1"))
    c.link([user.right(175), (1280, 175), workspace.top(1280)], label="last_workspace_id", mults=("0..*", "0..1"))
    c.link([code.right(380), account.left(380)], dashed=True, label="email = subject")

    c.note(20, 520, ("Mã 6 chữ số, sống 10 phút,", "dùng một lần. Chỉ lưu bản băm (BR-34)."), (code.bottom(150), (150, 520)))
    c.note(430, 560, ("provider = email: subject là địa chỉ email.", "google, github: tài khoản chọn trên màn",
                      "chọn tài khoản của hệ thống, không qua OAuth."), (account.bottom(590), (590, 560)))
    c.note(850, 590, ("Token sgt_ chỉ hiện một lần;", "thu hồi có hiệu lực ngay (BR-43)."), (token.bottom(990), (990, 590)))
    c.legend(20, 690, KEY)
    return c


def draw_private() -> Canvas:
    c = Canvas(1700, 980, "Mô hình dữ liệu: Workspace riêng")
    user = c.entity("User", 730, 50, "ws_users", width=100)
    key = c.entity("ProviderKey", 30, 180, "ws_provider_keys",
                   ("user_id: str (khóa chính)", "provider: anthropic | openai-compatible", "base_url: str?",
                    "secret: bytes (Fernet, chỉ ghi)", "key_last4: str[4]", "model: str", "models: str[]",
                    "saved_at: datetime"))
    digest = c.entity("ContextDigest", 420, 180, "ws_context_digests",
                      ("id: int", "user_id: str", "workspace_id: str", "upto_seq: int", "count: int", "model: str?",
                       "text: str", "blocks: json[]?", "at: datetime"), "unique(user_id, workspace_id)")
    conversation = c.entity("Conversation", 830, 180, "ws_conversations",
                            ("id: str", "owner_id: str", "title: str[80]", "workspace_id: str?",
                             "created_at, updated_at: datetime"), width=300)
    highlight = c.entity("PrivateHighlight", 1400, 180, "ws_private_highlights",
                         ("id: str", "owner_id: str", "kind: passage | summary | digest",
                          "conversation_id, turn_id: str?", "workspace_id: str? (mục digest)",
                          "speaker_kind: agent | human", "model: str?", "original_text: str", "text: str (sửa được)",
                          "source_text: str?", "color: str", "note: str?", "attached_turns: json[] (tối đa 4)",
                          "sends: json[] (nơi đã gửi)", "conversation_deleted: bool",
                          "conversation_title: str[80]", "context_workspace_ids: json[]?",
                          "created_at, updated_at: datetime"), width=280)
    workspace = c.entity("Workspace", 620, 500, "ws_workspaces", width=140)
    document = c.entity("ConversationDocument", 760, 575, "ws_conversation_documents",
                        ("id: str", "conversation_id: str", "owner_id: str", "file_name: str[200]", "media_type: str[100]",
                         "size_bytes: int", "markdown: str (chỉ phần chữ)", "char_count: int",
                         "created_at: datetime"), width=220)
    turn = c.entity("Turn", 1080, 520, "ws_turns",
                    ("id: str", "conversation_id: str", "seq: int", "role: user | assistant", "text: str", "model: str?",
                     "error: str? (lượt lỗi, không gửi lại)", "stopped: bool", 'version_group: str? ("Tạo lại")',
                     "active: bool (phiên bản đang hiện)", "context_workspace_id: str?",
                     "input_tokens, output_tokens: int?", "cached_input_tokens: int?",
                     "cache_write_tokens: int?", "at: datetime"), width=260)

    c.link([key.top(160), (160, 66), user.left(66)], label="user_id", segment=1, mults=("0..1", "1"))
    c.link([digest.top(530), (530, 90), user.left(90)], label="user_id", segment=1, mults=("0..*", "1"))
    c.link([conversation.top(980), (980, 90), user.right(90)], label="owner_id", segment=1, mults=("0..*", "1"))
    c.link([highlight.top(1540), (1540, 66), user.right(66)], label="owner_id", segment=1, mults=("0..*", "1"))
    c.link([digest.bottom(530), (530, 525), workspace.left(525)], label="workspace_id", at=0.55, mults=("0..*", "1"))
    c.link([conversation.left(250), (690, 250), workspace.top(690)], label="workspace_id", segment=1, mults=("0..*", "0..1"))
    c.link([document.top(870), conversation.bottom(870)], end="diamond", label="conversation_id", mults=("0..5", "1"))
    c.link([turn.top(1100), conversation.bottom(1100)], end="diamond", label="conversation_id", mults=("0..*", "1"))
    c.link([highlight.left(260), conversation.right(260)], dashed=True, label="conversation_id",
           mults=("0..*", "0..1"))
    c.link([highlight.left(470), (740, 470), workspace.top(740)], label="workspace_id", at=0.18, mults=("0..*", "0..1"))
    c.link([turn.left(532), workspace.right(532)], label="context_workspace_id", at=0.36, mults=("0..*", "0..1"))
    c.link([highlight.bottom(1470), (1470, 700), turn.right(700)], label="turn_id", at=0.5, mults=("0..*", "0..1"))

    c.note(1450, 770, ("Chỉ người tạo thấy (BR-07);", "chỉ bị xóa khi chủ xóa (BR-09)."),
           (highlight.bottom(1600), (1600, 770)))
    c.note(30, 420, ("Mã hóa Fernet trước khi ghi; giải mã", "ngay trước khi gọi nhà cung cấp."), (key.bottom(160), (160, 420)))
    c.legend(30, 890, (*KEY, "Khóa ngoại không vẽ đường: ConversationDocument.owner_id."))
    return c


def draw_shared() -> Canvas:
    c = Canvas(1560, 1000, "Mô hình dữ liệu: Workspace, thành viên và kênh")
    user = c.entity("User", 780, 50, "ws_users", width=120)
    highlight = c.entity("Highlight", 30, 170, "ws_highlights",
                         ("id: str", "owner_id, workspace_id: str", "channel_id, message_id: str", "author_kind: human | agent",
                          "author_user_id: str", "author_model: str?", "label: important | review",
                          "note: str?", "segments: json[]? (người nói, tin gốc)", "text: str (bản chụp)",
                          "source_at: datetime?", "at: datetime"), width=290)
    workspace = c.entity("Workspace", 580, 170, "ws_workspaces",
                         ("id: str", "kind: personal | shared", "name: str[80]", "brief: str (đề bài)",
                          "visibility: hidden | discoverable", "owner_id: str", "join_code: str[7]? (unique)",
                          "join_code_at: datetime?", "board_seq, task_seq: int", "tasks_locked: bool",
                          "created_at: datetime"), width=280)
    member = c.entity("Member", 1030, 170, "ws_members",
                      ("id: int", "workspace_id, user_id: str", "role: owner | member", "team_role: str[40]?", "nickname: str[40]?",
                       "needs_nickname: bool", "color: int", "joined_at: datetime", 'left_at: datetime? ("đã rời")'),
                      "unique(workspace_id, user_id)", width=240)
    request = c.entity("JoinRequest", 1320, 170, "ws_join_requests",
                       ("id: str", "workspace_id, user_id: str", "via: code | explore", "code: str[7]?", "message: str",
                        "status: pending | approved", "    | rejected | cancelled", "decided_at: datetime?",
                        "decided_by: str?", "created_at: datetime"), width=210)
    read = c.entity("ChannelRead", 190, 540, "ws_channel_reads", ("id: int", "user_id, channel_id: str", "last_seq: int (chưa đọc)"),
                    "unique(user_id, channel_id)", width=220)
    channel = c.entity("Channel", 580, 540, "ws_channels",
                       ("id: str", "workspace_id: str", "name: str[40]", "position: int", "created_at: datetime"),
                       "unique(workspace_id, name)",
                       width=220)
    message = c.entity("Message", 960, 510, "ws_messages",
                       ("id: str", "workspace_id, channel_id: str", "seq: int (thứ tự, lấy bù tin)",
                        "sender_kind: human | agent | system", "sender_id: str", "agent_model: str?",
                        "agent_provider: str?", "text: str",
                        "body: segment[]", "reply_to_id: str?", "attachment: json?", "cards: json[]? (thẻ trích dẫn)",
                        "at: datetime", 'edited_at: datetime? ("đã sửa")', "deleted_at: datetime? (xóa mềm)"), width=290)
    private = c.entity("PrivateHighlight", 610, 770, "ws_private_highlights", width=160)

    c.link([highlight.top(120), (120, 62), user.left(62)], label="owner_id", segment=1, mults=("0..*", "1"))
    c.link([read.top(360), (360, 88), user.left(88)], label="user_id", segment=1, mults=("0..*", "1"))
    c.link([workspace.top(800), user.bottom(800)], label="owner_id", mults=("0..*", "1"))
    c.link([member.top(1150), (1150, 88), user.right(88)], label="user_id", segment=1, mults=("0..*", "1"))
    c.link([request.top(1420), (1420, 62), user.right(62)], label="user_id", segment=1, mults=("0..*", "1"))
    c.link([highlight.right(260), workspace.left(260)], label="workspace_id", at=0.65, mults=("0..*", "1"))
    c.link([member.left(260), workspace.right(260)], end="diamond", label="workspace_id", mults=("1..*", "1"))
    c.link([request.bottom(1360), (1360, 450), (910, 450), (910, 370), workspace.right(370)], end="diamond",
           label="workspace_id", segment=1, mults=("0..*", "1"))
    c.link([channel.top(690), workspace.bottom(690)], end="diamond", label="workspace_id", mults=("0..*", "1"))
    c.link([read.right(600), channel.left(600)], label="channel_id", mults=("0..*", "1"))
    c.link([message.left(600), channel.right(600)], end="diamond", label="channel_id", mults=("0..*", "1"))
    c.link([highlight.right(330), (480, 330), (480, 565), channel.left(565)], label="channel_id", segment=1,
           mults=("0..*", "1"))
    c.link([highlight.bottom(60), (60, 890), (1010, 890), message.bottom(1010)], label="message_id", segment=1,
           at=0.35, mults=("0..*", "1"))
    c.link([message.right(590), (1330, 590), (1330, 650), message.right(650)], label="reply_to_id", segment=1,
           mults=("0..*", "0..1"))
    c.link([message.left(800), private.right(800)], dashed=True, label="cards.highlightId", mults=("0..*", "0..*"))

    c.note(100, 462, ("Highlight cho agent: chỉ trên tin", "của người khác; chỉ thu hẹp,", "không sửa chữ (BR-11, BR-22)."), (highlight.bottom(200), (200, 462)))
    c.note(1270, 710, ("Người gửi sửa tin chữ của mình;", "xóa tin của mình và agent mình.",
                       "Xóa mềm: giữ dòng và seq,", "bỏ nội dung. Bản chụp đã tạo", "từ tin vẫn giữ nguyên."), (message.right(760), (1270, 760)))
    c.legend(30, 920, (*KEY, "Khóa ngoại không vẽ đường: Highlight.author_user_id, JoinRequest.decided_by, "
                       "Message.workspace_id."))
    return c


def draw_board() -> Canvas:
    c = Canvas(1560, 1030, "Mô hình dữ liệu: Bảng ý tưởng và bảng phân công")
    user = c.entity("User", 20, 196, "ws_users", width=110)
    workspace = c.entity("Workspace", 700, 82, "ws_workspaces", width=140)
    task = c.entity("Task", 300, 170, "ws_tasks",
                    ("id: str", "workspace_id: str", 'number: int ("việc N")', "body: str[200]",
                     "parent_id: str? (tối đa 3 cấp)", "idea_number: int? (ý đã chốt)",
                     "assignee_id: str? (mã người dùng)", "status: todo | doing | done", "locked: bool",
                     "due_at, overdue_notified_at: datetime?", "created_by: str", "assigned_by: str?",
                     "created_at: datetime", "done_at: datetime?"), "unique(workspace_id, number)", width=300)
    item = c.entity("BoardItem", 870, 170, "ws_board_items",
                    ("id: str", "workspace_id: str", 'number: int ("ý #N")', "kind: idea | note", "body: str",
                     "status: str? (chỉ ý):", "    discussing | decided | rejected", "reason: str?",
                     "created_by_kind: human | agent", "created_by_id: str", "created_by_model: str?",
                     "author_label: str?", 'parts: json[]? ("Ghim cả hai")', "source_channel_id: str?",
                     "source_message_id: str?", "decided_by: str?", "decided_at: datetime?", "at: datetime"),
                    "unique(workspace_id, number)", width=290)
    brief = c.entity("Brief", 1370, 150, "ws_briefs",
                     ("id: str", "workspace_id: str", "built_by: str", "built_at: datetime", "data: json", "markdown: str"), width=165)
    message = c.entity("Message", 1400, 390, "ws_messages", width=130)
    comment = c.entity("Comment", 300, 620, "ws_comments",
                       ("id: int", "workspace_id: str", "target_id: str (mã ý hoặc việc con)", "author_id: str",
                        "body: str (tối đa 1 000 ký tự)", "parent_id: int? (trả lời một cấp)", "at: datetime",
                        "edited_at, deleted_at: datetime?"), width=300)
    reopening = c.entity("IdeaReopening", 730, 690, "ws_idea_reopenings",
                         ("id: int", "workspace_id: str", "item_id: str", "previous_status: decided | rejected",
                          "previous_reason: str?", "previous_decided_by: str?", "previous_decided_at: datetime?",
                          "reason: str", "reopened_by: str", "at: datetime"), width=270)
    read = c.entity("IdeaRead", 1080, 690, "ws_idea_reads", ("item_id, user_id: str (khóa chính)", "last_comment_id: int"),
                    width=240)

    c.link([task.top(520), (520, 106), workspace.left(106)], end="diamond", label="workspace_id", segment=1,
           mults=("0..*", "1"))
    c.link([item.top(1010), (1010, 106), workspace.right(106)], end="diamond", label="workspace_id", segment=1,
           mults=("0..*", "1"))
    c.link([brief.top(1450), (1450, 44), (770, 44), workspace.top(770)], end="diamond", label="workspace_id", segment=1,
           mults=("0..*", "1"))
    c.link([task.left(220), user.right(220)], label="assignee_id", mults=("0..*", "0..1"))
    c.link([task.left(440), (210, 440), (210, 350), task.left(350)], end="diamond", label="parent_id",
           segment=1, mults=("0..*", "0..1"))
    c.link([task.right(280), item.left(280)], dashed=True, label="idea_number", mults=("0..*", "0..1"))
    c.link([item.right(412), message.left(412)], label="source_message_id", mults=("0..*", "0..1"))
    c.link([comment.top(440), task.bottom(440)], dashed=True, end="diamond", label="target_id (việc con)",
           mults=("0..*", "0..1"))
    c.link([comment.right(660), (770, 660), (770, 520), item.left(520)], dashed=True, end="diamond",
           label="target_id (ý)", segment=1, mults=("0..*", "0..1"))
    c.link([comment.left(790), (220, 790), (220, 700), comment.left(700)], dashed=True, label="parent_id", segment=1,
           mults=("0..*", "0..1"))
    c.link([reopening.top(920), item.bottom(920)], end="diamond", label="item_id", mults=("0..*", "1"))
    c.link([read.top(1120), item.bottom(1120)], end="diamond", label="item_id", mults=("0..*", "1"))

    c.note(622, 330, ("Việc con không ghi ý", "riêng thì theo ý của", "việc cha. Xóa việc cha",
                      "xóa việc con. Agent", "chỉ đọc việc chưa", "xong (BR-39)."), (task.right(390), (622, 390)))
    c.note(1205, 470, ("Chỉ chủ workspace đổi trạng thái; agent", "không đổi được (BR-20). Chốt, loại ý có",
                       "sẵn hay đưa về Đang bàn phải ghi lý do", "(BR-23); ý chủ tự viết thì không bắt buộc.",
                       "Còn việc chưa xong thì chưa đưa ý về", "Đang bàn được."), (item.right(520), (1205, 520)))
    c.note(200, 860, ("Mỗi bình luận thuộc đúng một ý hoặc một việc con.",
                      "Ý: chỉ viết, sửa, xóa khi đang bàn; xóa mềm.",
                      "Việc con: chỉ thêm ghi chú; xóa việc thì xóa ghi chú."), (comment.bottom(450), (450, 860)))
    c.legend(915, 935, (*KEY, "Khóa ngoại không vẽ đường: Task.created_by, assigned_by; BoardItem.decided_by,",
                        "source_channel_id; Brief.built_by; IdeaRead.user_id; Comment và IdeaReopening.workspace_id."))
    return c


def draw_overview() -> Canvas:
    c = Canvas(1500, 930, "Mô hình dữ liệu: tổng quan bốn vùng (chi tiết ở Hình 2a đến 2d)")
    c.package(20, 45, 420, 340, "2a. Danh tính và truy cập")
    c.package(480, 45, 1000, 340, "2b. Workspace riêng")
    c.package(20, 420, 860, 420, "2c. Workspace, thành viên, kênh", title_offset=400)
    c.package(920, 420, 560, 420, "2d. Bảng ý tưởng và bảng phân công")

    def box(name: str, x: float, y: float, width: float):
        return c.entity(name, x, y, None, width=width)

    user = box("User", 165, 125, 110)
    account, token = box("OAuthAccount", 40, 225, 140), box("ApiToken", 270, 225, 110)
    code = box("EmailCode", 55, 320, 110)
    key, conversation = box("ProviderKey", 520, 170, 130), box("Conversation", 720, 170, 140)
    private, digest = box("PrivateHighlight", 960, 170, 150), box("ContextDigest", 1180, 170, 140)
    turn, document = box("Turn", 540, 310, 90), box("ConversationDocument", 800, 310, 190)
    workspace = box("Workspace", 390, 480, 130)
    request, member = box("JoinRequest", 40, 620, 130), box("Member", 215, 620, 100)
    channel, highlight = box("Channel", 410, 620, 100), box("Highlight", 700, 620, 100)
    read, message = box("ChannelRead", 230, 750, 130), box("Message", 410, 750, 100)
    brief, item = box("Brief", 950, 570, 90), box("BoardItem", 1120, 570, 110)
    task = box("Task", 1350, 570, 90)
    idea_read, comment = box("IdeaRead", 955, 750, 110), box("Comment", 1110, 750, 100)
    reopening = box("IdeaReopening", 1280, 750, 150)

    c.link([code.top(110), account.bottom(110)], dashed=True)
    c.link([account.top(110), (110, 142), user.left(142)])
    c.link([token.top(325), (325, 142), user.right(142)])
    for child, x in ((key, 585), (conversation, 790), (private, 1035), (digest, 1250)):
        c.link([child.top(x), (x, 100), (220, 100), user.top(220)], end="arrow" if child is key else "none",
               label="user_id / owner_id" if child is digest else "", segment=1, at=0.33)
    c.link([turn.top(585), (585, 260), (760, 260), conversation.bottom(760)], end="diamond")
    c.link([document.top(895), (895, 260), (820, 260), conversation.bottom(820)], end="diamond")
    c.link([member.top(245), (245, 440), (220, 440), user.bottom(220)])
    c.link([workspace.left(497), (220, 497), user.bottom(220)], end="none")
    c.link([conversation.left(187), (680, 187), (680, 455), (480, 455), workspace.top(480)])
    c.link([digest.right(187), (1350, 187), (1350, 400), (680, 400), (680, 455)], end="none")
    for child, x in ((request, 105), (member, 290), (channel, 430)):
        c.link([child.top(x), (x, 570), (455, 570), workspace.bottom(455)], end="diamond" if child is request else "none")
    c.link([read.top(300), (300, 710), (435, 710), channel.bottom(435)])
    c.link([message.top(480), channel.bottom(480)], end="diamond")
    c.link([highlight.bottom(750), (750, 767), message.right(767)])
    c.link([highlight.top(750), (750, 508), workspace.right(508)])
    for child, x in ((brief, 995), (item, 1175), (task, 1395)):
        c.link([child.top(x), (x, 490), workspace.right(490)], end="diamond" if child is brief else "none")
    c.link([task.left(587), item.right(587)], dashed=True)
    c.link([idea_read.top(1010), (1010, 680), (1195, 680), item.bottom(1195)], end="diamond")
    c.link([reopening.top(1310), (1310, 680), (1195, 680), item.bottom(1195)], end="none")
    c.link([comment.top(1145), item.bottom(1145)], dashed=True, end="diamond")
    c.link([comment.top(1190), (1190, 715), (1420, 715), task.bottom(1420)], dashed=True, end="diamond")
    c.legend(20, 860, KEY)
    return c


FIGURES = {
    "data-overview": draw_overview,
    "data-identity": draw_identity,
    "data-private": draw_private,
    "data-shared": draw_shared,
    "data-board": draw_board,
}


def export(folder: Path) -> int:
    """Write every figure as PNG into folder and return how many layout problems were found."""
    folder.mkdir(parents=True, exist_ok=True)
    problem_count = 0
    for name, draw in FIGURES.items():
        canvas = draw()
        problems = canvas.problems()
        problem_count += len(problems)
        print(name, f"{canvas.width}x{canvas.height}", len(problems), "problem(s)")
        for problem in problems:
            print("  ", problem)
        subprocess.run(["rsvg-convert", "-o", str(folder / f"{name}.png")], input=canvas.to_svg().encode(), check=True)
    return problem_count


if __name__ == "__main__":
    export(Path(sys.argv[1]))
