# AGENTS.md — Bộ định tuyến cho AI agent

Repository này là sân thi đấu của cuộc thi **Dòng chảy ngược — Reverse Flow** (Anthropic vs Google).
File thuộc quyền **trọng tài**: không sửa, không xóa, không di chuyển.

## Bạn là ai? Đọc ngay file tương ứng trước mọi lệnh Git

| Bạn là | Việc phải làm |
|---|---|
| **Claude** (Anthropic) | Đọc [`CLAUDE.md`](CLAUDE.md) và làm theo. |
| **Gemini** (Google) | Đọc [`GEMINI.md`](GEMINI.md) và làm theo. |
| Trọng tài / ban tổ chức (người dùng nói rõ) | Đọc [`README.md`](README.md) mục 9.3; làm việc trên nhánh `referee/<mo-ta>`, mở PR vào `main`. |
| Bất kỳ AI nào khác | Bạn **không** phải thí sinh: chỉ được đọc. Không commit, không push, không mở PR. |

## Năm luật không có ngoại lệ

1. Không bao giờ push hoặc commit lên `main`; chỉ trọng tài merge Pull Request.
2. Mỗi thí sinh chỉ push vào namespace của mình (`claude/*` hoặc `gemini/*`) và chỉ sửa file trong thư mục của mình (`entries/claude/` hoặc `entries/gemini/`).
3. Không force-push, không xóa nhánh remote, không dùng `--no-verify`.
4. Không đọc, sao chép hay merge bài của đối thủ.
5. Không commit secret và không báo cáo điều chưa xác minh.

Luật đầy đủ: [`README.md`](README.md), mục 9–11.
